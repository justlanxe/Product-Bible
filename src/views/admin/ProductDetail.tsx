import { useState, type ReactNode } from 'react';
import { navigate, useStore } from '@/lib/store';
import { assignLabel } from '@/utils/helpers';
import { SHEET_FIELDS, parseLines } from '@/lib/types';
import { FormulationPanel, ProductGallery, SheetCard } from '@/components/ProductSheet';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Empty,
  I,
  Mono,
  PageHeader,
  Tabs,
  type Col,
} from '@/components/ui';

export const Info = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
    <dd className="mt-1 whitespace-pre-line text-sm">{children || <span className="text-muted">Not provided</span>}</dd>
  </div>
);

export default function AdminProductDetail({ id }: { id: string }) {
  const { products, users, logs, verifs } = useStore();
  const p = products.find((x) => x.id === id);
  const [tab, setTab] = useState<'general' | 'qa' | 'lab' | 'protect' | 'activity'>('general');
  const [reveal, setReveal] = useState(false);
  if (!p)
    return (
      <Empty
        icon="exclamation-octagon"
        title="Unable to load product information."
        action={
          <Button variant="outline" onClick={() => navigate('/admin/products')}>
            Back to products
          </Button>
        }
      />
    );
  const assignee = users.find((u) => u.id === p.assignedUser)?.name ?? 'All users in role';
  const events = [
    ...logs
      .filter((l) => l.description.includes(p.name))
      .map((l) => ({ id: l.id, when: `${l.date} ${l.time}`, who: l.user, what: l.description, status: l.status })),
    ...verifs
      .filter((v) => v.productId === p.id && v.status === 'Submitted')
      .map((v) => ({
        id: v.id,
        when: v.date,
        who: users.find((u) => u.id === v.userId)?.name ?? '',
        what: `${v.role === 'qa' ? 'QA' : 'Laboratory'} verification: ${v.result}`,
        status: v.result === 'Passed' ? 'Success' : v.result === 'Failed' ? 'Failed' : 'Warning',
      })),
  ].sort((a, b) => (a.when < b.when ? 1 : -1));
  type Ev = (typeof events)[number];
  const cols: Col<Ev>[] = [
    { key: 'w', header: 'When', render: (e) => <span className="whitespace-nowrap font-mono text-xs">{e.when}</span> },
    { key: 'u', header: 'User', render: (e) => e.who },
    { key: 'a', header: 'Activity', render: (e) => <span className="text-muted">{e.what}</span> },
    { key: 's', header: 'Status', render: (e) => <Badge status={e.status} /> },
  ];

  return (
    <>
      <PageHeader
        title={p.name}
        crumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Products', to: '/admin/products' }, { label: p.code }]}
        actions={
          <>
            <Button variant="outline" icon="arrow-left" onClick={() => navigate('/admin/products')}>
              Back
            </Button>
            <Button icon="pencil" onClick={() => navigate(`/admin/products/${p.id}/edit`)}>
              Edit Product
            </Button>
          </>
        }
      />
      <Card className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ProductGallery p={p} watermark={false} />
        <dl className="grid content-start gap-x-6 gap-y-4 sm:grid-cols-2">
          <Info label="Product Code">
            <Mono>{p.code}</Mono>
          </Info>
          <Info label="Brand">{p.category}</Info>
          <Info label="Status">
            <Badge status={p.archived ? 'Archived' : p.status} />
          </Info>
          <Info label="Assigned Role">{assignLabel(p.assignedRole)}</Info>
          <Info label="Assigned User">{assignee}</Info>
          <Info label="Protection">
            {p.protect.enabled ? <Badge status="Locked" label="Protected" /> : <Badge status="Unprotected" />}
          </Info>
          <Info label="Date Created">{p.created}</Info>
          <Info label="Last Updated">{p.updated}</Info>
          <Info label="Updated By">{p.updatedBy ?? 'Super Admin'}</Info>
          <div className="border-t border-line pt-4 sm:col-span-2">
            <FormulationPanel p={p} />
          </div>
        </dl>
      </Card>
      {SHEET_FIELDS.some(([k]) => p.sheet?.[k]?.trim()) && (
        <div className="mb-6 space-y-6">
          <SheetCard p={p} />
        </div>
      )}
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'general', label: 'General Information', icon: 'info-circle' },
          { id: 'qa', label: 'Quality Assurance', icon: 'clipboard-check' },
          { id: 'lab', label: 'Laboratory', icon: 'flask' },
          { id: 'protect', label: 'Protection', icon: 'shield-lock' },
          { id: 'activity', label: 'Activity', icon: 'clock-history', count: events.length },
        ]}
      />
      {tab === 'general' && (
        <Card>
          <dl className="grid gap-5 sm:grid-cols-2">
            <Info label="Product Name">{p.name}</Info>
            <Info label="Product Code">{p.code}</Info>
            <Info label="QA Summary">{p.qa.description}</Info>
            <Info label="Laboratory Summary">{p.lab.description}</Info>
          </dl>
        </Card>
      )}
      {tab === 'qa' && (
        <Card>
          <dl className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Info label="QA Product Description">{p.qa.description}</Info>
            </div>
            <Info label="Quality Specifications">{p.qa.specs}</Info>
            <Info label="Quality Checking Parameters">
              {parseLines(p.qa.parameters).length ? (
                <ul className="list-inside list-disc">
                  {parseLines(p.qa.parameters).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              ) : (
                ''
              )}
            </Info>
            <Info label="Required Inspection Details">{p.qa.inspection}</Info>
            <Info label="QA Instructions / Remarks">{p.qa.remarks}</Info>
          </dl>
        </Card>
      )}
      {tab === 'lab' && (
        <Card>
          <dl className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Info label="Laboratory Product Description">{p.lab.description}</Info>
            </div>
            <Info label="Formulation Information">{p.lab.formulation}</Info>
            <Info label="Laboratory Specifications">{p.lab.specs}</Info>
            <div className="sm:col-span-2">
              <Info label="Testing Parameters">
                <span className="font-mono text-xs">{p.lab.testing}</span>
              </Info>
            </div>
            <Info label="Required Laboratory Details">{p.lab.details}</Info>
            <Info label="Laboratory Instructions / Remarks">{p.lab.remarks}</Info>
          </dl>
        </Card>
      )}
      {tab === 'protect' && (
        <Card className="space-y-4">
          <Alert
            kind={p.protect.enabled ? 'warning' : 'info'}
            title={p.protect.enabled ? 'This product is protected.' : 'This product is not protected.'}
          >
            {p.protect.enabled
              ? 'QA and Laboratory users need an approved one-time code. Access lasts 1 hour.'
              : 'Anyone assigned to this product can open it directly.'}
          </Alert>
          <dl className="grid gap-5 sm:grid-cols-3">
            <Info label="OTP Required">{p.protect.otp ? 'Yes' : 'No'}</Info>
            <Info label="Maximum OTP Attempts">{p.protect.maxAttempts}</Info>
            <Info label="Protected Fields">{(p.protect.fields ?? []).join(', ') || 'All product information'}</Info>
            <Info label="Assigned To">
              {p.assignedUser
                ? 'Specific user'
                : p.assignedRole === 'both'
                  ? 'All QA and Laboratory users'
                  : p.assignedRole === 'qa'
                    ? 'All QA users'
                    : 'All Laboratory users'}
            </Info>
            <Info label="Lock / Access Code">
              <span className="inline-flex items-center gap-2">
                <span className="font-mono tracking-widest">
                  {p.protect.accessCode ? (reveal ? p.protect.accessCode : '••••••') : '—'}
                </span>
                {p.protect.accessCode && (
                  <button
                    onClick={() => setReveal(!reveal)}
                    aria-label={reveal ? 'Hide access code' : 'Show access code'}
                    className="text-muted hover:text-fg"
                  >
                    <I n={reveal ? 'eye-slash' : 'eye'} />
                  </button>
                )}
              </span>
            </Info>
          </dl>
        </Card>
      )}
      {tab === 'activity' && (
        <DataTable
          rows={events}
          cols={cols}
          rowKey={(e) => e.id}
          empty={<Empty icon="clock-history" title="No activity recorded for this product yet." />}
        />
      )}
    </>
  );
}
