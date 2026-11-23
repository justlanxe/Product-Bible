import { useState } from 'react';
import { useStore } from '@/lib/store';
import { includes } from '@/utils/helpers';
import { ROLE_LABEL, type OtpRequest } from '@/lib/types';
import {
  Badge,
  Button,
  Confirm,
  DataTable,
  Empty,
  I,
  IconButton,
  Mono,
  Modal,
  PageHeader,
  Tabs,
  Toolbar,
  type Col,
} from '@/components/ui';
import { Info } from '../admin/ProductDetail';

export default function OtpApprovals() {
  const { otp, users, products, decideOtp } = useStore();
  const [tab, setTab] = useState<'Pending' | 'Approved' | 'Rejected' | 'History'>('Pending');
  const [q, setQ] = useState('');
  const [view, setView] = useState<OtpRequest | null>(null);
  const [act, setAct] = useState<{ r: OtpRequest; approve: boolean } | null>(null);

  const who = (r: OtpRequest) => users.find((u) => u.id === r.userId);
  const prod = (r: OtpRequest) => products.find((p) => p.id === r.productId);
  // The one hotspot a hotspot request is for (older requests have none).
  const part = (r: OtpRequest) =>
    [...(prod(r)?.hotspots ?? []), ...(prod(r)?.boxHotspots ?? [])].find((h) => h.id === r.hotspotId)?.name;
  const count = (s: string) => otp.filter((r) => r.status === s).length;
  const base = tab === 'History' ? otp.filter((r) => r.status !== 'Pending') : otp.filter((r) => r.status === tab);
  const rows = base
    .filter((r) => includes([who(r)?.name, prod(r)?.name, prod(r)?.code], q))
    .sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1));

  const cols: Col<OtpRequest>[] = [
    {
      key: 'u',
      header: 'Requesting User',
      sort: (r) => who(r)?.name ?? '',
      render: (r) => <span className="font-semibold">{who(r)?.name}</span>,
    },
    {
      key: 'r',
      header: 'Role',
      render: (r) => <span className="whitespace-nowrap">{who(r) && ROLE_LABEL[who(r)!.role]}</span>,
    },
    {
      key: 'p',
      header: 'Product / Formulation',
      render: (r) => (
        <div className="min-w-44">
          {prod(r)?.name}
          <div className="flex flex-wrap items-center gap-1.5">
            <Mono>{prod(r)?.code}</Mono>
            {r.scope === 'hotspot' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warn-tint px-2 py-0.5 text-[11px] font-semibold text-warn">
                <I n="lock-fill" />
                {part(r) ? `Hotspot: ${part(r)}` : 'Hotspot details'}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'd',
      header: 'Request Date',
      sort: (r) => r.date,
      render: (r) => r.date,
    },
    {
      key: 't',
      header: 'Request Time',
      render: (r) => <span className="font-mono text-xs">{r.time}</span>,
    },
    { key: 's', header: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'a',
      header: 'Action',
      render: (r) => (
        <div className="flex gap-0.5">
          <IconButton icon="eye" label="View" onClick={() => setView(r)} />
          {r.status === 'Pending' && (
            <>
              <IconButton icon="check-circle" label="Approve" onClick={() => setAct({ r, approve: true })} />
              <IconButton icon="x-circle" tone="danger" label="Reject" onClick={() => setAct({ r, approve: false })} />
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="OTP Approvals"
        sub="Approve or reject QA and Laboratory requests to open products and protected hotspots."
        crumbs={[{ label: 'Dashboard', to: '/approver' }, { label: 'OTP Approvals' }]}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          {
            id: 'Pending',
            label: 'Pending Requests',
            icon: 'hourglass-split',
            count: count('Pending'),
          },
          {
            id: 'Approved',
            label: 'Approved Requests',
            icon: 'check-circle',
            count: count('Approved'),
          },
          {
            id: 'Rejected',
            label: 'Rejected Requests',
            icon: 'x-circle',
            count: count('Rejected'),
          },
          { id: 'History', label: 'Approval History', icon: 'clock-history' },
        ]}
      />
      <Toolbar search={q} onSearch={setQ} placeholder="Search by user or product" />
      <DataTable
        rows={rows}
        cols={cols}
        rowKey={(r) => r.id}
        empty={
          <Empty
            icon="key"
            title={tab === 'Pending' ? 'No pending requests.' : 'No requests found.'}
            desc={tab === 'Pending' ? 'New OTP requests will appear here.' : undefined}
          />
        }
      />

      <Modal
        open={!!view}
        onClose={() => setView(null)}
        title="Request details"
        icon="key"
        footer={
          <Button variant="outline" onClick={() => setView(null)}>
            Close
          </Button>
        }
      >
        {view && (
          <dl className="grid gap-4 sm:grid-cols-2">
            <Info label="Requesting user">{who(view)?.name}</Info>
            <Info label="Role">{who(view) && ROLE_LABEL[who(view)!.role]}</Info>
            <Info label="Product">{prod(view)?.name}</Info>
            <Info label="Product code">{prod(view)?.code}</Info>
            <Info label="Requested">
              {view.date} at {view.time}
            </Info>
            <Info label="Access to">
              {view.scope === 'hotspot'
                ? `Protected hotspot only${part(view) ? `: ${part(view)}` : ''}`
                : 'Whole product'}
            </Info>
            <Info label="Status">
              <Badge status={view.status} />
            </Info>
            {view.reason && <Info label="Reason">{view.reason}</Info>}
            {view.decidedAt && <Info label="Decision recorded">{view.decidedAt}</Info>}
            {view.decidedBy && view.status !== 'Pending' && <Info label="Decided by">{view.decidedBy}</Info>}
          </dl>
        )}
      </Modal>
      <Confirm
        open={!!act}
        onClose={() => setAct(null)}
        danger={act ? !act.approve : false}
        icon="shield-check"
        title={act?.approve ? 'Approve this request?' : 'Reject this request?'}
        confirmLabel={act?.approve ? 'Approve' : 'Reject'}
        message={
          act && (
            <>
              {who(act.r)?.name} {act.approve ? 'will receive a one-time code to open' : 'will be denied access to'}{' '}
              <b>{prod(act.r)?.name}</b>.
            </>
          )
        }
        onConfirm={() => act && decideOtp(act.r.id, act.approve)}
      />
    </>
  );
}
