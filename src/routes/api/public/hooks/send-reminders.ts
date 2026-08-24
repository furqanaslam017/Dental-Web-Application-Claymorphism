import { createFileRoute } from "@tanstack/react-router";
import { clinic } from "@/lib/site-data";

/**
 * Daily cron endpoint: emails every patient whose appointment is TOMORROW.
 * Sent from the clinic's connected Gmail account via the Lovable connector gateway.
 * Scheduled by pg_cron (see setup SQL) — safe to call repeatedly, sends are
 * de-duplicated with appointments.reminder_sent_at.
 */

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";

function b64url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function buildRaw(to: string, subject: string, html: string) {
  const message = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "",
    html,
  ].join("\r\n");
  return b64url(message);
}

function reminderHtml(opts: {
  name: string;
  service: string;
  doctor: string;
  date: string;
  time: string;
  token: number | null;
  whatsappUrl: string;
}) {
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#f6fbfa;padding:28px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:24px;padding:32px;border:1px solid #d7efec">
    <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#0f9488;font-weight:700">Verdant Dental</div>
    <h1 style="margin:10px 0 4px;font-size:24px;color:#0f2e2b">See you tomorrow, ${opts.name}!</h1>
    <p style="margin:0 0 22px;color:#4b6360;font-size:15px;line-height:1.6">This is a friendly reminder about your upcoming visit. Nothing to worry about — we'll take good care of you.</p>
    <div style="background:#effbf8;border-radius:18px;padding:20px;margin-bottom:20px">
      ${opts.token != null ? `<div style="text-align:center;margin-bottom:16px"><div style="font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#0f9488;font-weight:700">Your token</div><div style="font-size:38px;font-weight:800;color:#0f2e2b;line-height:1.1">#${opts.token}</div></div>` : ""}
      <table style="width:100%;font-size:14px;color:#0f2e2b" cellpadding="6">
        <tr><td style="color:#6b8481">Treatment</td><td style="text-align:right;font-weight:600">${opts.service}</td></tr>
        <tr><td style="color:#6b8481">Dentist</td><td style="text-align:right;font-weight:600">${opts.doctor}</td></tr>
        <tr><td style="color:#6b8481">Date</td><td style="text-align:right;font-weight:600">${opts.date}</td></tr>
        <tr><td style="color:#6b8481">Time</td><td style="text-align:right;font-weight:600">${opts.time}</td></tr>
      </table>
    </div>
    <div style="text-align:center;margin-bottom:20px">
      <a href="${opts.whatsappUrl}" style="display:inline-block;background:#25D366;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:13px 22px;border-radius:16px">Confirm on WhatsApp</a>
      <div style="margin-top:8px;color:#6b8481;font-size:12px">Tap to message us — your token is already in the chat.</div>
    </div>
    <p style="margin:0;color:#6b8481;font-size:13px;line-height:1.6">Please arrive 10 minutes early. Need to reschedule? Just sign in to your account and manage your visit.</p>
  </div>
</div>`;
}

export const Route = createFileRoute("/api/public/hooks/send-reminders")({
  server: {
    handlers: {
      POST: async () => {
        const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;
        const GOOGLE_MAIL_API_KEY = process.env.GOOGLE_MAIL_API_KEY;
        if (!LOVABLE_API_KEY || !GOOGLE_MAIL_API_KEY) {
          return Response.json(
            { error: "Gmail connector is not configured" },
            { status: 500 },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10);

        const { data: rows, error } = await supabaseAdmin
          .from("appointments")
          .select(
            "id, appointment_date, time_slot, token_number, status, patient_id, services(title), doctors(name), patients(profile_id, profiles(full_name, email))",
          )
          .eq("appointment_date", tomorrow)
          .is("reminder_sent_at", null)
          .in("status", ["confirmed", "pending"]);

        if (error) {
          console.error("[reminders] query failed:", error.message);
          return Response.json({ error: error.message }, { status: 500 });
        }

        let sent = 0;
        const failures: string[] = [];

        for (const row of rows ?? []) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const r = row as any;
          const profile = r.patients?.profiles;
          const email: string | undefined = profile?.email;
          if (!email) continue;

          const waText = `Hi, this is ${(profile.full_name || "a patient")}. Confirming my Verdant Dental appointment on ${r.appointment_date} at ${r.time_slot}${r.token_number ? ` (token #${r.token_number})` : ""}.`;
          const waUrl = `https://wa.me/${clinic.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(waText)}`;

          const html = reminderHtml({
            name: (profile.full_name || "there").split(" ")[0],
            service: r.services?.title ?? "Dental consultation",
            doctor: r.doctors?.name ?? "our dental team",
            date: new Date(`${r.appointment_date}T00:00:00`).toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            }),
            time: r.time_slot,
            token: r.token_number ?? null,
            whatsappUrl: waUrl,
          });

          const res = await fetch(`${GATEWAY_URL}/users/me/messages/send`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${LOVABLE_API_KEY}`,
              "X-Connection-Api-Key": GOOGLE_MAIL_API_KEY,
            },
            body: JSON.stringify({
              raw: buildRaw(
                email,
                `Reminder: your Verdant Dental visit tomorrow${r.token_number ? ` — token #${r.token_number}` : ""}`,
                html,
              ),
            }),
          });

          if (!res.ok) {
            const body = await res.text();
            console.error(`[reminders] gmail send failed [${res.status}]: ${body}`);
            failures.push(`${r.id}: ${res.status}`);
            continue;
          }

          await supabaseAdmin
            .from("appointments")
            .update({ reminder_sent_at: new Date().toISOString() })
            .eq("id", r.id);

          if (r.patients?.profile_id) {
            await supabaseAdmin.from("notifications").insert({
              user_id: r.patients.profile_id as string,
              title: "Appointment reminder sent",
              message: `Your visit is tomorrow at ${r.time_slot}${r.token_number ? ` — token #${r.token_number}` : ""}. You can confirm on WhatsApp from the reminder email.`,
              type: "reminder",
              link: "/my-appointments",
            });
          }

          sent += 1;
        }

        return Response.json({
          ok: true,
          date: tomorrow,
          candidates: rows?.length ?? 0,
          sent,
          failures,
        });
      },
    },
  },
});
