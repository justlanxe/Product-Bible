import { navigate, now, useStore } from '@/lib/store';
import { ROLE_LABEL } from '@/lib/types';
import { Badge, Button, Card, CardHead, Empty, I, Mono, PageHeader, Stat } from '@/components/ui';

// The Approver decides QA and Laboratory requests for one-time access codes.
export default function ApproverDashboard() {
  const { user, otp, users, products } = useStore();
  const month = now().date.slice(0, 7);
  const pending = otp
    .filter((r) => r.status === 'Pending')
    .sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1));
  const decidedThisMonth = otp.filter((r) => r.status !== 'Pending' && r.decidedAt?.startsWith(month));
  const who = (id: string) => users.find((u) => u.id === id);
  const prod = (id: string) => products.find((p) => p.id === id);
  return (
    <>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-brand-2">
        <I n="patch-check" />
        Approver workspace
      </div>
      <PageHeader
        title={`Good day, ${user!.name.split(' ')[0]}`}
        sub="Approve or reject QA and Laboratory requests to open products and protected hotspots."
        actions={
          <Button icon="key" onClick={() => navigate('/approver/otp')}>
            OTP Approvals
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon="hourglass-split" label="Pending requests" value={pending.length} tone="warn" />
        <Stat
          icon="check-circle"
          label="Approved this month"
          value={decidedThisMonth.filter((r) => r.status === 'Approved').length}
        />
        <Stat
          icon="x-circle"
          label="Rejected this month"
          value={decidedThisMonth.filter((r) => r.status === 'Rejected').length}
          tone="bad"
        />
      </div>
      <Card className="mt-8">
        <CardHead
          title="Waiting for your decision"
          sub="The newest requests first."
          action={
            <Button variant="ghost" icon="arrow-right" onClick={() => navigate('/approver/otp')}>
              View all
            </Button>
          }
        />
        {pending.length ? (
          <ul className="divide-y divide-line">
            {pending.slice(0, 8).map((r) => {
              const u = who(r.userId);
              const p = prod(r.productId);
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-4 py-3">
                  <div className="min-w-48 flex-1">
                    <div className="font-semibold">{u?.name ?? 'Deleted user'}</div>
                    <div className="text-xs text-muted">{u ? ROLE_LABEL[u.role] : ''}</div>
                  </div>
                  <div className="min-w-48 flex-1 text-sm">
                    {p?.name ?? 'Deleted product'}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Mono>{p?.code}</Mono>
                      {r.scope === 'hotspot' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-warn">
                          <I n="lock-fill" /> Hotspot
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-muted">
                    {r.date} {r.time}
                  </div>
                  <Badge status={r.status} />
                  <Button icon="eye" className="min-h-9! px-3!" onClick={() => navigate('/approver/otp')}>
                    Review
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty icon="shield-check" title="Nothing to decide" desc="New access requests from QA and the Laboratory appear here." />
        )}
      </Card>
    </>
  );
}
