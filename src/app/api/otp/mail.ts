import { createTransport } from 'nodemailer';

// Sends one-time codes through the company's own SMTP account, so the email comes from our own
// sender (SMTP_FROM) instead of Supabase's. Supabase still creates and checks the code.
// Set in .env.local and in Vercel (Project → Settings → Environment Variables):
//   SMTP_HOST, SMTP_PORT (587, or 465 for SSL), SMTP_USER, SMTP_PASS,
//   SMTP_FROM, e.g. "Oracle Petroleum Product Bible <no-reply@yourdomain.com>"
// Without them, codes are emailed by Supabase as before.

const host = process.env.SMTP_HOST;
const port = Number(process.env.SMTP_PORT || 587);
const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;
const from = process.env.SMTP_FROM || user;

export const smtpConfigured = () => !!(host && user && pass && from);

const transport = () =>
  createTransport({
    host,
    port,
    // Port 465 is SSL from the start; other ports (587) upgrade with STARTTLS.
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass },
  });

const logoUrl = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public-assets/email-logo.png`;
export const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// The shared look of every email: a white card with the logo on a light background.
const layout = (inner: string) => `<!doctype html><html><body style="margin:0;background:#f3f5f4;font-family:Arial,Helvetica,sans-serif;color:#1f2933">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;padding:32px">
<tr><td align="center"><img src="${logoUrl()}" alt="Oracle Petroleum" width="120" style="display:block;border:0;max-width:120px;height:auto"></td></tr>
${inner}
</table></td></tr></table></body></html>`;

// The code email: the logo, the 6-digit code in large type, and how long it lasts.
export async function sendOtpMail(to: string, code: string, minutes: number, appName: string) {
  const name = esc(appName);
  const subject = `Your ${appName} access code: ${code}`;
  const text = [
    `Your one-time access code is: ${code}`,
    '',
    `Enter it in ${appName} within ${minutes} minutes. It can be used once.`,
    'If you did not request access, you can ignore this email.',
  ].join('\n');
  const html = layout(`<tr><td style="padding-top:24px;font-size:16px;font-weight:bold" align="center">Your one-time access code</td></tr>
<tr><td align="center" style="padding:16px 0"><div style="display:inline-block;font-family:'Courier New',monospace;font-size:34px;letter-spacing:8px;font-weight:bold;background:#eef6f0;color:#0b6b35;border-radius:10px;padding:14px 22px">${code}</div></td></tr>
<tr><td align="center" style="font-size:14px;line-height:1.5;color:#52606d">Enter it in ${name} within <b>${minutes} minutes</b>. It can be used once.</td></tr>
<tr><td align="center" style="padding-top:20px;font-size:12px;color:#9aa5b1">If you did not request access, you can ignore this email.</td></tr>`);
  await transport().sendMail({ from, to, subject, text, html });
}

// Tells an Approver that a new access request is waiting, with a button to the approvals page.
export async function sendRequestMail(
  to: string,
  d: { requester: string; role: string; what: string; reason: string; when: string; link: string; appName: string },
) {
  const subject = `Access request: ${d.requester} – ${d.what}`;
  const rows: [string, string][] = [
    ['Requested by', `${d.requester} (${d.role})`],
    ['For', d.what],
    ...(d.reason ? [['Reason', d.reason] as [string, string]] : []),
    ['When', d.when],
  ];
  const text = [
    `A new access request is waiting for your approval in ${d.appName}.`,
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    `Review it: ${d.link}`,
  ].join('\n');
  const html = layout(`<tr><td style="padding-top:24px;font-size:16px;font-weight:bold" align="center">New access request</td></tr>
<tr><td align="center" style="padding-top:6px;font-size:14px;color:#52606d">Waiting for your approval in ${esc(d.appName)}.</td></tr>
<tr><td style="padding:18px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.5;background:#f7f9f8;border-radius:10px;padding:12px 16px">
${rows.map(([k, v]) => `<tr><td style="color:#7b8794;padding:3px 12px 3px 0;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="color:#1f2933;font-weight:bold">${esc(v)}</td></tr>`).join('')}
</table></td></tr>
<tr><td align="center"><a href="${esc(d.link)}" style="display:inline-block;background:#0b6b35;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;border-radius:8px;padding:12px 22px">Review request</a></td></tr>
<tr><td align="center" style="padding-top:20px;font-size:12px;color:#9aa5b1">You receive this because you are an Approver.</td></tr>`);
  await transport().sendMail({ from, to, subject, text, html });
}
