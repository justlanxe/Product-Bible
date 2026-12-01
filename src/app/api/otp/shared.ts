import { after } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendOtpMail, smtpConfigured } from './mail';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export const fail = (status: number, error: string) => Response.json({ error }, { status });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The signed-in caller plus helpers shared by the OTP routes.
export async function otpServer(request: Request) {
  if (!url || !secret || !publishable) return { error: fail(500, 'The Supabase keys are not set in .env.local.') };
  const sb = createClient(url, secret, noSession);
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const { data } = token ? await sb.auth.getUser(token) : { data: { user: null } };
  const me = data.user;
  if (!me) return { error: fail(401, 'Not signed in.') };

  // Whether the caller is an active Approver.
  const isApprover = async () => {
    const { data: p } = await sb.from('profiles').select('role, active, archived').eq('id', me.id).single();
    return !!p && p.role === 'approver' && p.active && !p.archived;
  };
  // The requester's sign-in email.
  const emailOf = async (userId: string) => (await sb.auth.admin.getUserById(userId)).data.user?.email;

  // An approved, unused request and its requester's email. Approvers may act on any request.
  const request_ = async (id: string, approverAllowed: boolean) => {
    const [{ data: r }, approver] = await Promise.all([
      sb.from('otp_requests').select('*').eq('id', id).single(),
      approverAllowed ? isApprover() : Promise.resolve(false),
    ]);
    if (!r) return { error: fail(404, 'Request not found.') };
    if (r.user_id !== me.id && !approver) return { error: fail(403, 'Not allowed.') };
    if (r.status !== 'Approved' || r.used) return { error: fail(400, 'This request has no active code.') };
    const email = await emailOf(r.user_id);
    if (!email) return { error: fail(400, 'The requester has no email address.') };
    return { email };
  };
  // A throwaway client for Supabase Auth's email-code calls, so no session is kept here.
  const mailer = () => createClient(url, publishable, noSession);
  // Acts as the caller (their own token), so the database rules and the decision guard apply to them.
  const asCaller = () => createClient(url, publishable, { ...noSession, global: { headers: { Authorization: `Bearer ${token}` } } });

  // Has Supabase Auth create and email a one-time code. Supabase sends one code per address per
  // minute ("you can only request this after N seconds"); rather than make anyone press Resend,
  // wait that out after replying and send it then.
  const sendCode = async (email: string) => {
    // Our own SMTP: Supabase creates the code without emailing it, and we send it ourselves
    // (our sender, no Supabase email limit). Checking it (verifyOtp) works the same either way.
    if (smtpConfigured()) {
      const { data, error } = await sb.auth.admin.generateLink({ type: 'magiclink', email });
      const code = data?.properties?.email_otp;
      if (error || !code) return fail(502, error?.message ?? 'The code could not be created.');
      const { data: st } = await sb.from('settings').select('data').maybeSingle();
      const cfg = (st?.data ?? {}) as { otpExpiryMinutes?: number; systemName?: string };
      try {
        await sendOtpMail(email, code, cfg.otpExpiryMinutes || 10, cfg.systemName?.trim() || 'Product Bible');
      } catch (e) {
        console.error('OTP email failed:', (e as Error).message);
        return fail(502, 'The code email could not be sent. Check the SMTP settings.');
      }
      return Response.json({ ok: true, to: email });
    }
    const send = () => mailer().auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    const { error } = await send();
    const wait = Number(error?.message.match(/after (\d+) seconds?/)?.[1]);
    if (wait) {
      after(async () => {
        for (let i = 0; i < 3; i++) {
          await sleep((wait + 1 + i * 5) * 1000);
          const { error: e } = await send();
          if (!e) return;
          if (!/after \d+ seconds?/.test(e.message)) return console.error('OTP email retry failed:', e.message);
        }
      });
      return Response.json({ ok: true, to: email, delay: wait + 1 });
    }
    if (error?.status === 429)
      return fail(429, "Supabase's email limit was reached. Wait a while, or set up Custom SMTP in Supabase so codes are not limited.");
    if (error) return fail(502, error.message);
    return Response.json({ ok: true, to: email });
  };

  return { sb, me, request: request_, isApprover, emailOf, mailer, asCaller, sendCode };
}
