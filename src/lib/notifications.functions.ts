import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { emailHtml, sendEmail, sendSms } from "@/lib/alerts.server";

export type ChannelResult = {
  channel: "inapp" | "email" | "sms";
  status: "sent" | "skipped" | "failed";
  detail: string;
};

/** Delivery readiness: is the email confirmed, is there a usable phone number. */
export const getDeliveryStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase
      .from("profiles")
      .select("email, phone, sms_number, notify_inapp, notify_email, notify_sms")
      .eq("id", userId)
      .maybeSingle();

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(userId);
    const u = authUser?.user;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const p = (profile ?? {}) as any;
    const phone = p.sms_number || p.phone || u?.phone || null;

    return {
      email: (p.email as string | null) ?? u?.email ?? null,
      emailVerified: Boolean(u?.email_confirmed_at),
      phone: phone as string | null,
      phoneVerified: Boolean(u?.phone_confirmed_at),
      smsConfigured: Boolean(process.env["TWILIO_ACCOUNT_SID"] && process.env["TWILIO_AUTH_TOKEN"] && process.env["TWILIO_FROM_NUMBER"]),
      emailConfigured: Boolean(process.env["LOVABLE_API_KEY"] && process.env["GOOGLE_MAIL_API_KEY"]),
      prefs: {
        notify_inapp: p.notify_inapp !== false,
        notify_email: Boolean(p.notify_email),
        notify_sms: Boolean(p.notify_sms),
      },
    };
  });

/** Fires a real test alert down every channel the user has opted into. */
export const sendTestAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ results: ChannelResult[] }> => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, email, phone, sms_number, notify_inapp, notify_email, notify_sms")
      .eq("id", userId)
      .maybeSingle();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const p = (profile ?? {}) as any;

    const title = "Test alert from Verdant Dental";
    const message = "If you can read this, your token and appointment alerts are working on this channel.";
    const results: ChannelResult[] = [];

    if (p.notify_inapp !== false) {
      const { error } = await supabase.from("notifications").insert({
        user_id: userId,
        title,
        message,
        type: "test",
        link: "/my-appointments",
      });
      results.push({
        channel: "inapp",
        status: error ? "failed" : "sent",
        detail: error ? error.message : "Added to your alert history below",
      });
    } else {
      results.push({ channel: "inapp", status: "skipped", detail: "In-app alerts are switched off" });
    }

    if (!p.notify_email) {
      results.push({ channel: "email", status: "skipped", detail: "Email alerts are switched off" });
    } else if (!p.email) {
      results.push({ channel: "email", status: "failed", detail: "No email address on your profile" });
    } else {
      const ok = await sendEmail(p.email, title, emailHtml(title, message));
      results.push({
        channel: "email",
        status: ok ? "sent" : "failed",
        detail: ok ? `Sent to ${p.email}` : "Email sending is not configured for this clinic yet",
      });
    }

    const number = p.sms_number || p.phone;
    if (!p.notify_sms) {
      results.push({ channel: "sms", status: "skipped", detail: "SMS alerts are switched off" });
    } else if (!number) {
      results.push({ channel: "sms", status: "failed", detail: "No mobile number on your profile" });
    } else {
      const ok = await sendSms(number, `${title} — ${message}`);
      results.push({
        channel: "sms",
        status: ok ? "sent" : "failed",
        detail: ok ? `Sent to ${number}` : "SMS sending is not configured for this clinic yet",
      });
    }

    return { results };
  });
