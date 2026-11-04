import { after } from 'next/server';
import { otpServer, fail } from '../shared';

// Sends an approved request's one-time code to the requester's profile email through Supabase Auth.
// Supabase creates the 6-digit code and emails it; the code is never stored in our tables.
// The caller must be a Super Admin or the user who made the request.

// Long enough to sit out Supabase's per-address wait (60 seconds by default) and retry.
export const maxDuration = 120;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(request: Request) {
  const s = await otpServer(request);
  if ('error' in s) return s.error;
  const { id } = (await request.json()) as { id: string };
  const r = await s.request(id, true);
  if ('error' in r) return r.error;
  const send = () => s.mailer().auth.signInWithOtp({ email: r.email, options: { shouldCreateUser: false } });
  const { error } = await send();
  // Supabase sends one code per address per minute ("you can only request this after N seconds").
  // Rather than make the requester press Resend, wait that out here and send it then.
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
    return Response.json({ ok: true, to: r.email, delay: wait + 1 });
  }
  if (error?.status === 429)
    return fail(429, "Supabase's email limit was reached. Wait a while, or set up Custom SMTP in Supabase so codes are not limited.");
  if (error) return fail(502, error.message);
  return Response.json({ ok: true, to: r.email });
}
