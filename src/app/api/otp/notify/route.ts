import { ROLE_LABEL, type Role } from '@/lib/types';
import { otpServer, fail } from '../shared';
import { sendRequestMail, smtpConfigured } from '../mail';

// Emails every active Approver that a new access request is waiting, with a link to the
// approvals page. Called by the requester right after making the request. Only for their own,
// still-pending request, and once per request (on this server), so it cannot be used to spam.
// Skipped when OTP notifications are off in Settings or SMTP is not set up.

const notified = new Set<string>();

export async function POST(request: Request) {
  const s = await otpServer(request);
  if ('error' in s) return s.error;
  const { id } = (await request.json()) as { id: string };
  if (!id || notified.has(id)) return Response.json({ ok: true, sent: 0 });

  const { data: r } = await s.sb
    .from('otp_requests')
    .select('user_id, product_id, status, reason, scope, hotspot_id, date, time')
    .eq('id', id)
    .single();
  if (!r) return fail(404, 'Request not found.');
  if (r.user_id !== s.me.id) return fail(403, 'Not allowed.');
  if (r.status !== 'Pending') return Response.json({ ok: true, sent: 0 });

  const [{ data: st }, { data: me }, { data: p }, { data: approvers }] = await Promise.all([
    s.sb.from('settings').select('data').maybeSingle(),
    s.sb.from('profiles').select('name, role').eq('id', s.me.id).single(),
    s.sb.from('products').select('name, code, hotspots, box_hotspots').eq('id', r.product_id).single(),
    s.sb.from('profiles').select('email').eq('role', 'approver').eq('active', true).eq('archived', false),
  ]);
  const cfg = (st?.data ?? {}) as { nOtp?: boolean; systemName?: string };
  if (cfg.nOtp === false || !smtpConfigured()) return Response.json({ ok: true, sent: 0 });
  notified.add(id);

  const product = p ? `${p.name} (${p.code})` : 'a product';
  const parts = [...((p?.hotspots as { id: string; name: string }[]) ?? []), ...((p?.box_hotspots as { id: string; name: string }[]) ?? [])];
  const part = r.scope === 'hotspot' ? parts.find((h) => h.id === r.hotspot_id)?.name : undefined;
  const details = {
    requester: me?.name ?? 'A user',
    role: ROLE_LABEL[me?.role as Role] ?? me?.role ?? '',
    what: part ? `Part "${part}" of ${product}` : product,
    reason: (r.reason as string) ?? '',
    when: `${r.date} ${r.time}`.trim(),
    link: `${new URL(request.url).origin}/#/approver/otp`,
    appName: cfg.systemName?.trim() || 'Product Bible',
  };
  const to = [...new Set((approvers ?? []).map((a) => (a.email as string)?.trim()).filter(Boolean))];
  const results = await Promise.allSettled(to.map((email) => sendRequestMail(email, details)));
  const failed = results.filter((x) => x.status === 'rejected');
  failed.forEach((x) => console.error('Approver email failed:', (x as PromiseRejectedResult).reason?.message));
  return Response.json({ ok: true, sent: to.length - failed.length });
}
