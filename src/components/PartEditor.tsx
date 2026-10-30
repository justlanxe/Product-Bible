import { useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import type { Hotspot } from '@/lib/types';
import { shrinkImage } from '@/utils/image';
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
}: {
  image: string;
  onImage: (v: string) => void;
  hotspots: Hotspot[];
  onChange: (h: Hotspot[]) => void;
  title?: string;
  imageLabel?: string;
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
    protected: false,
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
  if (!opened)
    return (
      <div className="space-y-3">
        <FileUpload value={image} onChange={onImage} label={imageLabel} />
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
      <div className="grid items-start gap-4 xl:grid-cols-[auto_minmax(0,1fr)_260px]">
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
        <div className="space-y-4 rounded-lg border border-line bg-card p-4">
          <CardHead title="Part information" />
          {current ? (
            <>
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
              <Field label="Part details">
                <Textarea
                  value={current.description}
                  onChange={(e) => update(current.id, { description: e.target.value })}
                />
              </Field>
              <Field label="Specifications" hint="One per line, e.g. Dimension: 60mm (L) x 40mm (W)">
                <Textarea
                  value={current.specs ?? ''}
                  onChange={(e) => update(current.id, { specs: e.target.value })}
                  placeholder={'Dimension: 60mm (L) x 40mm (W)\nFont Type: Calibri'}
                />
              </Field>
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
              <Toggle
                label="Requires OTP"
                checked={current.protected}
                onChange={(v) => update(current.id, { protected: v })}
              />
              <Button
                type="button"
                className="w-full"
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
              {saved && <Alert kind="success">Part saved. Save the editor and product to publish.</Alert>}
            </>
          ) : (
            <div className="text-sm text-muted">Select a part, click Add part, or use Rectangle to click or drag a new part on the image.</div>
          )}
          <div className="space-y-2 border-t border-line pt-3">
            {hotspots.map((h, i) => (
              <Button
                key={h.id}
                type="button"
                variant={selected === h.id ? 'secondary' : 'ghost'}
                className="w-full justify-start!"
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
  const pick = (f?: File) => {
    if (f)
      shrinkImage(f, 480)
        .then(onChange)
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
