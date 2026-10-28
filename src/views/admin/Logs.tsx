import { useState } from 'react';
import { useStore } from '@/lib/store';
import { includes } from '@/utils/helpers';
import { ROLE_LABEL, type LogEntry } from '@/lib/types';
import { Badge, DataTable, Empty, FilterSelect, Input, PageHeader, Toolbar, type Col } from '@/components/ui';

export default function Logs() {
  const { logs } = useStore();
  const [q, setQ] = useState('');
  const [user, setUser] = useState('');
  const [role, setRole] = useState('');
  const [mod, setMod] = useState('');
  const [action, setAction] = useState('');
  const [date, setDate] = useState('');
  const uniq = (f: (l: LogEntry) => string) => [...new Set(logs.map(f))].sort();

  const rows = logs.filter(
    (l) =>
      includes([l.user, l.description, l.action, l.module], q) &&
      (!user || l.user === user) &&
      (!role || ROLE_LABEL[l.role] === role) &&
      (!mod || l.module === mod) &&
      (!action || l.action === action) &&
      (!date || l.date === date),
  );
  const cols: Col<LogEntry>[] = [
    {
      key: 'u',
      header: 'User',
      sort: (l) => l.user,
      render: (l) => <span className="whitespace-nowrap font-semibold">{l.user}</span>,
    },
    {
      key: 'r',
      header: 'Role',
      render: (l) => <span className="whitespace-nowrap text-muted">{ROLE_LABEL[l.role]}</span>,
    },
    { key: 'a', header: 'Action', sort: (l) => l.action, render: (l) => l.action },
    { key: 'm', header: 'Module', sort: (l) => l.module, render: (l) => l.module },
    {
      key: 'd',
      header: 'Description',
      render: (l) => <span className="text-muted">{l.description}</span>,
      className: 'min-w-72',
    },
    {
      key: 'dt',
      header: 'Date',
      sort: (l) => l.date + l.time,
      render: (l) => <span className="whitespace-nowrap">{l.date}</span>,
    },
    { key: 't', header: 'Time', render: (l) => <span className="font-mono text-xs">{l.time}</span> },
    { key: 's', header: 'Status', render: (l) => <Badge status={l.status} /> },
  ];
  return (
    <>
      <PageHeader
        title="Activity Logs"
        sub="Every major action in the system, newest first."
        crumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Activity Logs' }]}
      />
      <Toolbar search={q} onSearch={setQ} placeholder="Search activity">
        <FilterSelect label="User" value={user} onChange={setUser} options={uniq((l) => l.user)} />
        <FilterSelect label="Role" value={role} onChange={setRole} options={Object.values(ROLE_LABEL)} />
        <FilterSelect label="Module" value={mod} onChange={setMod} options={uniq((l) => l.module)} />
        <FilterSelect label="Action" value={action} onChange={setAction} options={uniq((l) => l.action)} />
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Filter by date"
          className="w-auto!"
        />
      </Toolbar>
      <DataTable
        rows={rows}
        cols={cols}
        rowKey={(l) => l.id}
        pageSize={10}
        empty={<Empty icon="clock-history" title="No activity found." desc="Try clearing the filters." />}
      />
    </>
  );
}
