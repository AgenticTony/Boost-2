import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Resend } from "resend";

/**
 * Contact form endpoint.
 *
 * Replaces the Cloudflare Worker this used to be. Two things improve in the
 * move, beyond dropping a second hosting provider:
 *
 *  - It is same-origin. The Worker answered `Access-Control-Allow-Origin: *`,
 *    so anyone anywhere could POST to it and send mail through our Resend
 *    account from our domain. Served from /api on the site's own origin, that
 *    hole closes without needing CORS at all.
 *  - The Resend key lives in Vercel's environment rather than a second
 *    provider's secret store, so there is one place to rotate it.
 *
 * Field contract is unchanged, so the client keeps working: name, email,
 * subject, message.
 */

const LIMITS = { name: 120, email: 200, subject: 160, message: 5000 } as const;

function badRequest(res: VercelResponse, message: string) {
  return res.status(400).json({ success: false, error: message });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res
      .status(405)
      .json({ success: false, error: "Method not allowed" });
  }

  const { name, email, subject, message, website } = (req.body ?? {}) as Record<
    string,
    string | undefined
  >;

  // Honeypot: the form renders an off-screen field no human fills in. Answer
  // 200 so a bot cannot tell it was caught.
  if (website) return res.status(200).json({ success: true });

  if (!name || !email || !subject || !message) {
    return badRequest(res, "All fields required");
  }
  for (const [field, max] of Object.entries(LIMITS)) {
    const value = { name, email, subject, message }[field] ?? "";
    if (value.length > max) return badRequest(res, `${field} is too long`);
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return badRequest(res, "Invalid email");
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const to = process.env.RESEND_TO_EMAIL;

  if (!apiKey || !from || !to) {
    // Misconfiguration is ours, not the sender's - say so in the log, and tell
    // them plainly rather than pretending the message was delivered.
    console.error("contact: missing RESEND_* environment variables");
    return res
      .status(500)
      .json({ success: false, error: "Email is not configured" });
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to,
      replyTo: email,
      subject: `[Kontakt] ${subject}`,
      html:
        `<p><strong>Från:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p>` +
        `<p><strong>Ämne:</strong> ${escapeHtml(subject)}</p>` +
        `<p><strong>Meddelande:</strong></p><p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`,
      text: `Från: ${name} (${email})\nÄmne: ${subject}\n\n${message}`,
    });

    if (error) {
      console.error("contact: resend rejected the message", error);
      return res.status(502).json({ success: false, error: "Email failed" });
    }

    return res.status(200).json({ success: true, id: data?.id });
  } catch (err) {
    console.error("contact: unexpected failure", err);
    return res.status(500).json({ success: false, error: "Server error" });
  }
}

/** The sender controls every one of these values; none may reach the HTML raw. */
function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
