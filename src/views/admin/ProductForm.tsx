import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { navigate, now, useStore } from '@/lib/store';
import { clearDraft, loadDraft, saveDraft } from '@/lib/formDraft';
import HotspotEditor from '@/components/PartEditor';
import { Alert, Badge, Button, Card, Field, I, Input, Modal, PageHeader, Select, Textarea, Toggle, cx } from '@/components/ui';
import {
  FORMULA_KINDS,
  SHEET_FIELDS,
  blankFormulas,
  blankSheet,
  type Formula,
  type FormulaKind,
  type Product,
  type ProductSheet,
  type ProductStatus,
} from '@/lib/types';

const blank = (): Product => ({
  id: `p${Date.now()}`,
  code: '',
  name: '',
  image: '',
  category: '',
  status: 'Active',
  archived: false,
  created: now().date,
  updated: now().date,
  qa: {
    description: '',
    specs: '',
    parameters: '',
    inspection: '',
    remarks: '',
  },
  lab: {
    description: '',
    formulation: '',
    specs: '',
    testing: '',
    details: '',
    remarks: '',
  },
  assignedRole: 'both',
  assignedUser: '',
  protect: { enabled: false, otp: true, accessCode: '', maxAttempts: 3 },
  boxImage: '',
  boxHotspots: [],
  sheet: blankSheet(),
  formulas: blankFormulas(),
});

function Section({
  n,
  title,
  desc,
  icon,
  tag,
  children,
}: {
  n: number;
  title: string;
  desc: string;
  icon: string;
  tag?: { label: string; cls: string };
  children: ReactNode;
}) {
  return (
    <Card className={cx(tag && 'border-l-4', tag?.cls)}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-tint text-okt">
            <I n={icon} />
          </span>
          <div>
            <h2 className="text-base font-semibold">
              <span className="mr-1.5 font-mono text-xs text-muted">0{n}</span>
              {title}
            </h2>
            <p className="text-sm text-muted">{desc}</p>
          </div>
        </div>
        {tag && <span className="rounded-full bg-soft px-3 py-1 text-xs font-semibold text-muted">{tag.label}</span>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

export default function ProductForm({ id }: { id?: string }) {
  const { user, products, users, saveProduct, toast, settings } = useStore();
  const existing = id ? products.find((p) => p.id === id) : undefined;
  const [f, setF] = useState<Product>(() => existing ?? blank());
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const isNew = !existing;

  // Autosave: unsaved work is kept in this browser and comes back, at the same scroll
  // position, after a reload or restart. It is cleared once the product is saved or discarded.
  const draftKey = `product:${user?.id}:${id ?? 'new'}`;
  const [start] = useState(() => JSON.stringify(f));
  const [restored, setRestored] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const latest = useRef(f);
  // Set once the product is saved, so a last pending autosave cannot bring the draft back.
  const saved = useRef(false);
  useEffect(() => {
    latest.current = f;
  }, [f]);
  useEffect(() => {
    let live = true;
    loadDraft<Product>(draftKey).then((d) => {
      if (!live) return;
      // Editing: a draft made from an older version of this product (or from before drafts
      // recorded their version) is dropped, never restored over newer saved data.
      if (d && id && d.base !== start) clearDraft(draftKey);
      else if (d && JSON.stringify(d.data) !== start) {
        setF(d.data);
        setRestored(d.at);
        requestAnimationFrame(() => window.scrollTo(0, d.scrollY));
      }
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, [draftKey, start, id]);
  useEffect(() => {
    if (!ready) return;
    let timer = 0;
    const persist = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (saved.current) return;
        if (JSON.stringify(latest.current) === start) clearDraft(draftKey);
        else saveDraft(draftKey, { data: latest.current, at: Date.now(), scrollY: window.scrollY, base: start });
      }, 500);
    };
    persist();
    window.addEventListener('scroll', persist, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', persist);
    };
  }, [f, ready, draftKey, start]);
  const discard = () => {
    clearDraft(draftKey);
    setF(JSON.parse(start));
    setRestored(null);
    window.scrollTo(0, 0);
  };

  const up = (patch: Partial<Product>) => setF((x) => ({ ...x, ...patch }));
  const prot = (patch: Partial<Product['protect']>) => setF((x) => ({ ...x, protect: { ...x.protect, ...patch } }));
  const sheet = (k: keyof ProductSheet, v: string) =>
    setF((x) => ({ ...x, sheet: { ...blankSheet(), ...x.sheet, [k]: v } }));
  // Which formulation the product has: Standard or Special (kept in the sheet's Formulation field).
  const kind = FORMULA_KINDS.find(([, label]) => label.toLowerCase() === f.sheet?.formulation?.trim().toLowerCase())?.[0];
  const formula = (k: FormulaKind, patch: Partial<Formula>) =>
    setF((x) => {
      const all = x.formulas ?? blankFormulas();
      return { ...x, formulas: { ...all, [k]: { ...all[k], ...patch } } };
    });

  const assignable = useMemo(
    () =>
      users.filter(
        (u) => u.active && !u.archived && (f.assignedRole === 'both' ? u.role === 'qa' || u.role === 'lab' : u.role === f.assignedRole),
      ),
    [users, f.assignedRole],
  );

  const changes = useMemo(() => {
    if (!existing) return [];
    const out: [string, string, string][] = [];
    const cmp = (label: string, a: unknown, b: unknown) =>
      String(a) !== String(b) && out.push([label, String(a) || '—', String(b) || '—']);
    cmp('Product name', existing.name, f.name);
    cmp('Item code', existing.code, f.code);
    cmp('Brand', existing.category, f.category);
    cmp('Status', existing.status, f.status);
    cmp('Image', existing.image, f.image);
    (Object.keys(f.qa) as Array<keyof Product['qa']>).forEach((k) => cmp(`QA · ${k}`, existing.qa[k], f.qa[k]));
    (Object.keys(f.lab) as Array<keyof Product['lab']>).forEach((k) =>
      cmp(`Laboratory · ${k}`, existing.lab[k], f.lab[k]),
    );
    cmp('Assigned role', existing.assignedRole, f.assignedRole);
    cmp('Assigned user', existing.assignedUser, f.assignedUser);
    cmp('Protection enabled', existing.protect.enabled, f.protect.enabled);
    cmp('OTP required', existing.protect.otp, f.protect.otp);
    cmp('Access code', existing.protect.accessCode, f.protect.accessCode);
    cmp('Max OTP attempts', existing.protect.maxAttempts, f.protect.maxAttempts);
    cmp('Box image', existing.boxImage ?? '', f.boxImage ?? '');
    SHEET_FIELDS.forEach(([k, label]) => cmp(`Sheet · ${label}`, existing.sheet?.[k] ?? '', f.sheet?.[k] ?? ''));
    FORMULA_KINDS.forEach(([k, label]) => {
      cmp(`${label} · Description`, existing.formulas?.[k].description ?? '', f.formulas?.[k].description ?? '');
      cmp(`${label} · MSDS`, existing.formulas?.[k].msds ?? '', f.formulas?.[k].msds ?? '');
    });
    // Hotspot edits must count as a change, or the review dialog has nothing to confirm.
    const parts = (label: string, before: unknown[], after: unknown[]) => {
      if (JSON.stringify(before) === JSON.stringify(after)) return;
      const count = (n: number) => `${n} part${n === 1 ? '' : 's'}`;
      out.push([
        label,
        count(before.length),
        before.length === after.length ? `${count(after.length)} (edited)` : count(after.length),
      ]);
    };
    parts('Product image parts', existing.hotspots ?? [], f.hotspots ?? []);
    parts('Box image parts', existing.boxHotspots ?? [], f.boxHotspots ?? []);
    return out.map(
      ([a, b, c]) =>
        [a, b.length > 60 ? b.slice(0, 60) + '…' : b, c.length > 60 ? c.slice(0, 60) + '…' : c] as [
          string,
          string,
          string,
        ],
    );
  }, [existing, f]);

  const validate = (draft: boolean) => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = 'Enter the product name.';
    if (!f.code.trim()) e.code = 'Enter a unique item code.';
    else if (products.some((p) => p.code.toLowerCase() === f.code.trim().toLowerCase() && p.id !== f.id))
      e.code = 'This item code is already in use.';
    if (!draft) {
      if (!f.category) e.category = 'Choose a brand.';
      if (f.protect.enabled && !/^\d{6}$/.test(f.protect.accessCode))
        e.accessCode = 'Access code must be exactly 6 digits.';
      if (f.protect.enabled && (f.protect.maxAttempts < 1 || f.protect.maxAttempts > 5))
        e.maxAttempts = 'Choose between 1 and 5 attempts.';
    }
    setErrs(e);
    if (Object.keys(e).length) {
      const labels: Record<string, string> = {
        name: 'Product Name',
        code: 'Item Code',
        category: 'Product Brand',
        accessCode: 'Access Code',
        maxAttempts: 'Maximum OTP Attempts',
      };
      toast('error', `Product could not be saved. Please check: ${Object.keys(e).map((k) => labels[k]).join(', ')}.`);
      // Wait for the fields to be marked invalid before scrolling to the first one.
      requestAnimationFrame(() =>
        document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
      );
    }
    return !Object.keys(e).length;
  };

  const commit = (status?: ProductStatus) => {
    setBusy(true);
    setTimeout(() => {
      saveProduct(
        {
          ...f,
          code: f.code.trim(),
          // Keep the old sheet field in step so anything still reading it sees the same code.
          sheet: f.sheet ? { ...f.sheet, itemCode: f.code.trim() } : f.sheet,
          name: f.name.trim(),
          status: status ?? f.status,
          updated: now().date,
          updatedBy: user!.name,
        },
        isNew,
      );
      saved.current = true;
      clearDraft(draftKey);
      toast(
        'success',
        status === 'Draft' ? 'Draft saved.' : isNew ? 'Product successfully created.' : 'Product successfully updated.',
      );
      navigate('/admin/products');
    }, 450);
  };

  const err = (k: string) => errs[k];
  if (id && !existing)
    return (
      <Alert kind="error" title="Unable to load product information.">
        This product no longer exists.
      </Alert>
    );

  return (
    <>
      <PageHeader
        title={isNew ? 'Add Product' : 'Edit Product'}
        sub={isNew ? 'Create a product record and assign it to a team.' : `Editing ${existing?.name}`}
        crumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Products', to: '/admin/products' },
          { label: isNew ? 'Add Product' : 'Edit Product' },
        ]}
        actions={
          <Button variant="outline" icon="arrow-left" onClick={() => navigate('/admin/products')}>
            Back
          </Button>
        }
      />

      {restored && (
        <div className="mb-6">
          <Alert kind="info" title="Unsaved changes restored">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                Your work from {new Date(restored).toLocaleString()} was brought back. It is kept automatically until
                you save the product.
              </span>
              <Button variant="outline" icon="arrow-counterclockwise" onClick={discard}>
                Discard changes
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <div className="space-y-6">
        <Section
          n={1}
          icon="box-seam"
          title="Basic Product Information"
          desc="Name, identifiers and image shown in product lists."
        >
          <Field label="Product Name" required error={err('name')}>
            <Input
              value={f.name}
              onChange={(e) => up({ name: e.target.value })}
              aria-invalid={!!err('name')}
              placeholder="e.g. Gasoline RON 95 Premium"
            />
          </Field>
          <Field label="Item Code" required error={err('code')}>
            <Input
              value={f.code}
              onChange={(e) => up({ code: e.target.value.toUpperCase() })}
              aria-invalid={!!err('code')}
              placeholder="OPC-GAS-095"
              className="font-mono"
            />
          </Field>
          <Field label="Product Brand" required error={err('category')}>
            <Select
              value={f.category}
              onChange={(e) => up({ category: e.target.value })}
              aria-invalid={!!err('category')}
            >
              <option value="">Select a brand</option>
              {settings.categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={f.status} onChange={(e) => up({ status: e.target.value as ProductStatus })}>
              {['Active', 'Inactive', 'Pending'].map((s) => (
                <option key={s}>{s}</option>
              ))}
              {f.status === 'Draft' && <option>Draft</option>}
            </Select>
          </Field>
        </Section>

        <Section
          n={2}
          icon="bounding-box"
          title="Product & Box Images"
          desc="Upload each image, then mark its parts (cap, bottle, sticker, box label…) with item code and packaging type."
        >
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium">Product Image &amp; Parts</span>
            <HotspotEditor
              image={f.image}
              onImage={(image) => up({ image })}
              hotspots={f.hotspots ?? []}
              onChange={(hotspots) => up({ hotspots })}
              title="Product part editor"
              imageLabel="Product image"
            />
          </div>
          <div className="border-t border-line pt-4 sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium">Box / Carton Image &amp; Parts</span>
            <HotspotEditor
              image={f.boxImage ?? ''}
              onImage={(boxImage) => up({ boxImage })}
              hotspots={f.boxHotspots ?? []}
              onChange={(boxHotspots) => up({ boxHotspots })}
              title="Box part editor"
              imageLabel="Box image"
              joinable
              details
            />
          </div>
        </Section>

        <Section
          n={3}
          icon="file-earmark-text"
          title="Product Sheet Details"
          desc="Reference numbers and sign-offs shown at the bottom of the product sheet."
        >
          {/* Formulation is chosen in its own section below, as Standard or Special. */}
          {SHEET_FIELDS.filter(([k]) => k !== 'formulation').map(([k, label]) => (
            <Field key={k} label={label}>
              {k === 'completionDate' ? (
                <Input type="date" value={f.sheet?.[k] ?? ''} onChange={(e) => sheet(k, e.target.value)} />
              ) : (
                <Input
                  value={f.sheet?.[k] ?? ''}
                  onChange={(e) => sheet(k, e.target.value)}
                  className={['notedBy', 'preparedBy', 'approvedBy'].includes(k) ? undefined : 'font-mono'}
                />
              )}
            </Field>
          ))}
        </Section>

        <Section
          n={4}
          icon="droplet-half"
          title="Formulation"
          desc="Choose whether this product is Standard or Special, then add its description and MSDS."
        >
          <div className="sm:col-span-2">
            <p className="mb-2 text-sm font-semibold">Formulation type</p>
            <div role="radiogroup" aria-label="Formulation type" className="grid max-w-md grid-cols-2 gap-2">
              {FORMULA_KINDS.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  onClick={() => sheet('formulation', label)}
                  className={cx(
                    'rounded-lg border px-4 py-3 text-sm font-medium transition',
                    kind === k ? 'border-brand-2 ring-1 ring-brand-2' : 'border-line hover:border-fg',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {/* Standard needs nothing more; only a Special formulation is described. */}
          {kind === 'special' && (
            <fieldset className="space-y-3 rounded-lg border border-line p-4 sm:col-span-2">
              <legend className="px-1 text-sm font-semibold">Special formulation</legend>
              <Field label="Description">
                <Textarea
                  value={f.formulas?.special.description ?? ''}
                  onChange={(e) => formula('special', { description: e.target.value })}
                  placeholder="e.g. 80% ETHYLENE GLYCOL"
                />
              </Field>
              <Field label="MSDS">
                <Textarea
                  rows={5}
                  value={f.formulas?.special.msds ?? ''}
                  onChange={(e) => formula('special', { msds: e.target.value })}
                  placeholder="Material safety data: hazards, handling, storage, first aid…"
                />
              </Field>
            </fieldset>
          )}
        </Section>

        <Section n={5} icon="person-gear" title="Assignment" desc="Who is responsible for checking this product.">
          <Field label="Assigned Role">
            <Select
              value={f.assignedRole}
              onChange={(e) =>
                up({
                  assignedRole: e.target.value as Product['assignedRole'],
                  assignedUser: '',
                })
              }
            >
              <option value="qa">Quality / Check Assurance</option>
              <option value="lab">Laboratory</option>
              <option value="both">Both</option>
            </Select>
          </Field>
          <Field
            label="Assigned User"
            hint={`${assignable.length} eligible active user${assignable.length === 1 ? '' : 's'}`}
          >
            <Select value={f.assignedUser} onChange={(e) => up({ assignedUser: e.target.value })}>
              <option value="">All users in this role</option>
              {assignable.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                  {f.assignedRole === 'both' ? ` (${u.role === 'qa' ? 'QA' : 'Lab'})` : ''}
                </option>
              ))}
            </Select>
          </Field>
        </Section>

        <Section
          n={6}
          icon="shield-lock"
          title="Protection / Lock Settings"
          desc="Control who can read protected product information."
        >
          <div className="sm:col-span-2">
            <Alert kind="info" title="Protected product information requires authorization.">
              QA and Laboratory users must request and enter a one-time code approved by an Approver. Access lasts one
              hour. Too many wrong attempts logs the user out.
            </Alert>
          </div>
          <div className="divide-y divide-line rounded-lg border border-line px-4 sm:col-span-2">
            <Toggle
              checked={f.protect.enabled}
              onChange={(enabled) => prot({ enabled })}
              label="Enable Product Protection"
              desc="Hide details until the user is authorized"
            />
            <Toggle
              checked={f.protect.otp}
              onChange={(otp) => prot({ otp })}
              label="OTP Required"
              desc="Off: users unlock with the access code below instead"
            />
          </div>
          <Field
            label="Lock Code / Access Code"
            error={err('accessCode')}
            hint="6 digits. Used as the unlock code when OTP is not required."
          >
            <div className="flex gap-2">
              <Input
                value={f.protect.accessCode}
                onChange={(e) =>
                  prot({
                    accessCode: e.target.value.replace(/\D/g, '').slice(0, 6),
                  })
                }
                aria-invalid={!!err('accessCode')}
                disabled={!f.protect.enabled}
                inputMode="numeric"
                placeholder="000000"
                className="font-mono tracking-widest"
              />
              <Button
                type="button"
                variant="outline"
                icon="shuffle"
                disabled={!f.protect.enabled}
                onClick={() =>
                  prot({
                    accessCode: String(Math.floor(100000 + Math.random() * 900000)),
                  })
                }
              >
                Generate
              </Button>
            </div>
          </Field>
          <fieldset className="sm:col-span-2" disabled={!f.protect.enabled}>
            <legend className="mb-2 text-sm font-medium">Protected Information</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                'QA Information',
                'Laboratory Information',
                'Formulation Details',
                'Testing Results',
                'Product Documentation',
                'Product Images',
              ].map((k) => {
                const on = (f.protect.fields ?? []).includes(k);
                return (
                  <label
                    key={k}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm has-checked:border-brand has-checked:bg-tint/40 has-disabled:opacity-50"
                  >
                    <input
                      type="checkbox"
                      className="accent-brand"
                      checked={on}
                      onChange={() =>
                        prot({
                          fields: on
                            ? (f.protect.fields ?? []).filter((x) => x !== k)
                            : [...(f.protect.fields ?? []), k],
                        })
                      }
                    />
                    {k}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <Field label="Maximum OTP Attempts" error={err('maxAttempts')} hint="Default is 3">
            <Input
              type="number"
              min={1}
              max={5}
              value={f.protect.maxAttempts}
              disabled={!f.protect.enabled}
              aria-invalid={!!err('maxAttempts')}
              onChange={(e) => prot({ maxAttempts: Number(e.target.value) })}
            />
          </Field>
        </Section>

        <Section n={7} icon="toggles" title="Product Status" desc="Choose whether this product is available to teams.">
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
            {(
              [
                ['Active', 'Available to assigned users'],
                ['Inactive', 'Hidden from all dashboards'],
                ['Pending', 'Awaiting review or approval'],
              ] as const
            ).map(([s, d]) => (
              <label
                key={s}
                className={cx(
                  'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition focus-within:ring-2 focus-within:ring-brand-2',
                  f.status === s ? 'border-brand bg-tint/40' : 'border-line hover:bg-soft',
                )}
              >
                <input
                  type="radio"
                  name="status"
                  checked={f.status === s}
                  onChange={() => up({ status: s })}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-semibold">{s}</span>
                  <span className="text-xs text-muted">{d}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm text-muted sm:col-span-2">
            Status preview: <Badge status={f.status} />
          </div>
        </Section>

        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <Button variant="outline" onClick={() => navigate('/admin/products')}>
            Cancel
          </Button>
          {isNew && (
            <Button
              variant="secondary"
              icon="journal-text"
              disabled={busy}
              onClick={() => validate(true) && commit('Draft')}
            >
              Save as Draft
            </Button>
          )}
          <Button
            icon="check2-circle"
            loading={busy}
            onClick={() => {
              if (!validate(false)) return;
              if (isNew) commit();
              else setReview(true);
            }}
          >
            {isNew ? 'Save Product' : 'Save Changes'}
          </Button>
        </div>
      </div>

      <Modal
        open={review}
        onClose={() => setReview(false)}
        title="Review Changes"
        icon="card-checklist"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setReview(false)}>
              Keep editing
            </Button>
            <Button
              icon="check2-circle"
              disabled={!changes.length}
              onClick={() => {
                setReview(false);
                commit();
              }}
            >
              Confirm and save
            </Button>
          </>
        }
      >
        {changes.length === 0 ? (
          <p className="text-sm text-muted">You have not changed anything yet.</p>
        ) : (
          <div className="max-h-[50vh] overflow-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-soft text-xs uppercase text-muted">
                <tr>
                  <th className="px-3 py-2">Field</th>
                  <th className="px-3 py-2">Before</th>
                  <th className="px-3 py-2">After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {changes.map(([k, a, b]) => (
                  <tr key={k}>
                    <td className="px-3 py-2 font-medium">{k}</td>
                    <td className="px-3 py-2 text-muted line-through decoration-danger/50">{a}</td>
                    <td className="px-3 py-2 text-okt">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </>
  );
}
