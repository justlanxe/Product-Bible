import { navigate, now, useStore } from '@/lib/store';
import { Badge, Button, Card, CardHead, Empty, I, Mono, PageHeader, Stat } from '@/components/ui';

export default function ApproverDashboard() {
  const { user, products, review, approvals } = useStore();
  const month = now().date.slice(0, 7);
  const ready = products.filter((p) => !p.archived && review(p).ready);
  const waiting = ready.filter((p) => review(p).status === 'Awaiting approval');
  const thisMonth = approvals.filter((a) => a.date.startsWith(month));
  return (
    <>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-brand-2">
        <I n="patch-check" />
        Approver workspace
      </div>
      <PageHeader
        title={`Good day, ${user!.name.split(' ')[0]}`}
        sub="Sign off products and review the monthly reports."
        actions={
          <Button variant="outline" icon="calendar3" onClick={() => navigate('/approver/reports')}>
            Monthly Reports
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon="hourglass-split" label="Awaiting approval" value={waiting.length} tone="warn" />
        <Stat
          icon="check-circle"
          label="Approved this month"
          value={thisMonth.filter((a) => a.decision === 'Approved').length}
        />
        <Stat
          icon="x-circle"
          label="Rejected this month"
          value={thisMonth.filter((a) => a.decision === 'Rejected').length}
          tone="bad"
        />
        <Stat
          icon="box-seam"
          label="Approved products"
          value={ready.filter((p) => review(p).status === 'Approved').length}
        />
      </div>
      <Card className="mt-8">
        <CardHead
          title="Waiting for your approval"
          sub="Active products without a decision yet."
          action={
            <Button variant="ghost" icon="arrow-right" onClick={() => navigate('/approver/products')}>
              View all
            </Button>
          }
        />
        {waiting.length ? (
          <ul className="divide-y divide-line">
            {waiting.slice(0, 8).map((p) => {
              const r = review(p);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-4 py-3">
                  <div className="min-w-48 flex-1">
                    <div className="font-semibold">{p.name}</div>
                    <div className="text-xs text-muted">
                      <Mono>{p.code}</Mono> · {p.category}
                    </div>
                  </div>
                  <div className="text-xs text-muted">Updated {p.updated}</div>
                  <Badge status={r.status} />
                  <Button icon="eye" className="min-h-9! px-3!" onClick={() => navigate(`/approver/products/${p.id}`)}>
                    Review
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty
            icon="patch-check"
            title="Nothing to approve"
            desc="New and active products appear here for your approval."
          />
        )}
      </Card>
    </>
  );
}
