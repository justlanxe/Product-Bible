import { useState } from 'react';
import { useStore } from '@/lib/store';
import { ROLE_LABEL, type Product, type User, type Verification } from '@/lib/types';
import {
  Badge,
  Button,
  Confirm,
  DataTable,
  Empty,
  IconButton,
  Mono,
  Modal,
  PageHeader,
  ProductImage,
  Tabs,
  type Col,
} from '@/components/ui';
import { Info } from './ProductDetail';

type Target = { kind: 'product' | 'user' | 'record'; id: string; name: string };

export default function Archive() {
  const {
    products,
    users,
    verifs,
    setProductArchived,
    patchUser,
    setVerifArchived,
    deleteProduct,
    deleteUser,
    deleteVerif,
    toast,
  } = useStore();
  const [tab, setTab] = useState<'products' | 'accounts' | 'records'>('products');
  const [del, setDel] = useState<Target | null>(null);
  const [view, setView] = useState<Target | null>(null);
  const aP = products.filter((p) => p.archived);
  const aU = users.filter((u) => u.archived);
  const aR = verifs.filter((v) => v.archived);
  const pname = (id: string) => products.find((p) => p.id === id)?.name ?? 'Unknown product';

  const actions = (t: Target, restore: () => void) => (
    <div className="flex gap-0.5">
      <IconButton icon="eye" label="View" onClick={() => setView(t)} />
      <IconButton
        icon="arrow-counterclockwise"
        label="Restore"
        onClick={() => {
          restore();
          toast('success', `${t.name} was restored.`);
        }}
      />
      <IconButton icon="trash" tone="danger" label="Permanently Delete" onClick={() => setDel(t)} />
    </div>
  );

  const pCols: Col<Product>[] = [
    {
      key: 'i',
      header: 'Image',
      render: (p) => <ProductImage src={p.image} alt={p.name} className="size-12 rounded-lg" />,
    },
    {
      key: 'n',
      header: 'Product',
      render: (p) => (
        <div>
          <b>{p.name}</b>
          <div>
            <Mono>{p.code}</Mono>
          </div>
        </div>
      ),
    },
    { key: 'c', header: 'Brand', render: (p) => p.category },
    { key: 'u', header: 'Last Updated', render: (p) => p.updated },
    { key: 's', header: 'Status', render: () => <Badge status="Archived" /> },
    {
      key: 'a',
      header: 'Actions',
      render: (p) => actions({ kind: 'product', id: p.id, name: p.name }, () => setProductArchived(p.id, false)),
    },
  ];
  const uCols: Col<User>[] = [
    { key: 'n', header: 'Name', render: (u) => <b>{u.name}</b> },
    { key: 'e', header: 'Email', render: (u) => <span className="text-muted">{u.email}</span> },
    { key: 'r', header: 'Role', render: (u) => ROLE_LABEL[u.role] },
    { key: 'l', header: 'Last Login', render: (u) => u.lastLogin },
    { key: 's', header: 'Status', render: () => <Badge status="Archived" /> },
    {
      key: 'a',
      header: 'Actions',
      render: (u) =>
        actions({ kind: 'user', id: u.id, name: u.name }, () => patchUser(u.id, { archived: false }, 'Restore')),
    },
  ];
  const rCols: Col<Verification>[] = [
    {
      key: 'p',
      header: 'Record',
      render: (v) => (
        <div>
          <b>{pname(v.productId)}</b>
          <div className="text-xs text-muted">{v.role === 'qa' ? 'QA verification' : 'Laboratory result'}</div>
        </div>
      ),
    },
    { key: 'd', header: 'Date', render: (v) => v.date },
    { key: 'r', header: 'Result', render: (v) => <Badge status={v.result} /> },
    { key: 's', header: 'Status', render: () => <Badge status="Archived" /> },
    {
      key: 'a',
      header: 'Actions',
      render: (v) =>
        actions({ kind: 'record', id: v.id, name: `Record for ${pname(v.productId)}` }, () =>
          setVerifArchived(v.id, false),
        ),
    },
  ];
  const none = (icon: string, what: string) => (
    <Empty
      icon={icon}
      title={`No archived ${what}.`}
      desc="Items you archive will be kept here until you restore or delete them."
    />
  );

  return (
    <>
      <PageHeader
        title="Archive"
        sub="Archived items are hidden from users but can be restored."
        crumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Archive' }]}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'products', label: 'Archived Products', icon: 'box-seam', count: aP.length },
          { id: 'accounts', label: 'Archived Accounts', icon: 'people', count: aU.length },
          { id: 'records', label: 'Archived Records', icon: 'file-earmark-text', count: aR.length },
        ]}
      />
      {tab === 'products' && (
        <DataTable rows={aP} cols={pCols} rowKey={(p) => p.id} empty={none('box-seam', 'products')} />
      )}
      {tab === 'accounts' && (
        <DataTable rows={aU} cols={uCols} rowKey={(u) => u.id} empty={none('people', 'accounts')} />
      )}
      {tab === 'records' && (
        <DataTable rows={aR} cols={rCols} rowKey={(v) => v.id} empty={none('file-earmark-text', 'records')} />
      )}

      <Modal
        open={!!view}
        onClose={() => setView(null)}
        title="Archived item"
        icon="archive"
        size="sm"
        footer={
          <Button variant="outline" onClick={() => setView(null)}>
            Close
          </Button>
        }
      >
        {view && (
          <dl className="grid gap-3">
            <Info label="Item">{view.name}</Info>
            <Info label="Type">{view.kind === 'record' ? 'Verification record' : view.kind}</Info>
            <Info label="Status">
              <Badge status="Archived" />
            </Info>
          </dl>
        )}
      </Modal>
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        danger
        typed="DELETE"
        title="Permanently delete?"
        confirmLabel="Delete forever"
        message={
          del?.kind === 'user' ? (
            <>
              “{del.name}” will be erased and cannot be recovered. Their verification records and activity log
              entries are kept under their name.
            </>
          ) : (
            <>“{del?.name}” will be erased and cannot be recovered. Linked history stays in the activity log.</>
          )
        }
        onConfirm={() => {
          if (!del) return;
          if (del.kind === 'product') deleteProduct(del.id);
          else if (del.kind === 'user') deleteUser(del.id);
          else deleteVerif(del.id);
          toast('success', 'Item permanently deleted.');
        }}
      />
    </>
  );
}
