import { useState, type ReactNode } from 'react';
import { now, useStore } from '@/lib/store';
import { ROLE_LABEL } from '@/lib/types';
import { includes } from '@/utils/helpers';
import { Badge, Button, Card, CardHead, I, PageHeader, Select, Stat, Toolbar } from '@/components/ui';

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

function LogTable({ s }: { s: Section }) {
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
        <p className="text-sm text-muted">Nothing recorded for this month.</p>
      )}
    </Card>
  );
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const newestFirst = <T extends { date: string; time: string }>(a: T, b: T) => (a.date + a.time < b.date + b.time ? 1 : -1);

// For the Super Admin: who asked for access (and which Approver decided), and who signed in, by month.
export default function AccessLogs() {
  const { products, otp, users, logs } = useStore();
  const thisMonth = now().date.slice(0, 7);
  const signIns = logs.filter((l) => l.action === 'Login' || l.action === 'Login Failed');
  const months = [...new Set([thisMonth, ...otp.map((r) => r.date.slice(0, 7)), ...signIns.map((l) => l.date.slice(0, 7))])]
    .filter((m) => /^\d{4}-\d{2}$/.test(m))
    .sort()
    .reverse();
  const [ym, setYm] = useState(thisMonth);
  const [q, setQ] = useState('');
  const prod = (id: string) => products.find((p) => p.id === id);
  const who = (id: string) => users.find((u) => u.id === id);

  const requests = otp
    .filter((r) => inMonth(r.date, ym))
    .filter((r) => includes([who(r.userId)?.name, prod(r.productId)?.name, prod(r.productId)?.code, r.decidedBy], q))
    .sort(newestFirst);
  const logins = signIns.filter((l) => inMonth(l.date, ym)).filter((l) => includes([l.user], q)).sort(newestFirst);
  const n = <T,>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length;

  const sections: Section[] = [
    {
      key: 'requests',
      title: 'Access requests',
      icon: 'key',
      head: ['Requested', 'Requested by', 'Role', 'For', 'Reason', 'Status', 'Decided by', 'Decided', 'Code used'],
      rows: requests.map((r) => {
        const u = who(r.userId);
        const p = prod(r.productId);
        const part =
          r.scope === 'hotspot' ? [...(p?.hotspots ?? []), ...(p?.boxHotspots ?? [])].find((h) => h.id === r.hotspotId) : undefined;
        const target = `${p ? `${p.name} (${p.code})` : 'Deleted product'}${r.scope === 'hotspot' ? ` · hotspot "${part?.name ?? 'detail'}"` : ''}`;
        const used = r.status === 'Approved' ? (r.used ? 'Yes' : 'No') : '—';
        const by = r.status === 'Pending' ? '—' : (r.decidedBy ?? '—');
        const at = r.status === 'Pending' ? '—' : (r.decidedAt ?? '—');
        const text = [
          `${r.date} ${r.time}`,
          u?.name ?? 'Deleted user',
          u ? ROLE_LABEL[u.role] : '—',
          target,
          r.reason || '—',
        ];
        return {
          cells: [...text, <Badge key="s" status={r.status} />, by, at, used],
          csv: [...text, r.status, by, at, used],
        };
      }),
    },
    {
      key: 'logins',
      title: 'Sign-ins',
      icon: 'box-arrow-in-right',
      head: ['Date and time', 'User', 'Role', 'Result', 'Details'],
      rows: logins.map((l) => {
        const result = l.action === 'Login' ? 'Success' : 'Failed';
        const text = [`${l.date} ${l.time}`, l.user, ROLE_LABEL[l.role] ?? l.role];
        return {
          cells: [...text, <Badge key="r" status={result} />, l.description],
          csv: [...text, result, l.description],
        };
      }),
    },
  ];

  const exportCsv = () => {
    const lines = [`Access logs,${monthName(ym)}`];
    for (const s of sections) {
      lines.push('', s.title, s.head.map(csvCell).join(','));
      for (const r of s.rows) lines.push(r.csv.map((c) => csvCell(c ?? '')).join(','));
    }
    // A byte-order mark so Excel reads the file as UTF-8.
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `access-logs-${ym}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const okLogins = logins.filter((l) => l.action === 'Login');
  return (
    <>
      <PageHeader
        title="Access Logs"
        sub={`Who requested access and who signed in, ${monthName(ym)}.`}
        crumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Access Logs' }]}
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
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon="key"
          label="Access requests"
          value={requests.length}
          tone="warn"
          hint={`${n(requests, (r) => r.status === 'Approved')} approved · ${n(requests, (r) => r.status === 'Rejected')} rejected · ${n(requests, (r) => r.status === 'Pending')} pending`}
        />
        <Stat
          icon="box-arrow-in-right"
          label="Successful sign-ins"
          value={okLogins.length}
          hint={`${new Set(okLogins.map((l) => l.user)).size} different users`}
        />
        <Stat icon="shield-exclamation" label="Failed sign-ins" value={logins.length - okLogins.length} tone="bad" />
      </div>
      <div className="mt-6 print:hidden">
        <Toolbar search={q} onSearch={setQ} placeholder="Search by user, product, or Approver" />
      </div>
      <div className="mt-2 space-y-6">
        {sections.map((s) => (
          <LogTable key={s.key} s={s} />
        ))}
      </div>
      <p className="mt-6 flex items-center gap-2 text-xs text-muted print:hidden">
        <I n="info-circle" />
        Sign-ins come from the activity log, which keeps the latest 1,000 entries on this page.
      </p>
    </>
  );
}
