import { otpServer, fail } from '../shared';

// An Approver approves or rejects an access request, and on approval the one-time code is emailed
// at once, all in one call, so the requester is not kept waiting on several round trips.

// Long enough to sit out Supabase's per-address wait (60 seconds by default) and retry.
export const maxDuration = 120;

export async function POST(request: Request) {
  const s = await otpServer(request);
  if ('error' in s) return s.error;
  const { id, approve, decidedAt } = (await request.json()) as { id: string; approve: boolean; decidedAt: string };
  // Look up the request, the caller's role and (in case of approval) the requester's email together.
  const [{ data: r }, approver] = await Promise.all([
    s.sb.from('otp_requests').select('user_id, status').eq('id', id).single(),
    s.isApprover(),
  ]);
  if (!approver) return fail(403, 'Only an Approver can decide access requests.');
  if (!r) return fail(404, 'Request not found.');
  if (r.status !== 'Pending') return fail(409, `This request was already ${String(r.status).toLowerCase()}.`);
  const email = approve ? s.emailOf(r.user_id) : Promise.resolve(undefined);

  // Saved as the Approver, so the database records their name as the decider.
  const { data: saved, error } = await s
    .asCaller()
    .from('otp_requests')
    .update({ status: approve ? 'Approved' : 'Rejected', code: null, decided_at: decidedAt })
    .eq('id', id)
    .eq('status', 'Pending')
    .select('id');
  if (error) return fail(400, error.message);
  if (!saved?.length) return fail(409, 'This request was already decided.');
  if (!approve) return Response.json({ ok: true });

  const to = await email;
  if (!to) return fail(400, 'Request approved, but the requester has no email address.');
  const sent = await s.sendCode(to);
  if (sent.ok) return sent;
  // The decision is saved either way; say so, so the Approver's screen keeps it approved.
  const { error: why } = (await sent.json()) as { error: string };
  return fail(sent.status, `Request approved, but the code could not be emailed: ${why} The requester can press Resend.`);
}
