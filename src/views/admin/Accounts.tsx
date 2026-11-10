import { useState } from 'react';
import { DEFAULT_PASSWORD, now, useStore } from '@/lib/store';
import { includes } from '@/utils/helpers';
import { Avatar } from '@/layouts/layout';
import { ROLE_LABEL, type Role, type User } from '@/lib/types';
import {
  Badge,
  Button,
  Confirm,
  DataTable,
  Empty,
  Field,
  FilterSelect,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Toolbar,
  type Col,
} from '@/components/ui';
import { Info } from './ProductDetail';

function UserForm({ edit, onClose }: { edit: User | null; onClose: () => void }) {
  const { user: me, users, saveUser, toast } = useStore();
  // Your own role and status are locked so you cannot lock yourself out.
  const self = !!edit && edit.id === me?.id;
  const [f, setF] = useState<User>(
    () =>
      edit ?? {
        id: `u${Date.now()}`,
        name: '',
        email: '',
        username: '',
        // New accounts start on the default password and must change it at first sign-in.
        password: DEFAULT_PASSWORD,
        mustChangePassword: true,
        role: 'qa',
        active: true,
        archived: false,
        phone: '',
        lastLogin: 'Never',
        created: now().date,
      },
  );
  const [e, setE] = useState<Record<string, string>>({});
  const set = (p: Partial<User>) => setF((x) => ({ ...x, ...p }));
  const save = () => {
    const er: Record<string, string> = {};
    if (!f.name.trim()) er.name = 'Enter the full name.';
    const email = f.email.trim();
    const owner = users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.id !== f.id);
    if (!/^\S+@\S+\.\S+$/.test(email)) er.email = 'Enter a valid email address.';
    else if (owner) er.email = `This email is already used by ${owner.name}. Each account needs its own email.`;
    if (!f.username.trim()) er.username = 'Enter a username.';
    else if (users.some((u) => u.username.toLowerCase() === f.username.toLowerCase() && u.id !== f.id))
      er.username = 'This username is taken.';
    setE(er);
    if (Object.keys(er).length) return;
    saveUser({ ...f, email }, !edit);
    toast('success', edit ? 'Account successfully updated.' : `Account created. Temporary password: ${DEFAULT_PASSWORD}`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={edit ? 'Edit User' : 'Add User'}
      icon={edit ? 'pencil' : 'person-plus'}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button icon="check2-circle" onClick={save}>
            {edit ? 'Save Changes' : 'Create User'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full Name" required error={e.name}>
          <Input value={f.name} onChange={(x) => set({ name: x.target.value })} />
        </Field>
        <Field label="Email" required error={e.email}>
          <Input type="email" value={f.email} onChange={(x) => set({ email: x.target.value })} />
        </Field>
        <Field label="Username" required error={e.username}>
          <Input value={f.username} onChange={(x) => set({ username: x.target.value })} />
        </Field>
        {!edit ? (
          <Field label="Temporary Password" hint="The default password. The user must change it at first sign-in.">
            <Input value={DEFAULT_PASSWORD} readOnly className="font-mono" />
          </Field>
        ) : (
          <Field label="Phone">
            <Input value={f.phone} onChange={(x) => set({ phone: x.target.value })} />
          </Field>
        )}
        <Field label="Role" hint={self ? "You can't change your own role." : undefined}>
          <Select value={f.role} disabled={self} onChange={(x) => set({ role: x.target.value as Role })}>
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status" hint={self ? "You can't deactivate your own account." : undefined}>
          <Select
            value={f.active ? 'Active' : 'Inactive'}
            disabled={self}
            onChange={(x) => set({ active: x.target.value === 'Active' })}
          >
            <option>Active</option>
            <option>Inactive</option>
          </Select>
        </Field>
      </div>
    </Modal>
  );
}

export default function Accounts() {
  const { user: me, users, patchUser, deleteUser, toast } = useStore();
  const [tab, setTab] = useState<'all' | 'active' | 'inactive'>('all');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [form, setForm] = useState<{ edit: User | null } | null>(null);
  const [view, setView] = useState<User | null>(null);
  const [toggle, setToggle] = useState<User | null>(null);
  const [reset, setReset] = useState<User | null>(null);
  const [resetDone, setResetDone] = useState<User | null>(null);
  const [del, setDel] = useState<User | null>(null);

  const live = users.filter((u) => !u.archived);
  const byTab = live.filter((u) => tab === 'all' || (tab === 'active' ? u.active : !u.active));
  const rows = byTab.filter(
    (u) => includes([u.name, u.email, u.username], q) && (!role || ROLE_LABEL[u.role] === role),
  );

  const cols: Col<User>[] = [
    {
      key: 'n',
      header: 'Name',
      sort: (u) => u.name,
      render: (u) => (
        <div className="flex min-w-40 items-center gap-3">
          <Avatar user={u} className="size-9 shrink-0 bg-tint! text-xs text-okt!" />
          <span className="font-semibold">{u.name}</span>
        </div>
      ),
    },
    {
      key: 'e',
      header: 'Email',
      render: (u) => <span className="text-muted">{u.email}</span>,
    },
    {
      key: 'un',
      header: 'Username',
      render: (u) => <span className="font-mono text-xs">{u.username}</span>,
    },
    {
      key: 'r',
      header: 'Role',
      sort: (u) => u.role,
      render: (u) => <span className="whitespace-nowrap">{ROLE_LABEL[u.role]}</span>,
    },
    {
      key: 's',
      header: 'Status',
      sort: (u) => +u.active,
      render: (u) => <Badge status={u.active ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'l',
      header: 'Last Login',
      sort: (u) => u.lastLogin,
      render: (u) => <span className="whitespace-nowrap text-xs">{u.lastLogin}</span>,
    },
    {
      key: 'c',
      header: 'Date Created',
      sort: (u) => u.created,
      render: (u) => <span className="whitespace-nowrap">{u.created}</span>,
    },
    {
      key: 'a',
      header: 'Actions',
      render: (u) => (
        <div className="flex gap-0.5">
          <IconButton icon="eye" label="View" onClick={() => setView(u)} />
          <IconButton icon="pencil" label="Edit" onClick={() => setForm({ edit: u })} />
          {u.id !== me?.id && (
            <IconButton
              icon={u.active ? 'person-dash' : 'person-check'}
              label={u.active ? 'Deactivate' : 'Activate'}
              onClick={() => setToggle(u)}
            />
          )}
          <IconButton icon="key" label="Reset Password" onClick={() => setReset(u)} />
          {u.id !== me?.id && <IconButton icon="trash" label="Delete" onClick={() => setDel(u)} />}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        sub="Create, update and control access for every user."
        crumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Users' }]}
        actions={
          <Button icon="person-plus" onClick={() => setForm({ edit: null })}>
            Add User
          </Button>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'all', label: 'All Users', count: live.length },
          {
            id: 'active',
            label: 'Active Users',
            count: live.filter((u) => u.active).length,
          },
          {
            id: 'inactive',
            label: 'Inactive Users',
            count: live.filter((u) => !u.active).length,
          },
        ]}
      />
      <Toolbar search={q} onSearch={setQ} placeholder="Search by name, email or username">
        <FilterSelect label="Role" value={role} onChange={setRole} options={Object.values(ROLE_LABEL)} />
      </Toolbar>
      <DataTable
        rows={rows}
        cols={cols}
        rowKey={(u) => u.id}
        empty={<Empty icon="people" title="No users found." desc="Try a different search or tab." />}
      />

      {form && <UserForm edit={form.edit} onClose={() => setForm(null)} />}
      <Modal
        open={!!view}
        onClose={() => setView(null)}
        title="User details"
        icon="person-circle"
        footer={
          <Button variant="outline" onClick={() => setView(null)}>
            Close
          </Button>
        }
      >
        {view && (
          <dl className="grid gap-4 sm:grid-cols-2">
            <Info label="Name">{view.name}</Info>
            <Info label="Role">{ROLE_LABEL[view.role]}</Info>
            <Info label="Email">{view.email}</Info>
            <Info label="Username">{view.username}</Info>
            <Info label="Phone">{view.phone}</Info>
            <Info label="Status">
              <Badge status={view.active ? 'Active' : 'Inactive'} />
            </Info>
            <Info label="Last Login">{view.lastLogin}</Info>
            <Info label="Date Created">{view.created}</Info>
          </dl>
        )}
      </Modal>
      <Confirm
        open={!!toggle}
        onClose={() => setToggle(null)}
        danger={!!toggle?.active}
        title={toggle?.active ? 'Deactivate account?' : 'Activate account?'}
        confirmLabel={toggle?.active ? 'Deactivate' : 'Activate'}
        message={
          toggle?.active ? (
            <>{toggle.name} will no longer be able to sign in.</>
          ) : (
            <>{toggle?.name} will be able to sign in again.</>
          )
        }
        onConfirm={() => {
          if (toggle) {
            patchUser(toggle.id, { active: !toggle.active }, toggle.active ? 'Deactivate' : 'Activate');
            toast('success', `Account ${toggle.active ? 'deactivated' : 'activated'}.`);
          }
        }}
      />
      <Confirm
        open={!!reset}
        onClose={() => setReset(null)}
        title="Reset password?"
        icon="key"
        confirmLabel="Reset password"
        message={
          <>
            The password of {reset?.name} will be set to the default <b className="font-mono">{DEFAULT_PASSWORD}</b>. They must
            choose a new password the next time they sign in.
          </>
        }
        onConfirm={() => {
          const u = reset;
          if (!u) return;
          // Show the success dialog right away; take it back if the server rejects the reset.
          setResetDone(u);
          patchUser(u.id, { password: DEFAULT_PASSWORD, mustChangePassword: true }, 'Reset').then(
            (ok) => ok || setResetDone(null),
          );
        }}
      />
      {/* Closed only with Confirm: no X, Escape or outside click. */}
      <Modal
        open={!!resetDone}
        onClose={() => setResetDone(null)}
        dismissable={false}
        title="Password reset successfully"
        icon="check-circle"
        size="sm"
        footer={<Button onClick={() => setResetDone(null)}>Confirm</Button>}
      >
        <p className="text-sm leading-relaxed text-muted">
          The password of {resetDone?.name} is now the default <b className="font-mono text-fg">{DEFAULT_PASSWORD}</b>.
          They must choose a new password the next time they sign in.
        </p>
      </Modal>
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        danger
        typed="DELETE"
        title="Delete account?"
        confirmLabel="Delete forever"
        message={
          <>
            {del?.name}&apos;s account will be erased and they can no longer sign in. This cannot be undone. Their
            verification records and activity log entries are kept under their name. To block access for now, deactivate
            the account instead.
          </>
        }
        onConfirm={() => {
          if (del) {
            deleteUser(del.id);
            toast('success', 'Account deleted.');
          }
        }}
      />
    </>
  );
}
