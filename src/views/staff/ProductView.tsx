import { useEffect, useState } from 'react';
import { navigate } from '@/lib/store';
import { parseLines } from '@/lib/types';
import { HotspotViewer } from '@/components/hotspots';
import { Alert, Badge, Button, Card, CardHead, Empty, I, Mono, PageHeader } from '@/components/ui';
import { Info } from '../admin/ProductDetail';
import { formulation, useStaff } from '@/hooks/useStaff';

export default function ProductView({ id }: { id: string }) {
  const s = useStaff();
  const { role, products, L, unlockExpiry, state } = s;
  const p = products.find((x) => x.id === id);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  if (!p || p.archived) return <Card><Empty icon="box-seam" title={role === 'qa' ? 'No products found.' : 'No formulations found.'} action={<Button variant="outline" onClick={() => navigate(`/${role}/products`)}>Back</Button>} /></Card>;

  const d = role === 'qa' ? p.qa : p.lab;
  const left = unlockExpiry(p.id) - Date.now();
  const mm = Math.max(0, Math.floor(left / 60000));
  const ss = Math.max(0, Math.floor((left % 60000) / 1000));
  const list = (t: string) => parseLines(t);
  const List = ({ items }: { items: string[] }) => <ul className="space-y-1.5 text-sm">{items.map((x, i) => <li key={i} className="flex gap-2"><I n="dot" className="text-brand" />{x}</li>)}</ul>;

  return (
    <>
      <PageHeader title={role === 'qa' ? p.name : formulation(p)} sub={role === 'lab' ? p.name : p.code}
        crumbs={[{ label: 'Dashboard', to: `/${role}` }, { label: L.list, to: `/${role}/products` }, { label: role === 'qa' ? p.name : formulation(p) }]}
        actions={<Button icon="clipboard-check" onClick={() => navigate(`/${role}/check/${p.id}`)}>{L.check}</Button>} />
      {p.protect.enabled && left > 0 && <div className="mb-4"><Alert kind="info" title={`Unlocked · ${mm}:${String(ss).padStart(2, '0')} remaining`}>Access to this protected item ends automatically after one hour.</Alert></div>}
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <Card pad={false} className="overflow-hidden">
          <div className="p-3 pb-0"><HotspotViewer image={p.image} alt={p.name} hotspots={p.hotspots ?? []} productId={p.id} /></div>
          <div className="space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-2"><Badge status={state(p)} /><Mono>{p.code}</Mono></div>
            <dl className="grid gap-3"><Info label="Category">{p.category}</Info><Info label="Last updated">{p.updated}</Info></dl>
          </div>
        </Card>
        <div className="space-y-6">
          <Card><CardHead title="Overview" icon="info-circle" /><p className="text-sm leading-relaxed">{d.description}</p></Card>
          <div className="grid gap-6 md:grid-cols-2">
            <Card><CardHead title="Specifications" icon="rulers" /><List items={list(p.qa.specs && role === 'qa' ? p.qa.specs : p.lab.specs)} /></Card>
            {role === 'qa'
              ? <Card><CardHead title="Quality Parameters" icon="check2-square" /><List items={list(p.qa.parameters)} /></Card>
              : <Card><CardHead title="Testing Parameters" icon="eyedropper" /><List items={list(p.lab.testing).map((l) => l.replace(/\s*\|\s*/g, ' · '))} /></Card>}
          </div>
          {role === 'qa'
            ? <Card><CardHead title="Inspection Requirements" icon="search" /><p className="text-sm">{p.qa.inspection || '—'}</p></Card>
            : <Card><CardHead title="Formulation" icon="beaker" /><p className="whitespace-pre-line text-sm">{p.lab.formulation || '—'}</p>{p.lab.details && <p className="mt-3 border-t border-line pt-3 text-sm text-muted">{p.lab.details}</p>}</Card>}
          {d.remarks && <Card><CardHead title="Remarks" icon="chat-left-text" /><p className="text-sm text-muted">{d.remarks}</p></Card>}
        </div>
      </div>
    </>
  );
}
