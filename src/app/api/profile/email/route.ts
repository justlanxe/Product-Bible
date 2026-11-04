import { createClient } from '@supabase/supabase-js';

// Changes the signed-in user's own email. The sign-in email lives in Supabase Auth, which only
// the secret key can change, and one-time codes are sent there; so Auth and the profile are
// updated together, keeping codes going to the email shown on the profile.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function PATCH(request: Request) {
  if (!url || !secret) return fail(500, 'SUPABASE_SECRET_KEY is not set in .env.local.');
  const sb = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
  const { data } = token ? await sb.auth.getUser(token) : { data: { user: null } };
  const me = data.user;
  if (!me) return fail(401, 'Not signed in.');
  const email = String(((await request.json()) as { email?: string }).email ?? '').trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail(400, 'Enter a valid email address.');
  const { data: taken } = await sb
    .from('profiles')
    .select('id')
    .ilike('email', email.replace(/[%_\\]/g, '\\$&'))
    .neq('id', me.id)
    .limit(1);
  if (taken?.length) return fail(400, `${email} is already used by another account. Each account needs its own email.`);
  if (me.email?.toLowerCase() !== email.toLowerCase()) {
    const { error } = await sb.auth.admin.updateUserById(me.id, { email, email_confirm: true });
    if (error)
      return fail(400, error.status === 500 ? `${email} is already used by another account.` : error.message);
  }
  const { error } = await sb.from('profiles').update({ email }).eq('id', me.id);
  if (error) return fail(400, error.message);
  return Response.json({ ok: true, email });
}
