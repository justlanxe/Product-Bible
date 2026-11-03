import { otpServer } from '../shared';

// Checks a one-time code against Supabase Auth. Only the requester can verify their own request.
// A correct code marks the request used; the extra sign-in session Supabase opens is closed at once.

export async function POST(request: Request) {
  const s = await otpServer(request);
  if ('error' in s) return s.error;
  const { id, code } = (await request.json()) as { id: string; code: string };
  const r = await s.request(id, false);
  if ('error' in r) return r.error;
  const { data, error } = await s.mailer().auth.verifyOtp({ email: r.email, token: code, type: 'email' });
  if (error || !data.session) return Response.json({ ok: false });
  await s.sb.auth.admin.signOut(data.session.access_token, 'local');
  await s.sb.from('otp_requests').update({ used: true }).eq('id', id);
  return Response.json({ ok: true });
}
