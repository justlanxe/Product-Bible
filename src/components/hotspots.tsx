import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { imageBox, useImageRatio } from '@/hooks/useImageRatio';
import { HOTSPOT_BEHAVIOR, HOTSPOT_VISIBLE, parseSpecs, type Hotspot, type Role } from '@/lib/types';
import {
  Alert,
  Button,
  Confirm,
  Empty,
  Field,
  FileUpload,
  I,
  Input,
  Modal,
  ProductImage,
  Select,
  Textarea,
  cx,
} from '@/components/ui';

// Super Admins and Approvers see every part, whoever it is shown to.
const seesAll = (role: Role) => role === 'admin' || role === 'approver';
export const canSee = (h: Hotspot, role: Role) => seesAll(role) || h.visibleTo === 'both' || h.visibleTo === role;
const clamp = (n: number) => Math.min(98, Math.max(2, Math.round(n * 10) / 10));

// `n`: show the part's number instead (the admin editor, to match its parts table).
function Marker({ active, n, onClick }: { active: boolean; n?: number; onClick?: () => void }) {
  return (
    <span
      className={cx(
        'relative grid size-7 place-items-center rounded-full border-2 border-white bg-brand text-[13px] font-bold text-brand-fg shadow-lg transition-transform duration-150',
        active ? 'scale-125 ring-4 ring-brand-2/60' : 'hover:scale-110',
      )}
      onClick={onClick}
    >
      {!active && (
        <span
          className="absolute inset-0 -z-10 rounded-full bg-brand-2/50 [animation-duration:2.4s]"
          aria-hidden="true"
        />
      )}
      {/* For viewers every part looks the same: a plus marks "there is a part here". */}
      {n ?? <I n="plus-lg" />}
    </span>
  );
}

export function HotspotViewer({
  image,
  alt,
  hotspots,
  className,
  watermark = true,
  clickOnly = false,
  maxH = '75vh',
}: {
  image: string;
  alt: string;
  hotspots: Hotspot[];
  // Kept for callers; parts no longer need a per-part code.
  productId?: string;
  className?: string;
  watermark?: boolean;
  // Details open only when a marker is clicked, whatever each part's hover setting.
  clickOnly?: boolean;
  // The tallest the picture may be (a CSS length).
  maxH?: string;
}) {
  const { user } = useStore();
  const ratio = useImageRatio(image);
  const role = user!.role;
  const list = hotspots.filter((h) => canSee(h, role));
  const [open, setOpen] = useState<string | null>(null);
  const [pinned, setPinned] = useState(false);
  // The part whose photo is shown full size.
  const [zoom, setZoom] = useState<Hotspot | null>(null);
  const ptr = useRef('mouse');

  useEffect(() => {
    const close = () => setOpen(null);
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('[data-hs]')) {
        close();
        setPinned(false);
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        setPinned(false);
      }
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  return (
    <div className={className}>
      <div className="relative" style={{ ...imageBox(ratio, maxH), containerType: 'size' }}>
        <ProductImage src={image} alt={alt} watermark={watermark} className="size-full" />
        {list.map((h) => {
          const idx = hotspots.indexOf(h) + 1;
          const active = open === h.id;
          const behavior = clickOnly ? 'click' : h.behavior;
          const hx =
            h.x < 35 ? 'left-0 -translate-x-3' : h.x > 65 ? 'right-0 translate-x-3' : 'left-1/2 -translate-x-1/2';
          const vy = h.y > 55 ? 'bottom-full mb-3' : 'top-full mt-3';
          return (
            <div
              key={h.id}
              data-hs
              data-hs-anchor={h.id}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse' && !pinned) setOpen(null);
              }}
              className={cx('absolute size-0', active ? 'z-30' : 'z-10')}
              style={{ left: `${h.x}%`, top: `${h.y}%` }}
            >
              <button
                type="button"
                aria-label={`Part ${idx}: ${h.name}`}
                aria-expanded={active}
                className="absolute -left-3.5 -top-3.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
                onPointerEnter={(e) => {
                  ptr.current = e.pointerType;
                  if (e.pointerType === 'mouse' && behavior !== 'click' && !pinned) setOpen(h.id);
                }}
                onFocus={() => {
                  if (behavior !== 'click' && !pinned) setOpen(h.id);
                }}
                onClick={(e) => {
                  if (ptr.current === 'mouse' && behavior === 'hover' && e.detail > 0) return;
                  if (open === h.id && pinned) {
                    setOpen(null);
                    setPinned(false);
                  } else {
                    setOpen(h.id);
                    setPinned(true);
                  }
                }}
              >
                <Marker active={active} />
              </button>
              {active && (
                <div
                  role="tooltip"
                  className={cx(
                    'absolute w-72 max-w-[75vw] rounded-xl border border-line bg-card p-3 text-left shadow-xl',
                    hx,
                    vy,
                  )}
                  style={{ animation: 'pop .15s ease-out' }}
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-fg">
                    {h.name}
                  </div>
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {h.category}
                  </div>
                  <PartDetails h={h} onZoom={() => setZoom(h)} watermark={watermark} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {list.length > 0 && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
          <I n="info-circle" />
          {list.length} interactive detail{list.length > 1 ? 's' : ''}.{' '}
          {clickOnly ? 'Click a marker to see its details.' : 'Hover over, or tap, a marker to learn more.'}
        </p>
      )}
      {zoom?.photo && (
        <Modal open onClose={() => setZoom(null)} size="lg" title={zoom.name} icon="image">
          <ProductImage
            src={zoom.photo}
            alt={zoom.name}
            watermark={watermark}
            fit="contain"
            className="h-[75vh] max-h-[75vh] w-full rounded-lg bg-white"
          />
        </Modal>
      )}
    </div>
  );
}

// What a part's tooltip shows: its photo, sheet details, description and spec lines.
function PartDetails({ h, onZoom, watermark }: { h: Hotspot; onZoom: () => void; watermark: boolean }) {
  const rows: [string, string][] = [
    ['Item Code', h.itemCode ?? ''],
    ['Packaging Type', h.packagingType ?? ''],
    ...parseSpecs(h.specs).map((r): [string, string] => [r.label, r.value]),
  ].filter(([, v]) => v) as [string, string][];
  return (
    <div className="space-y-2">
      {h.photo && (
        <button
          type="button"
          onClick={onZoom}
          aria-label={`Enlarge photo of ${h.name}`}
          title="Click to enlarge"
          className="group relative block w-full cursor-zoom-in rounded-lg"
        >
          <ProductImage
            src={h.photo}
            alt={h.name}
            watermark={watermark}
            fit="contain"
            className="h-28 w-full rounded-lg border border-line bg-white"
          />
          <span className="absolute right-1.5 bottom-1.5 grid size-6 place-items-center rounded-md bg-slate-950/60 text-xs text-white opacity-80 group-hover:opacity-100">
            <I n="zoom-in" />
          </span>
        </button>
      )}
      {rows.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          {rows.map(([k, v], i) => (
            <div key={i} className="contents">
              <dt className="font-semibold text-muted">{k}</dt>
              <dd className={cx('whitespace-pre-line text-fg', k === 'Item Code' && 'font-mono')}>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {h.description && <p className="text-sm leading-snug text-fg">{h.description}</p>}
    </div>
  );
}

const blank = (x: number, y: number, category: string): Hotspot => ({
  id: `h${Date.now().toString(36)}`,
  name: '',
  description: '',
  category,
  behavior: 'hover',
  visibleTo: 'both',
  protected: false,
  x,
  y,
});

export function HotspotEditor({
  image,
  onImage,
  hotspots,
  onChange,
}: {
  image: string;
  onImage: (v: string) => void;
  hotspots: Hotspot[];
  onChange: (h: Hotspot[]) => void;
}) {
  const { settings } = useStore();
  const [placing, setPlacing] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [edit, setEdit] = useState<Hotspot | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [del, setDel] = useState<Hotspot | null>(null);
  const [preview, setPreview] = useState(false);
  const [errs, setErrs] = useState<{ name?: string; description?: string }>({});
  const initial = useRef({ image, hotspots });
  const ratio = useImageRatio(image);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const { toast } = useStore();

  const pos = (e: { clientX: number; clientY: number }) => {
    const r = frame.current!.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) / r.width) * 100),
      y: clamp(((e.clientY - r.top) / r.height) * 100),
    };
  };
  const upd = (id: string, p: Partial<Hotspot>) => onChange(hotspots.map((h) => (h.id === id ? { ...h, ...p } : h)));
  const save = () => {
    if (!edit) return;
    const e: typeof errs = {};
    if (!edit.name.trim()) e.name = 'Enter a hotspot name.';
    if (!edit.description.trim()) e.description = 'Enter a description.';
    setErrs(e);
    if (Object.keys(e).length) return;
    const h = {
      ...edit,
      name: edit.name.trim(),
      description: edit.description.trim(),
    };
    onChange(isNew ? [...hotspots, h] : hotspots.map((x) => (x.id === h.id ? h : x)));
    setSel(h.id);
    setEdit(null);
    toast('success', isNew ? 'Hotspot added.' : 'Hotspot saved.');
  };
  const openEdit = (h: Hotspot, n = false) => {
    setErrs({});
    setIsNew(n);
    setEdit({ ...h });
    setSel(h.id);
  };

  if (!image) return <FileUpload value="" onChange={onImage} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          icon={placing ? 'x-lg' : 'plus-circle'}
          variant={placing ? 'secondary' : 'primary'}
          disabled={preview}
          onClick={() => setPlacing(!placing)}
        >
          {placing ? 'Cancel placing' : 'Add Hotspot'}
        </Button>
        <Button
          type="button"
          variant="outline"
          icon={preview ? 'pencil-square' : 'eye'}
          onClick={() => {
            setPreview(!preview);
            setPlacing(false);
          }}
        >
          {preview ? 'Back to editor' : 'Preview Image'}
        </Button>
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold hover:bg-soft focus-within:ring-2 focus-within:ring-brand-2">
          <I n="arrow-repeat" />
          Replace Image
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (!f.type.startsWith('image/') || f.size > 5e6) return toast('error', 'Choose an image under 5 MB.');
              const r = new FileReader();
              r.onload = () => {
                onImage(String(r.result));
                toast('info', 'Image replaced. Hotspots were kept; check their positions.');
              };
              r.readAsDataURL(f);
            }}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          icon="trash"
          className="text-danger!"
          onClick={() => {
            onImage('');
            onChange([]);
          }}
        >
          Remove Image
        </Button>
        <Button
          type="button"
          variant="ghost"
          icon="arrow-counterclockwise"
          className="ml-auto"
          onClick={() => {
            onImage(initial.current.image);
            onChange(initial.current.hotspots);
            setPlacing(false);
            setSel(null);
          }}
        >
          Cancel Changes
        </Button>
      </div>

      {placing && <Alert kind="info" title="Click the exact spot on the image where this detail should appear." />}

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        {preview ? (
          <HotspotViewer image={image} alt="Product preview" hotspots={hotspots} productId="preview" />
        ) : (
          <div>
            <div
              ref={frame}
              style={imageBox(ratio)}
              className={cx(
                'relative touch-none select-none overflow-hidden rounded-xl border border-line',
                placing && 'cursor-crosshair ring-2 ring-brand-2',
              )}
              onClick={(e) => {
                if (!placing) return;
                const p = pos(e);
                setPlacing(false);
                openEdit(blank(p.x, p.y, settings.hotspotCategories[0] ?? ''), true);
              }}
            >
              <ProductImage src={image} alt="Product being annotated" watermark className="size-full" />
              {hotspots.map((h, i) => (
                <button
                  key={h.id}
                  type="button"
                  aria-label={`Hotspot ${i + 1}: ${h.name}. Drag or use arrow keys to move.`}
                  title={`${h.name} (${h.x}%, ${h.y}%)`}
                  className={cx(
                    'absolute -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full active:cursor-grabbing',
                    sel === h.id ? 'z-20' : 'z-10',
                    placing && 'pointer-events-none',
                  )}
                  style={{ left: `${h.x}%`, top: `${h.y}%` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!drag.current?.moved) setSel(h.id === sel ? null : h.id);
                  }}
                  onDoubleClick={() => openEdit(h)}
                  onPointerDown={(e) => {
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    drag.current = { id: h.id, moved: false };
                    setSel(h.id);
                  }}
                  onPointerMove={(e) => {
                    if (drag.current?.id !== h.id || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    drag.current.moved = true;
                    upd(h.id, pos(e));
                  }}
                  onPointerUp={() => {
                    setTimeout(() => {
                      drag.current = null;
                    }, 0);
                  }}
                  onKeyDown={(e) => {
                    const d = e.shiftKey ? 5 : 1;
                    const m: Record<string, [number, number]> = {
                      ArrowLeft: [-d, 0],
                      ArrowRight: [d, 0],
                      ArrowUp: [0, -d],
                      ArrowDown: [0, d],
                    };
                    if (m[e.key]) {
                      e.preventDefault();
                      upd(h.id, {
                        x: clamp(h.x + m[e.key][0]),
                        y: clamp(h.y + m[e.key][1]),
                      });
                    }
                  }}
                >
                  <Marker n={i + 1} active={sel === h.id} />
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              <I n="hand-index" /> Drag a marker to move it, or focus it and use the arrow keys. Double-click to edit.
              Positions are stored as percentages, so they stay on the right spot at any screen size.
            </p>
          </div>
        )}

        <div>
          <h3 className="mb-2 text-sm font-semibold">Hotspots ({hotspots.length})</h3>
          {hotspots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line">
              <Empty
                icon="pin-map"
                title="No hotspots yet."
                desc="Choose Add Hotspot, then click a part of the image."
              />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-115 text-left text-sm">
                <thead className="bg-soft text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Hotspot</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Visible To</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {hotspots.map((h, i) => (
                    <tr
                      key={h.id}
                      onClick={() => setSel(h.id)}
                      className={cx('cursor-pointer', sel === h.id ? 'bg-tint/50' : 'hover:bg-soft')}
                    >
                      <td className="px-3 py-2 font-bold">{i + 1}</td>
                      <td className="px-3 py-2 font-medium">
                        {h.name}
                        <div className="font-mono text-[11px] text-muted">
                          {h.x}%, {h.y}%
                        </div>
                      </td>
                      <td className="px-3 py-2 text-muted">{h.category}</td>
                      <td className="px-3 py-2 text-muted">{HOTSPOT_VISIBLE[h.visibleTo]}</td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            icon="pencil"
                            className="min-h-8! px-2.5!"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEdit(h);
                            }}
                            aria-label={`Edit ${h.name}`}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            icon="trash"
                            className="min-h-8! px-2.5! text-danger!"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDel(h);
                            }}
                            aria-label={`Delete ${h.name}`}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={isNew ? 'Add Hotspot' : 'Edit Hotspot'}
        icon="pin-map"
        size="lg"
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button type="button" icon="check2" onClick={save}>
              Save Hotspot Details
            </Button>
          </>
        }
      >
        {edit && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Hotspot Name" required error={errs.name} className="sm:col-span-2">
              <Input
                value={edit.name}
                onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                placeholder="e.g. Valve"
                aria-invalid={!!errs.name}
                autoFocus
              />
            </Field>
            <Field label="Description" required error={errs.description} className="sm:col-span-2">
              <Textarea
                rows={3}
                value={edit.description}
                onChange={(e) => setEdit({ ...edit, description: e.target.value })}
                placeholder="What the user should know about this part"
                aria-invalid={!!errs.description}
              />
            </Field>
            <Field label="Category">
              <Select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                {settings.hotspotCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Display Behavior">
              <Select
                value={edit.behavior}
                onChange={(e) =>
                  setEdit({
                    ...edit,
                    behavior: e.target.value as Hotspot['behavior'],
                  })
                }
              >
                {Object.entries(HOTSPOT_BEHAVIOR).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Visible To">
              <Select
                value={edit.visibleTo}
                onChange={(e) =>
                  setEdit({
                    ...edit,
                    visibleTo: e.target.value as Hotspot['visibleTo'],
                  })
                }
              >
                {Object.entries(HOTSPOT_VISIBLE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="X Position (%)">
              <Input
                type="number"
                min={2}
                max={98}
                step={0.5}
                value={edit.x}
                onChange={(e) => setEdit({ ...edit, x: clamp(Number(e.target.value)) })}
              />
            </Field>
            <Field label="Y Position (%)">
              <Input
                type="number"
                min={2}
                max={98}
                step={0.5}
                value={edit.y}
                onChange={(e) => setEdit({ ...edit, y: clamp(Number(e.target.value)) })}
              />
            </Field>
          </div>
        )}
      </Modal>
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        danger
        title="Delete Hotspot?"
        confirmLabel="Delete Hotspot"
        message={<>“{del?.name}” and its description will be removed from this image.</>}
        onConfirm={() => {
          if (del) {
            onChange(hotspots.filter((h) => h.id !== del.id));
            toast('success', 'Hotspot deleted.');
          }
        }}
      />
    </div>
  );
}
