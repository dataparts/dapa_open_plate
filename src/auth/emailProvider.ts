/**
 * Server-side Email Provider Adapter for OpenPlate Email OTP Verification.
 *
 * Supports:
 * - Resend API (RESEND_API_KEY + EMAIL_FROM)
 * - SendGrid API (SENDGRID_API_KEY + EMAIL_FROM)
 * - Generic HTTP Email Webhook (EMAIL_WEBHOOK_URL + optional EMAIL_WEBHOOK_SECRET + EMAIL_FROM)
 * - Pluggable test sender for unit/integration tests (NODE_ENV === "test")
 *
 * Never logs or returns OTP codes. Never pretends an email was sent when unconfigured.
 */

export interface OtpEmailPayload {
    to: string;
    code: string;
    expiresMinutes: number;
}

export type EmailSenderFn = (payload: OtpEmailPayload) => Promise<void>;

let testEmailSender: EmailSenderFn | null = null;

export function setEmailSenderForTest(sender: EmailSenderFn | null): void {
    testEmailSender = sender;
}

export function isEmailProviderConfigured(): boolean {
    if (process.env.NODE_ENV === "test" && testEmailSender) {
        return true;
    }
    const from = (process.env.EMAIL_FROM || "").trim();
    if (!from) return false;

    if ((process.env.RESEND_API_KEY || "").trim()) return true;
    if ((process.env.SENDGRID_API_KEY || "").trim()) return true;
    if ((process.env.EMAIL_WEBHOOK_URL || "").trim()) return true;

    return false;
}

function buildEmailContent(payload: OtpEmailPayload): { subject: string; text: string; html: string } {
    const subject = "Your OpenPlate verification code";
    const text =
        `Your OpenPlate verification code is: ${payload.code}\n\n` +
        `This code expires in ${payload.expiresMinutes} minutes and can only be used once.\n` +
        `If you did not request this code, you can safely ignore this email.`;
    const html =
        `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#0F172A;">` +
        `<h2 style="margin:0 0 12px 0;font-size:18px;color:#0F2A3D;">Verify your email for OpenPlate</h2>` +
        `<p style="margin:0 0 16px 0;font-size:14px;color:#475569;line-height:1.5;">Use this one-time code to continue creating your OpenPlate account:</p>` +
        `<div style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 20px;background:#F0F4F8;border-radius:10px;text-align:center;color:#0D9488;margin-bottom:16px;">${payload.code}</div>` +
        `<p style="margin:0;font-size:12px;color:#64748B;">Expires in ${payload.expiresMinutes} minutes. Single-use only.</p>` +
        `</div>`;
    return { subject, text, html };
}

export async function sendOtpEmail(payload: OtpEmailPayload): Promise<void> {
    if (process.env.NODE_ENV === "test" && testEmailSender) {
        await testEmailSender(payload);
        return;
    }

    const from = (process.env.EMAIL_FROM || "").trim();
    if (!from) {
        throw new Error("EMAIL_NOT_CONFIGURED");
    }

    const { subject, text, html } = buildEmailContent(payload);

    // 1. Resend
    const resendKey = (process.env.RESEND_API_KEY || "").trim();
    if (resendKey) {
        const resp = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${resendKey}`,
            },
            body: JSON.stringify({
                from,
                to: [payload.to],
                subject,
                text,
                html,
            }),
        });
        if (!resp.ok) {
            throw new Error(`EMAIL_DELIVERY_FAILED: Resend HTTP ${resp.status}`);
        }
        return;
    }

    // 2. SendGrid
    const sendgridKey = (process.env.SENDGRID_API_KEY || "").trim();
    if (sendgridKey) {
        const resp = await fetch("https://api.sendgrid.com/v3/mail/send", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${sendgridKey}`,
            },
            body: JSON.stringify({
                personalizations: [{ to: [{ email: payload.to }] }],
                from: { email: from },
                subject,
                content: [
                    { type: "text/plain", value: text },
                    { type: "text/html", value: html },
                ],
            }),
        });
        if (!resp.ok) {
            throw new Error(`EMAIL_DELIVERY_FAILED: SendGrid HTTP ${resp.status}`);
        }
        return;
    }

    // 3. Generic HTTP Webhook
    const webhookUrl = (process.env.EMAIL_WEBHOOK_URL || "").trim();
    if (webhookUrl) {
        const headers: Record<string, string> = {
            "Content-Type": "application/json",
        };
        const secret = (process.env.EMAIL_WEBHOOK_SECRET || "").trim();
        if (secret) {
            headers["Authorization"] = `Bearer ${secret}`;
        }
        const resp = await fetch(webhookUrl, {
            method: "POST",
            headers,
            body: JSON.stringify({
                from,
                to: payload.to,
                subject,
                text,
                html,
            }),
        });
        if (!resp.ok) {
            throw new Error(`EMAIL_DELIVERY_FAILED: Webhook HTTP ${resp.status}`);
        }
        return;
    }

    throw new Error("EMAIL_NOT_CONFIGURED");
}
