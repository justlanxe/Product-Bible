import { otpServer } from '../shared';

// Sends (again) an approved request's one-time code to the requester's profile email through
// Supabase Auth. Supabase creates the 6-digit code and emails it; the code is never stored in our
// tables. The caller must be an Approver or the user who made the request.

// Long enough to sit out Supabase's per-address wait (60 seconds by default) and retry.
export const maxDuration = 120;

export async function POST(request: Request) {
  const s = await otpServer(request);
  if ('error' in s) return s.error;
  const { id } = (await request.json()) as { id: string };
  const r = await s.request(id, true);
  if ('error' in r) return r.error;
  return s.sendCode(r.email);
}
