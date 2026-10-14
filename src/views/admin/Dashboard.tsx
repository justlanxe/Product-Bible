import { useStore, navigate } from '@/lib/store';
import { Badge, Button, Card, CardHead, DataTable, Donut, PageHeader, Stat, StackBar, type Col } from '@/components/ui';
import type { LogEntry } from '@/lib/types';

export default function AdminDashboard() {
  const { users, products, otp, verifs, logs, user } = useStore();
  const live = users.filter((u) => !u.archived);
  const prods = products.filter((p) => !p.archived);
  const v = verifs.filter((x) => !x.archived && x.status === 'Submitted');
  const count = (role: 'qa' | 'lab', r: string) => v.filter((x) => x.role === role && x.result === r).length;
  const pending = otp.filter((r) => r.status === 'Pending').length;

  const cols: Col<LogEntry>[] = [
    { key: 'u', header: 'User', render: (l) => <span className="font-medium">{l.user}</span> },
    { key: 'a', header: 'Activity', render: (l) => <span className="text-muted">{l.description}</span>, className: 'min-w-64' },
    { key: 'd', header: 'Date', render: (l) => l.date },
    { key: 't', header: 'Time', render: (l) => <span className="font-mono text-xs">{l.time}</span> },
    { key: 's', header: 'Status', render: (l) => <Badge status={l.status} /> },
  ];

  return (
    <>
      <PageHeader title={`Welcome back, ${user?.name.split(' ')[0]}`} sub="Here is what is happening across Oracle Petroleum today."
        actions={<Button icon="plus-lg" onClick={() => navigate('/admin/products/new')}>Add Product</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat icon="people" label="Total Users" value={live.length} />
        <Stat icon="person-check" label="Active Users" value={live.filter((u) => u.active).length} />
        <Stat icon="box-seam" label="Total Products" value={prods.length} />
        <Stat icon="key" tone="warn" label="Pending OTP Approvals" value={pending} hint={pending ? 'Needs your review' : 'All clear'} />
        <Stat icon="clipboard-check" label="QA Verifications" value={v.filter((x) => x.role === 'qa').length} />
        <Stat icon="flask" label="Laboratory Verifications" value={v.filter((x) => x.role === 'lab').length} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">Recent Activities</h2>
            <a href="#/admin/logs" className="text-sm font-semibold text-brand hover:underline">View all logs</a>
          </div>
          <DataTable rows={logs.slice(0, 6)} cols={cols} rowKey={(l) => l.id} pageSize={6} empty={null} />
        </div>
        <div className="space-y-6">
          <Card>
            <CardHead title="Product Overview" icon="box-seam" />
            <Donut data={[
              { label: 'Active Products', value: prods.filter((p) => p.status === 'Active').length, color: '#22c55e' },
              { label: 'Pending Products', value: prods.filter((p) => p.status === 'Pending' || p.status === 'Draft').length, color: '#f59e0b' },
              { label: 'Inactive', value: prods.filter((p) => p.status === 'Inactive').length, color: '#ef4444' },
              { label: 'Archived Products', value: products.filter((p) => p.archived).length, color: '#94a3b8' },
            ]} />
          </Card>
          <Card>
            <CardHead title="Verification Overview" icon="patch-check" />
            <div className="space-y-5">
              {(['qa', 'lab'] as const).map((r) => (
                <StackBar key={r} label={r === 'qa' ? 'Quality Assurance' : 'Laboratory'} icon={r === 'qa' ? 'clipboard-check' : 'flask'} parts={[
                  { name: 'Passed', value: count(r, 'Passed'), color: '#22c55e' },
                  { name: 'Needs Revision', value: count(r, 'Needs Revision'), color: '#f59e0b' },
                  { name: 'Failed', value: count(r, 'Failed'), color: '#ef4444' },
                ]} />
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
