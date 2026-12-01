import { useEffect, useState, type ReactNode } from 'react';
import { useProductMedia } from '@/lib/store';
import { HotspotViewer } from '@/components/hotspots';
import { useImageRatio } from '@/hooks/useImageRatio';
import { Card, CardHead, I, ImageLoading, ProductImage, cx } from '@/components/ui';
import {
  FORMULA_KINDS,
  SHEET_FIELDS,
  blankFormulas,
  type FormulaKind,
  type Product,
  type ProductSheet,
} from '@/lib/types';

const SIGNATORIES = new Set(['notedBy', 'preparedBy', 'approvedBy']);

// The tallest the product picture may be on the page: the screen height less the app header,
// page title and caption, so the whole picture (top included) is on screen at once.
const PAGE_H = 'calc(100dvh - 13rem)';
// In the full-screen view: the screen height less its title bar and padding.
const FULL_H = 'calc(100dvh - 5.5rem)';

// The corner button that opens the full-screen view.
function FullscreenButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="View full screen"
      title="View full screen"
      className="absolute top-2 left-2 z-20 grid size-9 place-items-center rounded-lg bg-slate-950/60 text-white shadow-lg backdrop-blur-sm transition hover:bg-slate-950/80 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <I n="arrows-fullscreen" />
    </button>
  );
}

// A dark view over the whole window with the picture as large as it fits. Esc or the close
// button leaves it. (Not the browser's fullscreen mode, which iPhones do not allow for pages.)
function FullscreenView({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-70 flex flex-col bg-slate-950/95">
      <div className="flex items-center justify-between gap-3 px-4 py-2 text-white">
        <span className="truncate text-sm font-semibold">{title}</span>
        <button
          type="button"
          onClick={onClose}
          autoFocus
          aria-label="Close full screen"
          className="grid size-9 shrink-0 place-items-center rounded-lg text-lg hover:bg-white/10 focus-visible:outline-2"
        >
          <I n="x-lg" />
        </button>
      </div>
      {/* m-auto (not flex centring) so nothing is ever cut off out of reach at the top. */}
      <div className="flex min-h-0 flex-1 overflow-auto px-4 pb-4">
        <div className="m-auto w-full">{children}</div>
      </div>
    </div>
  );
}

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
  const [full, setFull] = useState(false);
  useProductMedia(p);
  const views = [
    { id: 'product' as const, label: 'Product', image: p.image, hotspots: p.hotspots ?? [] },
    ...(p.boxImage ? [{ id: 'box' as const, label: 'Box', image: p.boxImage, hotspots: p.boxHotspots ?? [] }] : []),
  ];
  const cur = views.find((v) => v.id === view) ?? views[0];
  const ratio = useImageRatio(cur.image);
  if (!p.mediaLoaded)
    return (
      <div className="relative mx-auto aspect-[4/3] w-full max-w-xl overflow-hidden rounded-xl">
        <ImageLoading label="Loading pictures…" />
      </div>
    );
  const alt = cur.id === 'box' ? `${p.name} box` : p.name;
  const viewer = (
    // Sized so the whole image fits on screen next to the thumbnails.
    <div className="relative min-w-0" style={{ width: `min(100%, calc(${PAGE_H} * ${ratio}))` }}>
      <HotspotViewer
        key={cur.id}
        image={cur.image}
        alt={alt}
        hotspots={cur.hotspots}
        productId={p.id}
        watermark={watermark}
        clickOnly={clickOnly}
        maxH={PAGE_H}
      />
      <FullscreenButton onClick={() => setFull(true)} />
    </div>
  );
  const fullView = full && (
    <FullscreenView title={alt} onClose={() => setFull(false)}>
      {/* Parts and hover-to-preview work here too. */}
      <div className="mx-auto w-full" style={{ maxWidth: `calc(${FULL_H} * ${ratio})` }}>
        <HotspotViewer
          key={`full-${cur.id}`}
          image={cur.image}
          alt={alt}
          hotspots={cur.hotspots}
          productId={p.id}
          watermark={watermark}
          clickOnly={clickOnly}
          maxH={FULL_H}
        />
      </div>
    </FullscreenView>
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
      {fullView}
    </div>
  );
}

// Just the product image, uncropped and sized to fit the screen: no hotspots, no box view.
export function PlainProductImage({ p }: { p: Product }) {
  useProductMedia(p);
  const ratio = useImageRatio(p.image);
  const [full, setFull] = useState(false);
  return (
    <div className="relative mx-auto" style={{ width: `min(100%, calc(${PAGE_H} * ${ratio}))`, aspectRatio: ratio }}>
      <ProductImage src={p.image} alt={p.name} watermark pending={!p.mediaLoaded} className="size-full rounded-xl" />
      {p.mediaLoaded && <FullscreenButton onClick={() => setFull(true)} />}
      {full && (
        <FullscreenView title={p.name} onClose={() => setFull(false)}>
          <div className="mx-auto" style={{ width: `min(100%, calc(${FULL_H} * ${ratio}))`, aspectRatio: ratio }}>
            <ProductImage src={p.image} alt={p.name} watermark className="size-full rounded-xl" />
          </div>
        </FullscreenView>
      )}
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
