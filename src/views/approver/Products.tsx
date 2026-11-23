import { useState } from 'react';
import { includes } from '@/utils/helpers';
import { navigate, useStore } from '@/lib/store';
import type { Product } from '@/lib/types';
import { Badge, Button, DataTable, Empty, FilterSelect, Mono, PageHeader, Tabs, Toolbar, type Col } from '@/components/ui';

type Tab = 'Awaiting approval' | 'Approved' | 'Rejected' | 'all';

// Every active product, for the Approver's sign-off. Text only: images and full details are on
// the review page.
export default function ApproverProducts() {
  const { products, review, settings } = useStore();
  const [tab, setTab] = useState<Tab>('Awaiting approval');
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState('');
  const ready = products.filter((p) => !p.archived && review(p).ready);
  const count = (t: Tab) => ready.filter((p) => t === 'all' || review(p).status === t).length;
  const rows = ready.filter(
    (p) =>
      (tab === 'all' || review(p).status === tab) &&
      includes([p.name, p.code, p.sheet?.itemCode ?? ''], q) &&
      (!brand || p.category === brand),
  );

  const cols: Col<Product>[] = [
    {
      key: 'n',
      header: 'Product',
      sort: (p) => p.name,
      render: (p) => (
        <div className="min-w-44">
          <div className="font-semibold">{p.name}</div>
          <div className="mt-0.5 text-xs text-muted">
            <Mono>{p.code}</Mono>
          </div>
        </div>
      ),
    },
    { key: 'b', header: 'Brand', sort: (p) => p.category, render: (p) => p.category },
    { key: 'ic', header: 'Item Code', render: (p) => p.sheet?.itemCode || <span className="text-muted">—</span> },
    { key: 'f', header: 'Formulation', render: (p) => p.sheet?.formulation || <span className="text-muted">—</span> },
    { key: 'u', header: 'Last Updated', sort: (p) => p.updated, render: (p) => p.updated },
    {
      key: 's',
      header: 'Approval',
      sort: (p) => review(p).status,
      render: (p) => {
        const r = review(p);
        return (
          <div className="space-y-0.5">
            <Badge status={r.status} />
            {r.decision && (
              <div className="text-xs text-muted">
                {r.decision.date} · {r.decision.approverName}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'a',
      header: 'Action',
      render: (p) => (
        <Button
          variant={review(p).status === 'Awaiting approval' ? 'primary' : 'outline'}
          icon="eye"
          className="min-h-9! px-3!"
          onClick={() => navigate(`/approver/products/${p.id}`)}
        >
          Review
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Product Approvals"
        sub="Every active product, waiting for your sign-off."
        crumbs={[{ label: 'Dashboard', to: '/approver' }, { label: 'Product Approvals' }]}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'Awaiting approval', label: 'Awaiting Approval', icon: 'hourglass-split', count: count('Awaiting approval') },
          { id: 'Approved', label: 'Approved', icon: 'check-circle', count: count('Approved') },
          { id: 'Rejected', label: 'Rejected', icon: 'x-circle', count: count('Rejected') },
          { id: 'all', label: 'All', count: count('all') },
        ]}
      />
      <Toolbar search={q} onSearch={setQ} placeholder="Search by name, code or item code">
        <FilterSelect label="Brand" value={brand} onChange={setBrand} options={settings.categories} />
      </Toolbar>
      <DataTable
        rows={rows}
        cols={cols}
        rowKey={(p) => p.id}
        empty={
          <Empty
            icon="patch-check"
            title={tab === 'Awaiting approval' ? 'Nothing to approve' : 'No products found.'}
            desc="New and active products appear here for your approval."
          />
        }
      />
    </>
  );
}
