import { useState, type ReactNode } from 'react';
import { now, useStore } from '@/lib/store';
import { ROLE_LABEL } from '@/lib/types';
import { Badge, Button, Card, CardHead, I, Mono, PageHeader, Select, Stat } from '@/components/ui';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const inMonth = (date: string | undefined, ym: string) => !!date && date.slice(0, 7) === ym;

interface Section {
  key: string;
  title: string;
  icon: string;
  head: string[];
  rows: { cells: ReactNode[]; csv: string[] }[];
}

function ReportTable({ s }: { s: Section }) {
  return (
    <Card className="break-inside-avoid">
      <CardHead title={`${s.title} (${s.rows.length})`} icon={s.icon} />
      {s.rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-160 text-left text-sm">
            <thead className="bg-soft text-xs uppercase tracking-wide text-muted">
              <tr>
                {s.head.map((h) => (
                  <th key={h} className="px-3 py-2.5">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {s.rows.map((r, i) => (
                <tr key={i}>
                  {r.cells.map((c, j) => (
                    <td key={j} className="px-3 py-2 align-top">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted">Nothing recorded this month.</p>
      )}
    </Card>
  );
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

// Activity for one month: QA and Laboratory results, Approver decisions, access requests, and
// products added or updated. For Super Admins and Approvers.
export default function Reports() {
  const { user, products, verifs, approvals, otp, users, logs } = useStore();
  const thisMonth = now().date.slice(0, 7);
  const months = [
    ...new Set([
      thisMonth,
      ...verifs.map((v) => v.date.slice(0, 7)),
      ...approvals.map((a) => a.date.slice(0, 7)),
      ...otp.map((r) => r.date.slice(0, 7)),
      ...products.flatMap((p) => [p.created.slice(0, 7), p.updated.slice(0, 7)]),
    ]),
  ]
    .filter((m) => /^\d{4}-\d{2}$/.test(m))
    .sort()
    .reverse();
  const [ym, setYm] = useState(thisMonth);
  const role = user!.role;
  const prod = (id: string) => products.find((p) => p.id === id);
  const who = (id: string) => users.find((u) => u.id === id);

  const vs = verifs.filter((v) => v.status === 'Submitted' && inMonth(v.date, ym));
  const as = approvals.filter((a) => inMonth(a.date, ym));
  const rs = otp.filter((r) => inMonth(r.date, ym));
  const added = products.filter((p) => inMonth(p.created, ym));
  const updated = products.filter((p) => inMonth(p.updated, ym) && !inMonth(p.created, ym));
  // Only Super Admins can read the activity log, where failed code attempts are recorded.
  const failedCodes = role === 'admin' ? logs.filter((l) => l.action === 'OTP Failed' && inMonth(l.date, ym)).length : null;
  const n = <T,>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length;

  const sections: Section[] = [
    {
      key: 'verifications',
      title: 'QA and Laboratory results',
      icon: 'clipboard-check',
      head: ['Date', 'Product', 'Team', 'Checked by', 'Result', 'Remarks'],
      rows: vs.map((v) => {
        const p = prod(v.productId);
        const team = v.role === 'qa' ? 'QA' : 'Laboratory';
        return {
          cells: [v.date, p ? `${p.name} (${p.code})` : 'Deleted product', team, v.userName ?? 'Unknown', <Badge key="r" status={v.result} />, v.remarks],
          csv: [v.date, p ? `${p.name} (${p.code})` : 'Deleted product', team, v.userName ?? 'Unknown', v.result, v.remarks],
        };
      }),
    },
    {
      key: 'approvals',
      title: 'Product approvals',
      icon: 'patch-check',
      head: ['Date', 'Product', 'Approver', 'Decision', 'Remarks'],
      rows: as.map((a) => {
        const p = prod(a.productId);
        const name = p ? `${p.name} (${p.code})` : 'Deleted product';
        return {
          cells: [`${a.date} ${a.time}`, name, a.approverName, <Badge key="d" status={a.decision} />, a.remarks],
          csv: [`${a.date} ${a.time}`, name, a.approverName, a.decision, a.remarks],
        };
      }),
    },
    {
      key: 'access',
      title: 'Access requests',
      icon: 'key',
      head: ['Date', 'Requested by', 'Role', 'For', 'Status', 'Code used'],
      rows: rs.map((r) => {
        const u = who(r.userId);
        const p = prod(r.productId);
        const part = r.scope === 'hotspot' ? [...(p?.hotspots ?? []), ...(p?.boxHotspots ?? [])].find((h) => h.id === r.hotspotId) : undefined;
        const target = `${p ? p.code : 'Deleted product'}${r.scope === 'hotspot' ? ` · part "${part?.name ?? 'detail'}"` : ''}`;
        const used = r.status === 'Approved' ? (r.used ? 'Yes' : 'No') : '—';
        return {
          cells: [`${r.date} ${r.time}`, u?.name ?? 'Deleted user', u ? ROLE_LABEL[u.role] : '—', target, <Badge key="s" status={r.status} />, used],
          csv: [`${r.date} ${r.time}`, u?.name ?? 'Deleted user', u ? ROLE_LABEL[u.role] : '', target, r.status, used],
        };
      }),
    },
    {
      key: 'products',
      title: 'Products added and updated',
      icon: 'box-seam',
      head: ['Date', 'Product', 'Brand', 'Change', 'By'],
      rows: [
        ...added.map((p) => ({ p, date: p.created, change: 'Added' })),
        ...updated.map((p) => ({ p, date: p.updated, change: 'Updated' })),
      ]
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .map(({ p, date, change }) => ({
          cells: [date, <span key="p">{p.name} <Mono>{p.code}</Mono></span>, p.category, change, p.updatedBy ?? '—'],
          csv: [date, `${p.name} (${p.code})`, p.category, change, p.updatedBy ?? ''],
        })),
    },
  ];

  const exportCsv = () => {
    const lines = [`Monthly report,${monthName(ym)}`];
    for (const s of sections) {
      lines.push('', s.title, s.head.map(csvCell).join(','));
      for (const r of s.rows) lines.push(r.csv.map((c) => csvCell(c ?? '')).join(','));
    }
    // A byte-order mark so Excel reads the file as UTF-8.
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `monthly-report-${ym}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHeader
        title="Monthly Reports"
        sub={`Activity for ${monthName(ym)}.`}
        crumbs={[{ label: 'Dashboard', to: `/${role}` }, { label: 'Monthly Reports' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <Select value={ym} onChange={(e) => setYm(e.target.value)} aria-label="Month" className="w-auto! min-w-44">
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthName(m)}
                </option>
              ))}
            </Select>
            <Button variant="outline" icon="filetype-csv" onClick={exportCsv}>
              Export CSV
            </Button>
            <Button variant="outline" icon="printer" onClick={() => window.print()}>
              Print
            </Button>
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon="clipboard-check"
          label="QA and Lab results"
          value={vs.length}
          hint={`${n(vs, (v) => v.result === 'Passed')} passed · ${n(vs, (v) => v.result === 'Failed')} failed · ${n(vs, (v) => v.result === 'Needs Revision')} need revision`}
        />
        <Stat
          icon="patch-check"
          label="Product approvals"
          value={as.length}
          hint={`${n(as, (a) => a.decision === 'Approved')} approved · ${n(as, (a) => a.decision === 'Rejected')} rejected`}
        />
        <Stat
          icon="key"
          label="Access requests"
          value={rs.length}
          tone="warn"
          hint={`${n(rs, (r) => r.status === 'Approved')} approved · ${n(rs, (r) => r.status === 'Rejected')} rejected · ${n(rs, (r) => r.status === 'Pending')} pending${failedCodes !== null ? ` · ${failedCodes} wrong codes` : ''}`}
        />
        <Stat icon="box-seam" label="Products added / updated" value={`${added.length} / ${updated.length}`} />
      </div>
      <div className="mt-6 space-y-6">
        {sections.map((s) => (
          <ReportTable key={s.key} s={s} />
        ))}
      </div>
      <p className="mt-6 flex items-center gap-2 text-xs text-muted print:hidden">
        <I n="info-circle" />
        Products show only their latest change, so a product updated again later appears under that later month.
      </p>
    </>
  );
}
