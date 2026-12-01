import { useState } from 'react';
import { includes } from '@/utils/helpers';
import { navigate } from '@/lib/store';
import type { Product, Verification } from '@/lib/types';
import {
  Badge,
  Button,
  DataTable,
  Empty,
  FilterSelect,
  I,
  IconButton,
  Input,
  Modal,
  Mono,
  PageHeader,
  Toolbar,
  type Col,
} from '@/components/ui';
import { Info } from '../admin/ProductDetail';
import { formulation, useStaff } from '@/hooks/useStaff';

function ProductTable({
  rows,
  title,
  sub,
  crumb,
  mode,
}: {
  rows: Product[];
  title: string;
  sub: string;
  crumb: string;
  mode: 'list' | 'check' | 'protected';
}) {
  const t = useStaff();
  const { role, L, open, protection, state, unlockExpiry, settings } = t;
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [prot, setProt] = useState('');
  const [res, setRes] = useState('');
  // Nothing is listed until searched for by the exact code and/or a brand (see useStaff.search).
  const searched = !!q.trim() || !!cat;
  const found = new Set(t.search(q, cat).map((p) => p.id));
  const f = rows.filter(
    (p) => found.has(p.id) && (!prot || protection(p) === prot) && (!res || state(p) === res),
  );
  // Product access requests only; hotspot-detail requests are tracked separately.
  const reqStatus = (p: Product): string => t.myRequest(p.id)?.status ?? 'None';
  const reqDate = (p: Product) => t.myRequest(p.id)?.date ?? '—';
  const mins = (p: Product) => Math.max(0, Math.ceil((unlockExpiry(p.id) - Date.now()) / 60000));

  const name: Col<Product> = {
    key: 'n',
    header: role === 'qa' ? 'Product' : 'Formulation',
    sort: (p) => p.name,
    render: (p) => (
      <div className="min-w-44">
        <div className="flex items-center gap-1.5 font-semibold">
          <I
            n={protection(p) === 'Locked' ? 'lock-fill' : 'unlock-fill'}
            className={protection(p) === 'Locked' ? 'text-warn' : 'text-brand'}
          />
          {role === 'qa' ? p.name : formulation(p)}
        </div>
        {/* QA sees the item code in its own column, so only Laboratory needs a second line here. */}
        {role !== 'qa' && <div className="mt-0.5 text-xs text-muted">{p.name}</div>}
      </div>
    ),
  };
  // Lists are text only: images and full details show once access is approved and the code entered.
  const item: Col<Product> = {
    key: 'i',
    header: 'Item Code',
    render: (p) => <Mono>{p.code}</Mono>,
  };
  const cat_: Col<Product> = { key: 'c', header: 'Brand', sort: (p) => p.category, render: (p) => p.category };
  const stat: Col<Product> = {
    key: 's',
    header: 'Status',
    render: (p) => <Badge status={mode === 'check' ? state(p) : p.status} />,
  };
  const prc: Col<Product> = {
    key: 'pr',
    header: 'Protection Status',
    render: (p) => (
      <Badge
        status={protection(p)}
        label={protection(p) === 'Unlocked' ? `Unlocked · ${mins(p)} min left` : undefined}
      />
    ),
  };

  const cols: Col<Product>[] =
    mode === 'protected'
      ? [
          name,
          item,
          prc,
          {
            key: 'rq',
            header: 'Request Status',
            render: (p) =>
              reqStatus(p) === 'None' ? (
                <span className="text-muted">No request</span>
              ) : (
                <Badge status={reqStatus(p)} />
              ),
          },
          { key: 'd', header: 'Date', render: (p) => reqDate(p) },
          {
            key: 'a',
            header: 'Action',
            render: (p) => (
              <Button
                variant={protection(p) === 'Locked' ? 'primary' : 'outline'}
                icon={protection(p) === 'Locked' ? 'key' : 'box-arrow-in-right'}
                className="min-h-9! px-3!
                "
                onClick={() => open(p, 'view')}
              >
                {protection(p) === 'Locked' ? 'Access Product' : 'Open Product'}
              </Button>
            ),
          },
        ]
      : [
          name,
          item,
          cat_,
          stat,
          ...(mode === 'list' ? [prc] : []),
          { key: 'as', header: 'Assigned', render: (p: Product) => p.created },
          {
            key: 'a',
            header: 'Action',
            render: (p: Product) => (
              <div className="flex items-center gap-1">
                {role === 'qa' ? (
                  // QA no longer runs a check from the list: one button opens the product.
                  <Button variant="secondary" icon="eye" className="min-h-9! px-3!" onClick={() => open(p, 'view')}>
                    View Product
                  </Button>
                ) : (
                  // Laboratory: view the formulation, or record test results (each after an approved code).
                  <>
                    <Button variant="outline" icon="eye" className="min-h-9! px-3!" onClick={() => open(p, 'view')}>
                      View
                    </Button>
                    <Button
                      variant="secondary"
                      icon="clipboard-check"
                      className="min-h-9! px-3!"
                      onClick={() => open(p, 'check')}
                    >
                      {L.check}
                    </Button>
                  </>
                )}
              </div>
            ),
          },
        ];

  const emptyMsg = !searched ? (
    <Empty
      icon="search"
      title="Search to see products"
      desc="Enter the full item code (for example FP1224-N) or choose a brand."
    />
  ) : rows.length === 0 ? (
      <Empty
        icon={mode === 'protected' ? 'shield-lock' : role === 'qa' ? 'box-seam' : 'flask'}
        title={
          mode === 'protected'
            ? 'No protected products are assigned to you.'
            : role === 'qa'
              ? 'No products are currently assigned to you.'
              : 'No formulations are currently assigned to you.'
        }
      />
    ) : (
      <Empty
        icon="search"
        title={role === 'qa' ? 'No products found.' : 'No formulations found.'}
        desc="Try a different search or clear the filters."
        action={
          <Button
            variant="outline"
            onClick={() => {
              setQ('');
              setCat('');
              setProt('');
              setRes('');
            }}
          >
            Clear filters
          </Button>
        }
      />
    );

  return (
    <>
      <PageHeader title={title} sub={sub} crumbs={[{ label: 'Dashboard', to: `/${role}` }, { label: crumb }]} />
      <Toolbar search={q} onSearch={setQ} placeholder="Enter the exact item code">
        <FilterSelect label="Brand" value={cat} onChange={setCat} options={settings.categories} />
        {mode !== 'protected' && (
          <FilterSelect
            label="Protection"
            value={prot}
            onChange={setProt}
            options={['Locked', 'Unlocked', 'Unprotected']}
          />
        )}
        {mode === 'check' && (
          <FilterSelect
            label="Progress"
            value={res}
            onChange={setRes}
            options={['Pending', 'In Progress', 'Verified']}
          />
        )}
      </Toolbar>
      <DataTable rows={f} cols={cols} rowKey={(p) => p.id} empty={emptyMsg} />
    </>
  );
}

export function StaffProducts() {
  const { mine, L, role } = useStaff();
  return (
    <ProductTable
      rows={mine}
      mode="list"
      title={L.list}
      crumb={L.list}
      sub={role === 'qa' ? 'Gas products assigned to Quality Assurance.' : 'Formulations assigned to the Laboratory.'}
    />
  );
}
export function CheckIndex() {
  const { mine, L, role } = useStaff();
  return (
    <ProductTable
      rows={mine}
      mode="check"
      title={L.check}
      crumb={L.check}
      sub={
        role === 'qa' ? 'Choose a product to inspect and verify.' : 'Choose a formulation to test and record results.'
      }
    />
  );
}
export function ProtectedList() {
  const { mine } = useStaff();
  return (
    <ProductTable
      rows={mine.filter((p) => p.protect.enabled)}
      mode="protected"
      title="Protected Products"
      crumb="Protected Products"
      sub="These items require authorization before you can see their details."
    />
  );
}

export function History() {
  const t = useStaff();
  const { role, L, myVerifs, products } = t;
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [result, setResult] = useState('');
  const [prod, setProd] = useState('');
  const [date, setDate] = useState('');
  const [view, setView] = useState<Verification | null>(null);
  const P = (id: string) => products.find((p) => p.id === id)!;
  const rows = myVerifs.filter(
    (v) =>
      includes([P(v.productId)?.name, P(v.productId)?.code, v.remarks], q) &&
      (!status || v.status === status) &&
      (!result || v.result === result) &&
      (!prod || v.productId === prod) &&
      (!date || v.date === date),
  );
  const cols: Col<Verification>[] = [
    {
      key: 'p',
      header: role === 'qa' ? 'Product' : 'Formulation',
      render: (v) => <b>{role === 'qa' ? P(v.productId)?.name : formulation(P(v.productId))}</b>,
    },
    {
      key: 'c',
      header: role === 'qa' ? 'Item Code' : 'Product',
      render: (v) => (role === 'qa' ? <Mono>{P(v.productId)?.code}</Mono> : P(v.productId)?.name),
    },
    {
      key: 'd',
      header: L.date,
      sort: (v) => v.date,
      render: (v) => <span className="whitespace-nowrap">{v.date}</span>,
    },
    { key: 'r', header: 'Result', render: (v) => <Badge status={v.result} /> },
    {
      key: 'm',
      header: 'Remarks',
      render: (v) => <span className="line-clamp-2 min-w-48 text-muted">{v.remarks || '—'}</span>,
    },
    { key: 's', header: 'Status', render: (v) => <Badge status={v.status} /> },
    {
      key: 'a',
      header: 'Action',
      render: (v) => (
        <Button variant="outline" icon="eye" className="min-h-9! px-3!" onClick={() => setView(v)}>
          View Details
        </Button>
      ),
    },
  ];
  return (
    <>
      <PageHeader
        title="Verification History"
        sub={
          role === 'qa'
            ? 'Every verification you have saved or submitted.'
            : 'Every laboratory result you have saved or submitted.'
        }
        crumbs={[{ label: 'Dashboard', to: `/${role}` }, { label: 'Verification History' }]}
      />
      <Toolbar search={q} onSearch={setQ} placeholder="Search product, code or remarks">
        <select
          value={prod}
          onChange={(e) => setProd(e.target.value)}
          aria-label="Filter by product"
          className="min-w-36 rounded-lg border border-line bg-card px-3 py-2.5 text-sm focus:border-brand-2 focus:outline-none focus:ring-2 focus:ring-brand-2/30"
        >
          <option value="">Product: All</option>
          {[...new Set(myVerifs.map((v) => v.productId))].map((id) => (
            <option key={id} value={id}>
              {P(id)?.name}
            </option>
          ))}
        </select>
        <FilterSelect
          label="Result"
          value={result}
          onChange={setResult}
          options={['Passed', 'Failed', 'Needs Revision']}
        />
        <FilterSelect label="Status" value={status} onChange={setStatus} options={['Submitted', 'Draft']} />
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
        rowKey={(v) => v.id}
        defaultSort={{ key: 'd', dir: -1 }}
        empty={
          <Empty
            icon="clock-history"
            title={myVerifs.length ? 'No records match your filters.' : 'No verification history yet.'}
            desc={myVerifs.length ? undefined : 'Submitted work will be listed here.'}
            action={
              !myVerifs.length && (
                <Button icon="clipboard-check" onClick={() => navigate(`/${role}/check`)}>
                  {L.check}
                </Button>
              )
            }
          />
        }
      />
      <Modal
        open={!!view}
        onClose={() => setView(null)}
        size="lg"
        title="Verification details"
        icon="clipboard-data"
        footer={
          <Button variant="outline" onClick={() => setView(null)}>
            Close
          </Button>
        }
      >
        {view && (
          <div className="space-y-5">
            <dl className="grid gap-4 sm:grid-cols-3">
              <Info label="Product">{P(view.productId)?.name}</Info>
              <Info label={L.date}>{view.date}</Info>
              <Info label="Result">
                <Badge status={view.result} />
              </Info>
              <div className="sm:col-span-3">
                <Info label="Remarks">{view.remarks}</Info>
              </div>
            </dl>
            {view.entries.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full min-w-120 text-left text-sm">
                  <thead className="bg-soft text-xs uppercase text-muted">
                    <tr>
                      <th className="px-3 py-2">Parameter</th>
                      <th className="px-3 py-2">{role === 'qa' ? 'Test input' : 'Actual'}</th>
                      <th className="px-3 py-2">{role === 'qa' ? 'Result' : 'Range'}</th>
                      <th className="px-3 py-2">Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {view.entries.map((e, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{e.parameter}</td>
                        <td className="px-3 py-2">{e.actual || '—'}</td>
                        <td className="px-3 py-2">{(role === 'qa' ? e.result : e.range) || '—'}</td>
                        <td className="px-3 py-2">{e.unit || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {view.status === 'Draft' && (
              <Button icon="pencil" onClick={() => navigate(`/${role}/check/${view.productId}`)}>
                Continue draft
              </Button>
            )}
          </div>
        )}
      </Modal>
      <span hidden>
        <IconButton icon="x" label="x" />
      </span>
    </>
  );
}
