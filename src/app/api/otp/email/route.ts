import { otpServer, fail } from '../shared';

// Sends an approved request's one-time code to the requester's profile email through Supabase Auth.
// Supabase creates the 6-digit code and emails it; the code is never stored in our tables.
// The caller must be a Super Admin or the user who made the request.

export async function POST(request: Request) {
  const s = await otpServer(request);
  if ('error' in s) return s.error;
  const { id } = (await request.json()) as { id: string };
  const r = await s.request(id, true);
  if ('error' in r) return r.error;
  const { error } = await s.mailer().auth.signInWithOtp({ email: r.email, options: { shouldCreateUser: false } });
  if (error?.status === 429)
    return fail(429, "Supabase's email limit was reached. Wait a while, or set up Custom SMTP in Supabase so codes are not limited.");
  if (error) return fail(502, error.message);
  return Response.json({ ok: true, to: r.email });
}
