import { Badge, Button, Card, DataTable, Empty, I, Mono, PageHeader, Stat, type Col } from '@/components/ui';
import { useStaff, formulation } from '@/hooks/useStaff';
import type { Product, Verification } from '@/lib/types';

export default function StaffDashboard() {
  const t = useStaff();
  const { L, role, mine, submitted, state, open, user, products } = t;
  const pending = mine.filter((p) => !t.done(p));
  const pname = (id: string) => products.find((p) => p.id === id);

  const pCols: Col<Product>[] = [
    { key: 'p', header: role === 'qa' ? 'Product' : 'Formulation', render: (p) => <div className="min-w-44"><b>{role === 'qa' ? p.name : formulation(p)}</b>{role === 'lab' && <div className="text-xs text-muted">{p.name}</div>}</div> },
    ...(role === 'qa' ? [{ key: 'c', header: 'Code', render: (p: Product) => <Mono>{p.code}</Mono> }] : []),
    { key: 'd', header: 'Date Assigned', render: (p) => p.created },
    { key: 's', header: 'Status', render: (p) => <Badge status={state(p)} /> },
    { key: 'a', header: 'Action', render: (p) => <Button variant="secondary" icon={t.protection(p) === 'Locked' ? 'lock' : 'clipboard-check'} className="!min-h-9 !px-3" onClick={() => open(p, 'check')}>{t.protection(p) === 'Locked' ? 'Unlock & Check' : 'Start Check'}</Button> },
  ];
  const rCols: Col<Verification>[] = [
    { key: 'p', header: role === 'qa' ? 'Product' : 'Formulation', render: (v) => <b>{role === 'qa' ? pname(v.productId)?.name : formulation(pname(v.productId)!)}</b> },
    { key: 'r', header: 'Result', render: (v) => <Badge status={v.result} /> },
    { key: 'd', header: 'Date', render: (v) => v.date },
    { key: 's', header: 'Status', render: (v) => <Badge status={v.status} /> },
  ];

  return (
    <>
      <PageHeader title={`Good day, ${user!.name.split(' ')[0]}`} sub={role === 'qa' ? 'Your quality assurance workload at a glance.' : 'Your laboratory testing workload at a glance.'} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={role === 'qa' ? 'box-seam' : 'flask'} label={L.assigned} value={mine.length} />
        <Stat icon="hourglass-split" tone="warn" label={L.pending} value={pending.length} />
        <Stat icon="clipboard-check" label={L.completed} value={submitted.length} />
        <Stat icon="patch-check" label={L.verified} value={mine.filter((p) => submitted.some((v) => v.productId === p.id && v.result === 'Passed')).length} />
      </div>
      <div className="mt-8 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div>
          <h2 className="mb-3 text-base font-semibold">{role === 'qa' ? 'Pending Quality Checks' : 'Pending Formulation Checks'}</h2>
          <DataTable rows={pending} cols={pCols} rowKey={(p) => p.id} pageSize={5} empty={<Card><Empty icon="check2-all" title="You are all caught up." desc="There are no pending checks right now." /></Card>} />
        </div>
        <div>
          <h2 className="mb-3 text-base font-semibold">{role === 'qa' ? 'Recent Verification' : 'Recent Laboratory Results'}</h2>
          <DataTable rows={[...submitted].sort((a, b) => (a.date < b.date ? 1 : -1))} cols={rCols} rowKey={(v) => v.id} pageSize={5} empty={<Empty icon="clipboard-x" title="No results yet." desc="Submitted results will appear here." />} />
        </div>
      </div>
      <p className="mt-6 flex items-center gap-2 text-sm text-muted"><I n="shield-lock" />Protected items need a one-time code from a Super Admin before they open.</p>
    </>
  );
}
