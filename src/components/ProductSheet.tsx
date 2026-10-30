import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HotspotViewer, canSee } from '@/components/hotspots';
import { useStore } from '@/lib/store';
import { useImageRatio } from '@/hooks/useImageRatio';
import { useNow } from '@/hooks/useNow';
import { Card, CardHead, ProductImage, cx } from '@/components/ui';
import {
  FORMULA_KINDS,
  SHEET_FIELDS,
  blankFormulas,
  type FormulaKind,
  type Hotspot,
  type Product,
  type ProductSheet,
} from '@/lib/types';

const SIGNATORIES = new Set(['notedBy', 'preparedBy', 'approvedBy']);

// The product and box images as a gallery: thumbnails down the side, one large view with its
// own hotspots. With no box image it is just the product image.
export function ProductGallery({
  p,
  watermark = true,
  callouts = false,
}: {
  p: Product;
  watermark?: boolean;
  // Show each part's photo, item code and packaging type beside the image, like the product sheet.
  callouts?: boolean;
}) {
  const [view, setView] = useState<'product' | 'box'>('product');
  // The part whose marker is open; with callouts its card lifts out instead of a tooltip.
  const [active, setActive] = useState<string | null>(null);
  const views = [
    { id: 'product' as const, label: 'Product', image: p.image, hotspots: p.hotspots ?? [] },
    ...(p.boxImage ? [{ id: 'box' as const, label: 'Box', image: p.boxImage, hotspots: p.boxHotspots ?? [] }] : []),
  ];
  const cur = views.find((v) => v.id === view) ?? views[0];
  const ratio = useImageRatio(cur.image);
  const viewer = (
    <HotspotViewer
      key={cur.id}
      image={cur.image}
      alt={cur.id === 'box' ? `${p.name} box` : p.name}
      hotspots={cur.hotspots}
      productId={p.id}
      watermark={watermark}
      onOpenChange={callouts ? setActive : undefined}
      noPopup={callouts ? hasCard : undefined}
    />
  );
  return (
    // With callouts the thumbnails stay pinned to the left edge whatever the image's size;
    // without, they sit right next to the centred image.
    <div
      className={cx(
        'flex flex-col-reverse items-center gap-3 sm:flex-row sm:items-start',
        callouts ? 'sm:justify-start' : 'sm:justify-center',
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
              onClick={() => {
                setView(v.id);
                setActive(null);
              }}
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
      {callouts ? (
        <div className="flex w-full min-w-0 flex-1 justify-center">
          <SheetCallouts key={cur.id} hotspots={cur.hotspots} productId={p.id} ratio={ratio} active={active}>
            {viewer}
          </SheetCallouts>
        </div>
      ) : (
        // Sized so the whole image fits on screen next to the thumbnails, without scrolling.
        <div className="min-w-0" style={{ width: `min(100%, calc(62vh * ${ratio}))` }}>
          {viewer}
        </div>
      )}
    </div>
  );
}

// Parts with sheet details get a card beside the image.
const hasCard = (h: Hotspot) => !!(h.photo || h.itemCode || h.packagingType);

type Line = { id: string; x1: number; y1: number; x2: number; y2: number };

// The product sheet's layout: each part's photo, item code and packaging type in a card beside
// the image, joined by a line to its box on the image. Cards sit on the side nearer their part.
function SheetCallouts({
  hotspots,
  productId,
  ratio,
  active,
  children,
}: {
  hotspots: Hotspot[];
  productId: string;
  ratio: number;
  active: string | null;
  children: ReactNode;
}) {
  const { user, unlockExpiry } = useStore();
  const role = user!.role;
  const now = useNow();
  // A locked protected part gets no card: its marker keeps the tooltip with the OTP request.
  const unlocked = role === 'admin' || unlockExpiry(productId, 'hotspot') > now;
  const parts = hotspots.filter((h) => canSee(h, role) && hasCard(h) && (!h.protected || unlocked));
  const onLeft = (h: Hotspot) => h.x + (h.width ?? 0) / 2 < 50;
  const byY = (a: Hotspot, b: Hotspot) => a.y - b.y;
  const left = parts.filter(onLeft).sort(byY);
  const right = parts.filter((h) => !onLeft(h)).sort(byY);
  const wrap = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);

  // Measure where each card and its box are, whenever the layout changes size.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => {
      const o = el.getBoundingClientRect();
      const next: Line[] = [];
      el.querySelectorAll<HTMLElement>('[data-callout]').forEach((card) => {
        const id = CSS.escape(card.dataset.callout!);
        const box = el.querySelector(`[data-hs-box="${id}"]`) ?? el.querySelector(`[data-hs-anchor="${id}"]`);
        if (!box) return;
        const c = card.getBoundingClientRect();
        const b = box.getBoundingClientRect();
        const isLeft = card.dataset.side === 'left';
        next.push({
          id: card.dataset.callout!,
          x1: (isLeft ? c.right : c.left) - o.left,
          y1: c.top + c.height / 2 - o.top,
          x2: (isLeft ? b.left : b.right) - o.left,
          y2: b.top + b.height / 2 - o.top,
        });
      });
      setLines(next);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.querySelectorAll('[data-callout], [data-hs-anchor]').forEach((x) => ro.observe(x.parentElement ?? x));
    return () => ro.disconnect();
  }, [parts.length]);

  const card = (h: Hotspot, side: 'left' | 'right') => {
    return (
      <div
        key={h.id}
        data-callout={h.id}
        data-side={side}
        className={cx(
          'rounded-xl border bg-card p-3 text-sm transition duration-200 ease-out',
          active === h.id
            ? 'relative z-10 scale-105 border-brand-2 shadow-xl ring-2 ring-brand-2'
            : active
              ? 'border-line opacity-50 shadow-sm'
              : 'border-line shadow-sm',
          active === h.id && (side === 'left' ? '-translate-x-2' : 'translate-x-2'),
        )}
      >
        <div className="flex gap-3">
          {h.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded data-URL image
            <img src={h.photo} alt="" className="size-20 shrink-0 rounded-lg bg-white object-contain" />
          )}
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-semibold">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-2 text-[11px] text-white">
                {hotspots.indexOf(h) + 1}
              </span>
              {h.name}
            </p>
            <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs">
                {h.itemCode && (
                  <>
                    <dt className="font-semibold text-muted">Item Code</dt>
                    <dd className="font-mono wrap-break-word">{h.itemCode}</dd>
                  </>
                )}
                {h.packagingType && (
                  <>
                    <dt className="font-semibold text-muted">Packaging Type</dt>
                    <dd className="wrap-break-word">{h.packagingType}</dd>
                  </>
                )}
              </dl>
          </div>
        </div>
      </div>
    );
  };
  // No cards to show (e.g. every part is protected and locked): just the image, full size.
  if (!parts.length)
    return (
      <div className="min-w-0" style={{ width: `min(100%, calc(62vh * ${ratio}))` }}>
        {children}
      </div>
    );
  const column = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:content-around lg:self-stretch';
  return (
    <div
      ref={wrap}
      // The card columns keep at least 14rem; a wide image (the box) shrinks to make room.
      style={{ '--img-w': `calc(62vh * ${ratio})` } as CSSProperties}
      className="relative grid w-full min-w-0 items-center gap-x-12 gap-y-4 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,var(--img-w))_minmax(14rem,1fr)]"
    >
      <div className={cx(column, 'order-2 lg:order-0')}>{left.map((h) => card(h, 'left'))}</div>
      <div className="order-1 mx-auto w-[min(100%,var(--img-w))] lg:order-0 lg:w-full">{children}</div>
      <div className={cx(column, 'order-3 lg:order-0')}>{right.map((h) => card(h, 'right'))}</div>
      <svg className="pointer-events-none absolute inset-0 hidden size-full overflow-visible text-muted lg:block" aria-hidden="true">
        {lines.map((l) => (
          <g key={l.id}>
            <line
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke="currentColor"
              strokeWidth={active === l.id ? 3 : 2}
              className={cx('transition-colors', active === l.id ? 'text-brand-2' : active && 'opacity-40')}
            />
            <circle
              cx={l.x2}
              cy={l.y2}
              r={active === l.id ? 5 : 3.5}
              fill="currentColor"
              className={active === l.id ? 'text-brand-2' : undefined}
            />
          </g>
        ))}
      </svg>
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

// Standard / Special picker, styled like a size selector: a formulation without details is
// struck through. The chosen one's description and MSDS show underneath.
export function FormulationPanel({ p }: { p: Product }) {
  const f = p.formulas ?? blankFormulas();
  const named = p.sheet?.formulation?.trim().toLowerCase();
  // The type the admin chose (Standard or Special) is the only one available; older products
  // without a choice fall back to whichever has details.
  const chosen = FORMULA_KINDS.find(([, label]) => label.toLowerCase() === named)?.[0];
  const has = (k: FormulaKind) => (chosen ? k === chosen : !!(f[k].description.trim() || f[k].msds.trim()));
  const first = FORMULA_KINDS.find(([k]) => has(k))?.[0];
  const [pick, setPick] = useState<FormulaKind | null>(null);
  const cur = pick && has(pick) ? pick : first;
  return (
    <div>
      <h3 className="mb-3 font-semibold">Select Formulation</h3>
      <div role="radiogroup" aria-label="Formulation" className="grid grid-cols-2 gap-2">
        {FORMULA_KINDS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={cur === k}
            disabled={!has(k)}
            onClick={() => setPick(k)}
            title={has(k) ? undefined : `No ${label.toLowerCase()} formulation for this product`}
            className={cx(
              'rounded-lg border px-4 py-3 text-sm font-medium transition',
              !has(k)
                ? 'cursor-not-allowed border-line bg-soft text-muted line-through'
                : cur === k
                  ? 'border-brand-2 ring-1 ring-brand-2'
                  : 'border-line hover:border-fg',
            )}
          >
            {label}
          </button>
        ))}
      </div>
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
