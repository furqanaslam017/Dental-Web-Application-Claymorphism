import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Multi-channel alert fan-out (in-app + email + SMS), respecting per-user opt-in
 * flags stored on `profiles`. Never throws — an alert must not break the action
 * that triggered it.
 */

const GMAIL_GATEWAY = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";

function b64url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function emailHtml(title: string, body: string, cta?: { label: string; url: string }) {
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#f6fbfa;padding:28px">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:24px;padding:32px;border:1px solid #d7efec">
    <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#0f9488;font-weight:700">Verdant Dental</div>
    <h1 style="margin:10px 0 8px;font-size:22px;color:#0f2e2b">${title}</h1>
    <p style="margin:0 0 20px;color:#4b6360;font-size:15px;line-height:1.6">${body}</p>
    ${cta ? `<a href="${cta.url}" style="display:inline-block;background:#0f9488;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:16px">${cta.label}</a>` : ""}
  </div>
</div>`;
}

export async function sendEmail(to: string, subject: string, html: string) {
  const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;
  const GOOGLE_MAIL_API_KEY = process.env.GOOGLE_MAIL_API_KEY;
  if (!LOVABLE_API_KEY || !GOOGLE_MAIL_API_KEY) return false;
  const raw = b64url(
    [
      `To: ${to}`,
      `Subject: ${subject}`,
      "MIME-Version: 1.0",
      'Content-Type: text/html; charset="UTF-8"',
      "",
      html,
    ].join("\r\n"),
  );
  const res = await fetch(`${GMAIL_GATEWAY}/users/me/messages/send`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": GOOGLE_MAIL_API_KEY,
    },
    body: JSON.stringify({ raw }),
  });
  if (!res.ok) console.error("[alerts] email failed:", res.status, await res.text());
  return res.ok;
}

/** Optional SMS channel — active only when Twilio credentials are configured. */
export async function sendSms(to: string, body: string) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) return false;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }).toString(),
  });
  if (!res.ok) console.error("[alerts] sms failed:", res.status, await res.text());
  return res.ok;
}

export type AlertInput = {
  userId: string;
  title: string;
  message: string;
  type?: string;
  link?: string;
  /** Also send email/SMS (in-app is always attempted when opted in). */
  channels?: { email?: boolean; sms?: boolean };
};

export async function notifyUser(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  input: AlertInput,
) {
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, email, phone, sms_number, notify_inapp, notify_email, notify_sms")
      .eq("id", input.userId)
      .maybeSingle();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const p = (profile ?? {}) as any;

    if (p.notify_inapp !== false) {
      await supabase.from("notifications").insert({
        user_id: input.userId,
        title: input.title,
        message: input.message,
        type: input.type ?? "info",
        link: input.link ?? "/my-appointments",
      });
    }

    if (input.channels?.email && p.notify_email && p.email) {
      await sendEmail(
        p.email,
        input.title,
        emailHtml(input.title, input.message, {
          label: "Open live queue",
          url: input.link?.startsWith("http") ? input.link : "https://verdantdental.com/queue",
        }),
      );
    }

    if (input.channels?.sms && p.notify_sms) {
      const number = p.sms_number || p.phone;
      if (number) await sendSms(number, `${input.title} — ${input.message}`);
    }
  } catch (e) {
    console.error("[alerts] notifyUser failed:", (e as Error).message);
  }
}
