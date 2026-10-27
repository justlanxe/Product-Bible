import { useState } from 'react';
import { navigate, useStore } from '@/lib/store';
import { assignShort, includes } from '@/utils/helpers';
import {
  Badge,
  Button,
  Confirm,
  DataTable,
  Empty,
  FilterSelect,
  I,
  IconButton,
  Mono,
  PageHeader,
  ProductImage,
  Toolbar,
  type Col,
} from '@/components/ui';
import type { Product } from '@/lib/types';

export default function Products() {
  const { products, verifs, setProductArchived, deleteProduct, toast, settings } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [arch, setArch] = useState<Product | null>(null);
  const [del, setDel] = useState<Product | null>(null);

  const all = products.filter((p) => !p.archived);
  const rows = all.filter(
    (p) =>
      includes([p.name, p.code], q) &&
      (!cat || p.category === cat) &&
      (!status || p.status === status) &&
      (!role || assignShort(p.assignedRole) === role),
  );
  const hasRecords = (id: string) => verifs.some((v) => v.productId === id);

  const cols: Col<Product>[] = [
    {
      key: 'img',
      header: 'Image',
      render: (p) => <ProductImage src={p.image} alt={p.name} className="size-12 rounded-lg" />,
    },
    {
      key: 'name',
      header: 'Product',
      sort: (p) => p.name,
      render: (p) => (
        <div className="min-w-44">
          <a href={`#/admin/products/${p.id}`} className="font-semibold hover:text-brand hover:underline">
            {p.name}
          </a>
          <div className="mt-0.5 flex items-center gap-1.5">
            <Mono>{p.code}</Mono>
            {p.protect.enabled && <I n="lock-fill" className="text-xs text-warn" />}
          </div>
        </div>
      ),
    },
    {
      key: 'cat',
      header: 'Category',
      sort: (p) => p.category,
      render: (p) => p.category,
    },
    {
      key: 'role',
      header: 'Assigned Role',
      sort: (p) => p.assignedRole,
      render: (p) => <span className="whitespace-nowrap">{assignShort(p.assignedRole)}</span>,
    },
    {
      key: 'st',
      header: 'Status',
      sort: (p) => p.status,
      render: (p) => <Badge status={p.status} />,
    },
    {
      key: 'cr',
      header: 'Date Created',
      sort: (p) => p.created,
      render: (p) => <span className="whitespace-nowrap">{p.created}</span>,
    },
    {
      key: 'act',
      header: 'Actions',
      render: (p) => (
        <div className="flex gap-0.5">
          <IconButton icon="eye" label="View" onClick={() => navigate(`/admin/products/${p.id}`)} />
          <IconButton icon="pencil" label="Edit" onClick={() => navigate(`/admin/products/${p.id}/edit`)} />
          <IconButton icon="trash" tone="danger" label="Delete" onClick={() => setDel(p)} />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Products"
        sub={`${all.length} products in the catalogue`}
        crumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Products' }]}
        actions={
          <Button icon="plus-lg" onClick={() => navigate('/admin/products/new')}>
            Add Product
          </Button>
        }
      />
      <Toolbar search={q} onSearch={setQ} placeholder="Search by product name or code">
        <FilterSelect label="Category" value={cat} onChange={setCat} options={settings.categories} />
        <FilterSelect
          label="Status"
          value={status}
          onChange={setStatus}
          options={['Active', 'Inactive', 'Pending', 'Draft']}
        />
        <FilterSelect label="Role" value={role} onChange={setRole} options={['QA', 'Laboratory', 'QA + Lab']} />
      </Toolbar>
      <DataTable
        rows={rows}
        cols={cols}
        rowKey={(p) => p.id}
        defaultSort={{ key: 'cr', dir: -1 }}
        empty={
          all.length === 0 ? (
            <Empty
              icon="box-seam"
              title="No products have been added yet."
              action={
                <Button icon="plus-lg" onClick={() => navigate('/admin/products/new')}>
                  Add Product
                </Button>
              }
            />
          ) : (
            <Empty
              icon="search"
              title="No products found."
              desc="Try a different search term or clear the filters."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setQ('');
                    setCat('');
                    setStatus('');
                    setRole('');
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )
        }
      />
      <Confirm
        open={!!arch}
        onClose={() => setArch(null)}
        title="Archive this product?"
        confirmLabel="Archive"
        icon="archive"
        message={
          <>{arch?.name} will be hidden from QA and Laboratory. You can restore it from the Archive at any time.</>
        }
        onConfirm={() => {
          if (arch) {
            setProductArchived(arch.id, true);
            toast('success', `${arch.name} was archived.`);
          }
        }}
      />
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        danger
        title="Delete this product?"
        confirmLabel="Delete product"
        message={<>{del?.name} will be permanently removed. This cannot be undone.</>}
        onConfirm={() => {
          if (del) {
            deleteProduct(del.id);
            toast('success', `${del.name} was deleted.`);
          }
        }}
      />
    </>
  );
}
