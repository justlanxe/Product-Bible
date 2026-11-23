import { useState } from 'react';
import { HotspotViewer } from '@/components/hotspots';
import { useImageRatio } from '@/hooks/useImageRatio';
import { Card, CardHead, I, ProductImage, cx } from '@/components/ui';
import {
  FORMULA_KINDS,
  SHEET_FIELDS,
  blankFormulas,
  type FormulaKind,
  type Product,
  type ProductSheet,
} from '@/lib/types';

const SIGNATORIES = new Set(['notedBy', 'preparedBy', 'approvedBy']);

// The product and box images as a gallery: thumbnails down the side, one large view with its
// own hotspots. With no box image it is just the product image.
export function ProductGallery({
  p,
  watermark = true,
  pinned = false,
  clickOnly = false,
}: {
  p: Product;
  watermark?: boolean;
  // Keep the Product / Box thumbnails at the left edge, whatever the image's size.
  pinned?: boolean;
  // Part details open only when a marker is clicked, never on hover.
  clickOnly?: boolean;
}) {
  const [view, setView] = useState<'product' | 'box'>('product');
  const views = [
    { id: 'product' as const, label: 'Product', image: p.image, hotspots: p.hotspots ?? [] },
    ...(p.boxImage ? [{ id: 'box' as const, label: 'Box', image: p.boxImage, hotspots: p.boxHotspots ?? [] }] : []),
  ];
  const cur = views.find((v) => v.id === view) ?? views[0];
  const ratio = useImageRatio(cur.image);
  const viewer = (
    // Sized so the whole image fits on screen next to the thumbnails, without scrolling.
    <div className="min-w-0" style={{ width: `min(100%, calc(62vh * ${ratio}))` }}>
      <HotspotViewer
        key={cur.id}
        image={cur.image}
        alt={cur.id === 'box' ? `${p.name} box` : p.name}
        hotspots={cur.hotspots}
        productId={p.id}
        watermark={watermark}
        clickOnly={clickOnly}
      />
    </div>
  );
  return (
    <div
      className={cx(
        'flex flex-col-reverse items-center gap-3 sm:flex-row sm:items-start',
        pinned ? 'sm:justify-start' : 'sm:justify-center',
      )}
    >
      {views.length > 1 && (
        <div role="tablist" aria-label="Product images" className="flex shrink-0 gap-2 sm:flex-col">
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={cur.id === v.id}
              onClick={() => setView(v.id)}
              className={cx(
                'w-20 overflow-hidden rounded-lg border-2 bg-white text-center transition',
                cur.id === v.id ? 'border-brand-2' : 'border-line opacity-70 hover:opacity-100',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- uploaded data-URL image */}
              <img src={v.image} alt="" className="h-16 w-full object-contain" />
              <span className="block bg-soft py-0.5 text-[11px] font-semibold text-fg">{v.label}</span>
            </button>
          ))}
        </div>
      )}
      {pinned ? <div className="flex w-full min-w-0 flex-1 justify-center">{viewer}</div> : viewer}
    </div>
  );
}

// Just the product image, uncropped and sized to fit the screen: no hotspots, no box view.
export function PlainProductImage({ p }: { p: Product }) {
  const ratio = useImageRatio(p.image);
  return (
    <div className="mx-auto" style={{ width: `min(100%, calc(62vh * ${ratio}))`, aspectRatio: ratio }}>
      <ProductImage src={p.image} alt={p.name} watermark className="size-full rounded-xl" />
    </div>
  );
}

// The sheet's reference details (item code, PDN, approval numbers) and its signatories.
export function SheetCard({ p, omit = [] }: { p: Product; omit?: (keyof ProductSheet)[] }) {
  const s = p.sheet;
  const filled = SHEET_FIELDS.filter(([k]) => !omit.includes(k) && s?.[k]?.trim());
  if (!s || !filled.length) return null;
  const details = filled.filter(([k]) => !SIGNATORIES.has(k));
  const people = filled.filter(([k]) => SIGNATORIES.has(k));
  return (
    <Card>
      <CardHead title="Product Sheet Details" icon="file-earmark-text" />
      {details.length > 0 && (
        <dl className="grid overflow-hidden rounded-lg border border-line sm:grid-cols-2 lg:grid-cols-3">
          {details.map(([k, label]) => (
            <div key={k} className="border-b border-line p-3 sm:border-r">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
              <dd className="mt-1 whitespace-pre-line font-mono text-sm">{s[k]}</dd>
            </div>
          ))}
        </dl>
      )}
      {people.length > 0 && (
        <dl className="mt-4 flex flex-wrap justify-between gap-x-8 gap-y-3 text-sm">
          {people.map(([k, label]) => (
            <div key={k} className="flex gap-1.5">
              <dt className="font-semibold text-muted">{label}:</dt>
              <dd className="font-medium">{s[k]}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

// The product's one formulation: Standard, or Special with its description and MSDS. The other
// type is not shown at all.
export function FormulationPanel({ p }: { p: Product }) {
  const f = p.formulas ?? blankFormulas();
  const named = p.sheet?.formulation?.trim().toLowerCase();
  // The type the admin chose; older products without a choice fall back to whichever has details.
  const cur: FormulaKind | undefined =
    FORMULA_KINDS.find(([, label]) => label.toLowerCase() === named)?.[0] ??
    FORMULA_KINDS.find(([k]) => f[k].description.trim() || f[k].msds.trim())?.[0];
  const label = FORMULA_KINDS.find(([k]) => k === cur)?.[1];
  return (
    <div>
      <h3 className="mb-3 font-semibold">Formulation</h3>
      {label && (
        <span
          className={cx(
            'inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold',
            cur === 'special' ? 'border-amber-400/60 bg-warn-tint text-warn' : 'border-brand-2 bg-tint text-okt',
          )}
        >
          <I n={cur === 'special' ? 'stars' : 'check-circle-fill'} />
          {label}
        </span>
      )}
      {cur === 'standard' ? (
        // Standard has no extra details; only a Special formulation is described.
        <p className="mt-4 text-sm text-muted">This product uses the standard formulation.</p>
      ) : cur ? (
        <dl className="mt-5 space-y-4">
          {(
            [
              ['description', 'Description'],
              ['msds', 'MSDS'],
            ] as const
          ).map(([k, label]) => (
            <div key={k}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
              <dd className="mt-1 whitespace-pre-line text-sm leading-relaxed">
                {f[cur][k].trim() || <span className="text-muted">Not provided</span>}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-4 text-sm text-muted">No formulation details have been added yet.</p>
      )}
    </div>
  );
}
