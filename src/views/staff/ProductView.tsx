import { useNow } from '@/hooks/useNow';
import { navigate } from '@/lib/store';
import { parseLines } from '@/lib/types';
import { FormulationPanel, PlainProductImage, ProductGallery, SheetCard } from '@/components/ProductSheet';
import { Alert, Badge, Button, Card, CardHead, Empty, I, Mono, PageHeader } from '@/components/ui';
import { Info } from '../admin/ProductDetail';
import { formulation, useStaff } from '@/hooks/useStaff';

function List({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {items.map((x, i) => (
        <li key={i} className="flex gap-2">
          <I n="dot" className="text-brand" />
          {x}
        </li>
      ))}
    </ul>
  );
}

export default function ProductView({ id }: { id: string }) {
  const s = useStaff();
  const { role, products, L, unlockExpiry, state } = s;
  const p = products.find((x) => x.id === id);
  const now = useNow();
  if (!p || p.archived)
    return (
      <Card>
        <Empty
          icon="box-seam"
          title={role === 'qa' ? 'No products found.' : 'No formulations found.'}
          action={
            <Button variant="outline" onClick={() => navigate(`/${role}/products`)}>
              Back
            </Button>
          }
        />
      </Card>
    );
  if (!s.mine.some((item) => item.id === p.id))
    return <Empty icon="shield-lock" title="This item is not assigned to your role." />;
  if (!s.canAccess(p))
    return (
      <Card>
        <Empty
          icon="lock-fill"
          title={unlockExpiry(p.id) ? 'Access Expired' : 'Product Locked'}
          desc="Approval and a valid one-time code are required to view this product."
          action={
            <Button onClick={() => navigate(`/${role}/access/${p.id}`)}>
              {unlockExpiry(p.id) ? 'Request Access Again' : 'Request Access'}
            </Button>
          }
        />
      </Card>
    );

  const left = unlockExpiry(p.id) - now;
  const mm = Math.max(0, Math.floor(left / 60000));
  const ss = Math.max(0, Math.floor((left % 60000) / 1000));
  const list = (t: string) => parseLines(t);
  // Laboratory: the Standard / Special formulation stays hidden until an approved code is entered.
  const unlocked = left > 0;
  const requestAccess = () => navigate(`/${role}/access/${p.id}?next=check`);
  return (
    <>
      <PageHeader
        title={role === 'qa' ? p.name : formulation(p)}
        sub={role === 'lab' ? p.name : p.code}
        crumbs={[
          { label: 'Dashboard', to: `/${role}` },
          { label: L.list, to: `/${role}/products` },
          { label: role === 'qa' ? p.name : formulation(p) },
        ]}
        actions={
          role === 'lab' &&
          !unlocked && (
            <Button icon="clipboard-check" onClick={requestAccess}>
              {L.check}
            </Button>
          )
        }
      />
      {(p.protect.enabled || role === 'lab') && unlocked && (
        <div className="mb-4">
          <Alert kind="info" title={`Unlocked · ${mm}:${String(ss).padStart(2, '0')} remaining`}>
            {role === 'lab'
              ? 'The formulation details close automatically after one hour.'
              : 'Access to this protected item ends automatically after one hour.'}
          </Alert>
        </div>
      )}
      <div className="space-y-6">
        {role === 'qa' ? (
          // QA: the interactive product / box images lead the page, centred; details below.
          <Card pad={false} className="overflow-hidden">
            <div className="mx-auto w-full max-w-7xl p-4 pb-0 sm:p-6 sm:pb-0">
              <ProductGallery p={p} callouts />
            </div>
            <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-center gap-x-10 gap-y-3 p-5 text-center">
              <div className="flex items-center gap-2">
                <Badge status={state(p)} />
                <Mono>{p.code}</Mono>
              </div>
              <dl className="flex flex-wrap justify-center gap-x-10 gap-y-3">
                <Info label="Brand">{p.category}</Info>
                <Info label="Last updated">{p.updated}</Info>
              </dl>
            </div>
          </Card>
        ) : (
          // Laboratory: the plain product image on the left; name, brand and formulation picker on the right.
          <Card className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
            <PlainProductImage p={p} />
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold leading-tight">{p.name}</h2>
                <p className="mt-1 text-muted">{p.category}</p>
                <div className="mt-3">
                  <Mono>{p.code}</Mono>
                </div>
                <dl className="mt-4">
                  <Info label="Last updated">{p.updated}</Info>
                </dl>
              </div>
              {unlocked ? (
                <FormulationPanel p={p} />
              ) : (
                <div className="rounded-xl border border-dashed border-line p-6 text-center">
                  <span className="mx-auto grid size-12 place-items-center rounded-full bg-warn-tint text-xl text-warn">
                    <I n="lock-fill" />
                  </span>
                  <h3 className="mt-3 font-semibold">Formulation locked</h3>
                  <p className="mt-1 text-sm text-muted">
                    Request access to see whether this product is Standard or Special, with its description and MSDS.
                  </p>
                  <Button icon="shield-lock" className="mt-4" onClick={requestAccess}>
                    Request Access
                  </Button>
                </div>
              )}
            </div>
          </Card>
        )}
        {/* Laboratory sees only the card above; QA gets the checking details. */}
        {role === 'qa' && (
          <div className="space-y-6">
            <Card>
              <CardHead title="Overview" icon="info-circle" />
              <p className="text-sm leading-relaxed">{p.qa.description}</p>
            </Card>
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHead title="Specifications" icon="rulers" />
                <List items={list(p.qa.specs || p.lab.specs)} />
              </Card>
              <Card>
                <CardHead title="Quality Parameters" icon="check2-square" />
                <List items={list(p.qa.parameters)} />
              </Card>
            </div>
            <Card>
              <CardHead title="Inspection Requirements" icon="search" />
              <p className="text-sm">{p.qa.inspection || '—'}</p>
            </Card>
            {p.qa.remarks && (
              <Card>
                <CardHead title="Remarks" icon="chat-left-text" />
                <p className="text-sm text-muted">{p.qa.remarks}</p>
              </Card>
            )}
            <SheetCard p={p} omit={['formulation']} />
          </div>
        )}
      </div>
    </>
  );
}
