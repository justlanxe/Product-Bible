import { useStore, navigate } from '@/lib/store';
import {
  Badge,
  Button,
  Card,
  CardHead,
  DataTable,
  Empty,
  I,
  Mono,
  PageHeader,
  ProductImage,
  Stat,
  type Col,
} from '@/components/ui';
import { ROLE_LABEL, type Product, type OtpRequest } from '@/lib/types';

export default function AdminDashboard() {
  const { users, products, otp, logs, user } = useStore();
  const live = products.filter((p) => !p.archived);
  const pending = otp.filter((r) => r.status === 'Pending');
  const cols: Col<Product>[] = [
    {
      key: 'p',
      header: 'Product / Formulation',
      render: (p) => (
        <div className="flex items-center gap-3">
          <ProductImage src={p.image} alt={p.name} className="size-11 shrink-0 rounded-lg" />
          <div className="font-semibold">
            {p.name}
            <div className="mt-1">
              <Mono>{p.code}</Mono>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'r',
      header: 'Role access',
      render: (p) => (
        <span className="text-muted">{p.assignedRole === 'both' ? 'QA + Laboratory' : ROLE_LABEL[p.assignedRole]}</span>
      ),
    },
    {
      key: 'l',
      header: 'Security',
      render: (p) => <Badge status={p.protect.enabled ? 'Locked' : 'Available'} />,
    },
    { key: 's', header: 'Status', render: (p) => <Badge status={p.status} /> },
    { key: 'd', header: 'Created', render: (p) => <Mono>{p.created}</Mono> },
    {
      key: 'a',
      header: '',
      render: (p) => (
        <Button
          variant="ghost"
          icon="arrow-up-right"
          aria-label={`View ${p.name}`}
          onClick={() => navigate(`/admin/products/${p.id}`)}
        />
      ),
    },
  ];
  const requests: Col<OtpRequest>[] = [
    {
      key: 'u',
      header: 'Requesting user',
      render: (r) => (
        <div className="font-semibold">
          {users.find((u) => u.id === r.userId)?.name}
          <div className="mt-1 text-xs font-normal text-muted">
            {ROLE_LABEL[users.find((u) => u.id === r.userId)?.role ?? 'qa']}
          </div>
        </div>
      ),
    },
    {
      key: 'p',
      header: 'Product / Formulation',
      render: (r) => products.find((p) => p.id === r.productId)?.name,
    },
    { key: 's', header: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'a',
      header: '',
      render: () => (
        <Button variant="outline" onClick={() => navigate('/admin/access-logs')}>
          View in log
        </Button>
      ),
    },
  ];
  return (
    <>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-brand-2">
        <I n="grid-1x2" /> Administration workspace
      </div>
      <PageHeader
        title={`Welcome back, ${user?.name.split(' ')[0]}`}
        sub="Manage your products, people, and secure access in one place."
        actions={
          <Button icon="plus-lg" onClick={() => navigate('/admin/products/new')}>
            Create product
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon="box-seam" label="Total Products" value={live.length} hint="Products & formulations" />
        <Stat
          icon="people"
          label="Total Users"
          value={users.filter((u) => !u.archived).length}
          hint="Across four authorized roles"
        />
        <Stat
          icon="shield-lock"
          label="Pending Access Requests"
          value={pending.length}
          tone="warn"
          hint={pending.length ? 'Waiting for an Approver' : 'No requests waiting'}
        />
      </div>
      <div className="mt-8">
        <CardHead
          title="Recent products"
          sub="Your latest products and formulations."
          action={
            <Button variant="ghost" icon="arrow-right" onClick={() => navigate('/admin/products')}>
              View all products
            </Button>
          }
        />
        <DataTable
          rows={live.slice(0, 4)}
          cols={cols}
          rowKey={(p) => p.id}
          pageSize={4}
          empty={<Empty title="No products yet" icon="box-seam" />}
        />
      </div>
      <div className="mt-7 grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div>
          <CardHead title="Pending access requests" sub="An Approver decides these; the code is emailed once approved." />
          <DataTable
            rows={pending.slice(0, 3)}
            cols={requests}
            rowKey={(r) => r.id}
            pageSize={3}
            empty={
              <Empty title="All requests reviewed" icon="shield-check" desc="New access requests will appear here." />
            }
          />
        </div>
        <Card>
          <CardHead title="Recent activity" icon="clock-history" />
          <div className="divide-y divide-line">
            {logs.slice(0, 4).map((l) => (
              <div key={l.id} className="flex gap-3 py-3">
                <span className="mt-1 text-brand-2">
                  <I n={l.status === 'Success' ? 'check-circle' : 'shield-exclamation'} />
                </span>
                <div>
                  <div className="text-sm leading-relaxed">{l.description}</div>
                  <div className="mt-1 text-xs text-muted">
                    {l.date} · {l.time}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <div className="mt-7 flex items-center gap-2 border-t border-line pt-4 text-xs text-muted">
        <I n="shield-check" /> All product information is confidential. Access is role-controlled and activity is
        recorded.
      </div>
    </>
  );
}
