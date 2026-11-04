import { useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { BOX_SPECS, formatSpecs, parseSpecs, type Hotspot } from '@/lib/types';
import { joinImages, shrinkImage } from '@/utils/image';
import { imageBox, useImageRatio } from '@/hooks/useImageRatio';
import {
  Alert,
  Button,
  I,
  CardHead,
  Field,
  FileUpload,
  Input,
  ProductImage,
  Select,
  Textarea,
  Toggle,
  cx,
} from '@/components/ui';

// Default size, in percent of the image, for parts placed by click or by "Add part".
const PART = 14;

export default function PartEditor({
  image,
  onImage,
  hotspots,
  onChange,
  title = 'Product part editor',
  imageLabel = 'Product image',
  joinable = false,
  details = false,
}: {
  image: string;
  onImage: (v: string) => void;
  hotspots: Hotspot[];
  onChange: (h: Hotspot[]) => void;
  title?: string;
  imageLabel?: string;
  // Offer "Add another side": a second photo joined onto the right, marked up as one image.
  joinable?: boolean;
  // Offer the Specifications box (Dimension, Font Type…) for each part.
  details?: boolean;
}) {
  const { settings } = useStore();
  const [opened, setOpened] = useState(false);
  const [tool, setTool] = useState<'select' | 'rectangle'>('select');
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const snapshot = useRef(hotspots);
  const frame = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    id: string;
    mode: 'draw' | 'move' | 'resize';
    startX: number;
    startY: number;
    original: Hotspot;
  } | null>(null);
  const current = hotspots.find((h) => h.id === selected);
  const ratio = useImageRatio(image);
  const newPart = (x: number, y: number, size: number): Hotspot => ({
    id: `part-${Date.now()}`,
    name: '',
    description: '',
    category: settings.hotspotCategories[0] ?? '',
    behavior: 'both',
    visibleTo: 'both',
    // New parts start protected (OTP required), like the existing product sheets; untick "Requires OTP" to make one public.
    protected: true,
    x,
    y,
    width: size,
    height: size,
  });
  const update = (id: string, patch: Partial<Hotspot>) => {
    onChange(hotspots.map((h) => (h.id === id ? { ...h, ...patch } : h)));
    setSaved(false);
  };
  const point = (e: { clientX: number; clientY: number }) => {
    const box = frame.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - box.left) / box.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - box.top) / box.height) * 100)),
    };
  };
  // Joins another photo onto the right; existing parts shrink with the old image so they stay in place.
  const addSide = (file?: File) => {
    if (!file) return;
    if (file.size > 5e6) return setError('Image must be smaller than 5 MB.');
    joinImages(image, file).then(
      ({ image: joined, share }) => {
        setError('');
        onImage(joined);
        onChange(hotspots.map((h) => ({ ...h, x: h.x * share, width: h.width === undefined ? undefined : h.width * share })));
      },
      (e: Error) => setError(e.message),
    );
  };
  if (!opened)
    return (
      <div className="space-y-3">
        <FileUpload value={image} onChange={onImage} label={imageLabel} />
        {error && <Alert kind="error">{error}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            icon="bounding-box"
            disabled={!image}
            onClick={() => {
              snapshot.current = hotspots.map((h) => ({ ...h }));
              setOpened(true);
            }}
          >
            Open Part Editor {hotspots.length ? `(${hotspots.length} part${hotspots.length === 1 ? '' : 's'})` : ''}
          </Button>
          {joinable && image && (
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold hover:bg-soft focus-within:ring-2 focus-within:ring-brand-2">
              <I n="layout-split" />
              Add another side
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  addSide(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>
        {joinable && image && (
          <p className="text-xs text-muted">
            Another side of the box is placed to the right of this image, so both can be marked in one Part Editor.
          </p>
        )}
      </div>
    );
  return (
    <div className="space-y-4 rounded-lg border border-line bg-soft p-4">
      <CardHead
        title={title}
        sub="Click Add part, or choose Rectangle and click or drag on the image. Then enter the part details."
        action={
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onChange(snapshot.current);
                setOpened(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              icon="check2"
              onClick={() => {
                const missing = hotspots.findIndex((h) => !h.name.trim());
                if (missing >= 0) {
                  setSelected(hotspots[missing].id);
                  setError(`Part ${missing + 1} needs a name before saving. Fill it in or delete the part.`);
                  return;
                }
                setError('');
                setOpened(false);
              }}
            >
              Save editor
            </Button>
          </div>
        }
      />
      {error && <Alert kind="error">{error}</Alert>}
      {/* With box details, Part information sits under the image across the full width. */}
      <div
        className={cx(
          'grid items-start gap-4',
          details ? 'xl:grid-cols-[auto_minmax(0,1fr)]' : 'xl:grid-cols-[auto_minmax(0,1fr)_260px]',
        )}
      >
        <div className="flex flex-wrap gap-2 xl:flex-col">
          <Button
            type="button"
            icon="plus-lg"
            onClick={() => {
              // Offset each new part a little so repeated clicks don't stack exactly.
              const shift = (hotspots.length % 5) * 4;
              const h = newPart(50 - PART / 2 + shift - 8, 50 - PART / 2 + shift - 8, PART);
              onChange([...hotspots, h]);
              setSelected(h.id);
              setTool('select');
              setError('');
            }}
          >
            Add part
          </Button>
          <Button
            type="button"
            icon="cursor"
            variant={tool === 'select' ? 'primary' : 'outline'}
            onClick={() => setTool('select')}
          >
            Select
          </Button>
          <Button
            type="button"
            icon="square"
            variant={tool === 'rectangle' ? 'primary' : 'outline'}
            onClick={() => setTool('rectangle')}
          >
            Rectangle
          </Button>
          <Button
            type="button"
            icon="trash"
            variant="outline"
            disabled={!selected}
            onClick={() => {
              onChange(hotspots.filter((h) => h.id !== selected));
              setSelected(null);
            }}
          >
            Delete
          </Button>
        </div>
        <div>
          <div
            ref={frame}
            style={imageBox(ratio)}
            className={cx(
              'part-canvas relative touch-none select-none overflow-hidden rounded-lg border border-line bg-card',
              tool === 'rectangle' && 'cursor-crosshair',
            )}
            onPointerDown={(e) => {
              if (tool !== 'rectangle' || (e.target as HTMLElement).closest('[data-part]')) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              const p = point(e);
              const h = newPart(p.x, p.y, 1);
              onChange([...hotspots, h]);
              setSelected(h.id);
              setError('');
              gesture.current = {
                id: h.id,
                mode: 'draw',
                startX: p.x,
                startY: p.y,
                original: h,
              };
            }}
            onPointerMove={(e) => {
              const g = gesture.current;
              if (!g) return;
              const p = point(e);
              const dx = p.x - g.startX,
                dy = p.y - g.startY;
              if (g.mode === 'move')
                update(g.id, {
                  x: Math.max(0, Math.min(100 - (g.original.width ?? 14), g.original.x + dx)),
                  y: Math.max(0, Math.min(100 - (g.original.height ?? 14), g.original.y + dy)),
                });
              else if (g.mode === 'resize')
                update(g.id, {
                  width: Math.max(3, Math.min(100 - g.original.x, (g.original.width ?? 14) + dx)),
                  height: Math.max(3, Math.min(100 - g.original.y, (g.original.height ?? 14) + dy)),
                });
              else
                update(g.id, {
                  x: Math.min(p.x, g.startX),
                  y: Math.min(p.y, g.startY),
                  width: Math.max(2, Math.abs(dx)),
                  height: Math.max(2, Math.abs(dy)),
                });
            }}
            onPointerUp={() => {
              const g = gesture.current;
              gesture.current = null;
              setTool('select');
              // A plain click (no drag) places a standard-size box centred on the click.
              const drawn = g?.mode === 'draw' && hotspots.find((h) => h.id === g.id);
              if (drawn && (drawn.width ?? 0) <= 2 && (drawn.height ?? 0) <= 2) {
                update(drawn.id, {
                  x: Math.max(0, Math.min(100 - PART, g.startX - PART / 2)),
                  y: Math.max(0, Math.min(100 - PART, g.startY - PART / 2)),
                  width: PART,
                  height: PART,
                });
              }
            }}
            onPointerCancel={() => {
              gesture.current = null;
            }}
          >
            <ProductImage
              src={image}
              alt="Product part editing canvas"
              className="pointer-events-none size-full"
            />
            {hotspots.map((h, i) => (
              <div
                key={h.id}
                data-part
                role="button"
                tabIndex={0}
                aria-label={`Select ${h.name || `part ${i + 1}`}; arrow keys move, Shift and arrow keys resize`}
                className={cx(
                  'absolute cursor-move border-2 border-brand-2 bg-brand-2/10',
                  selected === h.id && 'ring-2 ring-white',
                )}
                style={{
                  left: `${h.x}%`,
                  top: `${h.y}%`,
                  width: `${h.width ?? 14}%`,
                  height: `${h.height ?? 14}%`,
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  frame.current!.setPointerCapture(e.pointerId);
                  setSelected(h.id);
                  const p = point(e);
                  gesture.current = {
                    id: h.id,
                    mode: (e.target as HTMLElement).dataset.resize ? 'resize' : 'move',
                    startX: p.x,
                    startY: p.y,
                    original: { ...h },
                  };
                }}
                onKeyDown={(e) => {
                  const changes: Record<string, [number, number]> = {
                    ArrowLeft: [-1, 0],
                    ArrowRight: [1, 0],
                    ArrowUp: [0, -1],
                    ArrowDown: [0, 1],
                  };
                  if (e.key === 'Enter') setSelected(h.id);
                  const d = changes[e.key];
                  if (!d) return;
                  e.preventDefault();
                  update(
                    h.id,
                    e.shiftKey
                      ? {
                          width: Math.max(3, Math.min(100 - h.x, (h.width ?? 14) + d[0])),
                          height: Math.max(3, Math.min(100 - h.y, (h.height ?? 14) + d[1])),
                        }
                      : {
                          x: Math.max(0, Math.min(100 - (h.width ?? 14), h.x + d[0])),
                          y: Math.max(0, Math.min(100 - (h.height ?? 14), h.y + d[1])),
                        },
                  );
                }}
              >
                <span className="absolute left-0 top-0 bg-brand-2 px-2 py-1 text-xs font-bold text-white">{i + 1}</span>
                {selected === h.id && (
                  <span
                    data-resize="true"
                    className="absolute -bottom-1 -right-1 size-3 cursor-nwse-resize border border-white bg-brand-2"
                  />
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs text-muted">
            Drag to move · Drag the corner to resize · Arrow keys to move · Shift + arrows to resize
          </div>
        </div>
        <div className={cx('space-y-4 rounded-lg border border-line bg-card p-4', details && 'xl:col-span-2')}>
          <CardHead title="Part information" />
          {current ? (
            <div className={details ? 'grid gap-4 md:grid-cols-2 lg:grid-cols-3' : 'space-y-4'}>
              <Field label="Part name" required>
                <Input
                  value={current.name}
                  onChange={(e) => update(current.id, { name: e.target.value })}
                  placeholder="e.g. Pressure valve"
                />
              </Field>
              <Field label="Item Code">
                <Input
                  value={current.itemCode ?? ''}
                  onChange={(e) => update(current.id, { itemCode: e.target.value })}
                  placeholder="e.g. 0000000460-O"
                  className="font-mono"
                />
              </Field>
              <Field label="Packaging Type">
                <Input
                  value={current.packagingType ?? ''}
                  onChange={(e) => update(current.id, { packagingType: e.target.value })}
                  placeholder="e.g. ROUND WHITE CAP"
                />
              </Field>
              <PartPhoto
                value={current.photo ?? ''}
                onChange={(photo) => update(current.id, { photo })}
                onError={setError}
              />
              <Field label="Role access">
                <Select
                  value={current.visibleTo}
                  onChange={(e) =>
                    update(current.id, {
                      visibleTo: e.target.value as Hotspot['visibleTo'],
                    })
                  }
                >
                  <option value="both">QA + Laboratory</option>
                  <option value="qa">Quality / Check Assurance</option>
                  <option value="lab">Laboratory</option>
                  <option value="admin">SuperAdmin only</option>
                </Select>
              </Field>
              <div className={cx(details && 'md:self-end md:pb-2')}>
                <Toggle
                  label="Requires OTP"
                  checked={current.protected}
                  onChange={(v) => update(current.id, { protected: v })}
                />
              </div>
              {details && (
                <BoxSpecs
                  key={current.id}
                  value={current.specs ?? ''}
                  onChange={(specs) => update(current.id, { specs })}
                  className="md:col-span-2 lg:col-span-3"
                />
              )}
              <Button
                type="button"
                className={details ? 'justify-self-start' : 'w-full'}
                icon="check2"
                onClick={() => {
                  if (!current.name.trim()) {
                    setError('Enter a part name.');
                    return;
                  }
                  setError('');
                  setSaved(true);
                }}
              >
                Save part
              </Button>
              {saved && (
                <div className={cx(details && 'md:col-span-2 lg:col-span-3')}>
                  <Alert kind="success">Part saved. Save the editor and product to publish.</Alert>
                </div>
              )}
            </div>
          ) : (
            <div className="text-sm text-muted">Select a part, click Add part, or use Rectangle to click or drag a new part on the image.</div>
          )}
          <div className={cx('border-t border-line pt-3', details ? 'flex flex-wrap gap-2' : 'space-y-2')}>
            {hotspots.map((h, i) => (
              <Button
                key={h.id}
                type="button"
                variant={selected === h.id ? 'secondary' : 'ghost'}
                className={details ? undefined : 'w-full justify-start!'}
                onClick={() => setSelected(h.id)}
              >
                {i + 1}. {h.name || 'Unnamed part'}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// A box part's specifications, one box per sheet label (Dimension, Font Type…). Saved as the
// part's spec lines; any other lines already there are kept after these.
function BoxSpecs({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  const known = (label: string) => BOX_SPECS.some((s) => s.label.toLowerCase() === label.toLowerCase());
  // The boxes' text is kept here as typed, so a new line pressed with Enter is not trimmed away.
  const [vals, setVals] = useState<Record<string, string>>(() => {
    const rows = parseSpecs(value);
    const find = (l: string) => rows.find((r) => r.label.toLowerCase() === l.toLowerCase())?.value ?? '';
    return Object.fromEntries(BOX_SPECS.map((s) => [s.label, find(s.label)]));
  });
  const [others] = useState(() => parseSpecs(value).filter((r) => !known(r.label)));
  const get = (label: string) => vals[label] ?? '';
  const set = (label: string, v: string) => {
    const next = { ...vals, [label]: v };
    setVals(next);
    onChange(formatSpecs([...BOX_SPECS.map((s) => ({ label: s.label, value: next[s.label] ?? '' })), ...others]));
  };
  return (
    <div className={cx('rounded-lg border border-line p-3', className)}>
      <span className="mb-3 block text-sm font-semibold">Specifications</span>
      {/* Three one-line boxes per row, then the two-line Bold and Format side by side. */}
      <div className="grid gap-3 sm:grid-cols-6">
        {BOX_SPECS.map((s) => (
          <Field key={s.label} label={s.label} className={s.lines ? 'sm:col-span-3' : 'sm:col-span-2'}>
            {s.lines ? (
              <Textarea rows={s.lines} value={get(s.label)} onChange={(e) => set(s.label, e.target.value)} />
            ) : (
              <Input value={get(s.label)} onChange={(e) => set(s.label, e.target.value)} />
            )}
          </Field>
        ))}
      </div>
    </div>
  );
}

// A small close-up photo of the part, shown in its hotspot tooltip.
function PartPhoto({
  value,
  onChange,
  onError,
}: {
  value: string;
  onChange: (v: string) => void;
  onError: (msg: string) => void;
}) {
  // Kept up to 1000px so text on labels stays readable when the part is opened.
  const pick = (f?: File) => {
    if (!f) return;
    shrinkImage(f, 1000)
      .then((url) => {
        onChange(url);
        const img = new Image();
        img.onload = () =>
          onError(
            Math.max(img.width, img.height) < 400
              ? `This photo is only ${img.width} × ${img.height} pixels, so it will look blurry. Upload a larger, sharper photo of the part if you have one.`
              : '',
          );
        img.src = url;
      })
      .catch((e: Error) => onError(e.message));
  };
  return (
    <Field label="Part photo" hint="Optional close-up shown when the part is opened.">
      <div className="flex items-center gap-3">
        {value ? (
          /* eslint-disable-next-line @next/next/no-img-element -- uploaded data-URL image */
          <img src={value} alt="" className="size-16 shrink-0 rounded-lg border border-line bg-white object-contain" />
        ) : (
          <span className="grid size-16 shrink-0 place-items-center rounded-lg border border-dashed border-line text-xl text-muted">
            <I n="image" />
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold hover:bg-soft">
            <I n="upload" /> {value ? 'Replace' : 'Upload'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-danger hover:bg-soft"
            >
              <I n="trash" /> Remove
            </button>
          )}
        </div>
      </div>
    </Field>
  );
}
