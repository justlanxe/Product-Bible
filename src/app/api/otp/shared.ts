import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export const fail = (status: number, error: string) => Response.json({ error }, { status });

// The signed-in caller plus helpers shared by the OTP email and verify routes.
export async function otpServer(request: Request) {
  if (!url || !secret || !publishable) return { error: fail(500, 'The Supabase keys are not set in .env.local.') };
  const sb = createClient(url, secret, noSession);
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
  const { data } = token ? await sb.auth.getUser(token) : { data: { user: null } };
  const me = data.user;
  if (!me) return { error: fail(401, 'Not signed in.') };

  // An approved, unused request and its requester's email. Approvers may act on any request.
  const request_ = async (id: string, approverAllowed: boolean) => {
    const { data: r } = await sb.from('otp_requests').select('*').eq('id', id).single();
    if (!r) return { error: fail(404, 'Request not found.') };
    if (r.user_id !== me.id) {
      const { data: p } = await sb.from('profiles').select('role, active, archived').eq('id', me.id).single();
      if (!approverAllowed || !p || p.role !== 'approver' || !p.active || p.archived) return { error: fail(403, 'Not allowed.') };
    }
    if (r.status !== 'Approved' || r.used) return { error: fail(400, 'This request has no active code.') };
    const { data: u } = await sb.auth.admin.getUserById(r.user_id);
    if (!u.user?.email) return { error: fail(400, 'The requester has no email address.') };
    return { email: u.user.email };
  };
  // A throwaway client for Supabase Auth's email-code calls, so no session is kept here.
  const mailer = () => createClient(url, publishable, noSession);
  return { sb, request: request_, mailer };
}
