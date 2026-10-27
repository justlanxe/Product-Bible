import { useMemo, useState, type ReactNode } from 'react';
import { navigate, now, useStore } from '@/lib/store';
import HotspotEditor from '@/components/PartEditor';
import { Alert, Badge, Button, Card, Field, I, Input, Modal, PageHeader, Select, Textarea, Toggle, cx } from '@/components/ui';
import type { Product, ProductStatus } from '@/lib/types';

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

  const up = (patch: Partial<Product>) => setF((x) => ({ ...x, ...patch }));
  const qa = (k: keyof Product['qa'], v: string) => setF((x) => ({ ...x, qa: { ...x.qa, [k]: v } }));
  const lab = (k: keyof Product['lab'], v: string) => setF((x) => ({ ...x, lab: { ...x.lab, [k]: v } }));
  const prot = (patch: Partial<Product['protect']>) => setF((x) => ({ ...x, protect: { ...x.protect, ...patch } }));

  const assignable = useMemo(
    () =>
      users.filter(
        (u) => u.active && !u.archived && (f.assignedRole === 'both' ? u.role !== 'admin' : u.role === f.assignedRole),
      ),
    [users, f.assignedRole],
  );

  const changes = useMemo(() => {
    if (!existing) return [];
    const out: [string, string, string][] = [];
    const cmp = (label: string, a: unknown, b: unknown) =>
      String(a) !== String(b) && out.push([label, String(a) || '—', String(b) || '—']);
    cmp('Product name', existing.name, f.name);
    cmp('Product code', existing.code, f.code);
    cmp('Category', existing.category, f.category);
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
    // Hotspot edits must count as a change, or the review dialog has nothing to confirm.
    const before = existing.hotspots ?? [];
    const after = f.hotspots ?? [];
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      const count = (n: number) => `${n} part${n === 1 ? '' : 's'}`;
      out.push([
        'Image hotspots',
        count(before.length),
        before.length === after.length ? `${count(after.length)} (edited)` : count(after.length),
      ]);
    }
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
    if (!f.code.trim()) e.code = 'Enter a unique product code.';
    else if (products.some((p) => p.code.toLowerCase() === f.code.trim().toLowerCase() && p.id !== f.id))
      e.code = 'This product code is already in use.';
    if (!draft) {
      if (!f.category) e.category = 'Choose a category.';
      if (f.protect.enabled && !/^\d{6}$/.test(f.protect.accessCode))
        e.accessCode = 'Access code must be exactly 6 digits.';
      if (f.protect.maxAttempts < 1 || f.protect.maxAttempts > 5) e.maxAttempts = 'Choose between 1 and 5 attempts.';
    }
    setErrs(e);
    if (Object.keys(e).length) {
      toast('error', 'Product could not be saved. Please fix the highlighted fields.');
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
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
          name: f.name.trim(),
          status: status ?? f.status,
          updated: now().date,
          updatedBy: user!.name,
        },
        isNew,
      );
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
          <Field label="Product Code" required error={err('code')}>
            <Input
              value={f.code}
              onChange={(e) => up({ code: e.target.value.toUpperCase() })}
              aria-invalid={!!err('code')}
              placeholder="OPC-GAS-095"
              className="font-mono"
            />
          </Field>
          <Field label="Product Category" required error={err('category')}>
            <Select
              value={f.category}
              onChange={(e) => up({ category: e.target.value })}
              aria-invalid={!!err('category')}
            >
              <option value="">Select a category</option>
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
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium">Product Image &amp; Parts</span>
            <HotspotEditor
              image={f.image}
              onImage={(image) => up({ image })}
              hotspots={f.hotspots ?? []}
              onChange={(hotspots) => up({ hotspots })}
            />
          </div>
        </Section>

        <Section
          n={2}
          icon="clipboard-check"
          title="Product Description for Quality Assurance"
          desc="Visible to Quality / Check Assurance users only."
          tag={{ label: 'QA workflow', cls: 'border-l-brand-2' }}
        >
          <Field label="QA Product Description" className="sm:col-span-2">
            <Textarea value={f.qa.description} onChange={(e) => qa('description', e.target.value)} />
          </Field>
          <Field label="Quality Specifications">
            <Textarea
              value={f.qa.specs}
              onChange={(e) => qa('specs', e.target.value)}
              placeholder="One specification per line"
            />
          </Field>
          <Field label="Quality Checking Parameters" hint="One parameter per line. These become the QA checking form.">
            <Textarea
              value={f.qa.parameters}
              onChange={(e) => qa('parameters', e.target.value)}
              placeholder={'Appearance\nColour\nDensity @ 15°C'}
            />
          </Field>
          <Field label="Required Inspection Details">
            <Textarea value={f.qa.inspection} onChange={(e) => qa('inspection', e.target.value)} />
          </Field>
          <Field label="QA Instructions / Remarks">
            <Textarea value={f.qa.remarks} onChange={(e) => qa('remarks', e.target.value)} />
          </Field>
        </Section>

        <Section
          n={3}
          icon="flask"
          title="Product Description for Laboratory"
          desc="Visible to Laboratory users only."
          tag={{ label: 'Laboratory workflow', cls: 'border-l-accent' }}
        >
          <Field label="Laboratory Product Description" className="sm:col-span-2">
            <Textarea value={f.lab.description} onChange={(e) => lab('description', e.target.value)} />
          </Field>
          <Field label="Formulation Information">
            <Textarea value={f.lab.formulation} onChange={(e) => lab('formulation', e.target.value)} />
          </Field>
          <Field label="Laboratory Specifications">
            <Textarea value={f.lab.specs} onChange={(e) => lab('specs', e.target.value)} />
          </Field>
          <Field
            label="Testing Parameters"
            hint="One per line as: Parameter | Required range | Unit"
            className="sm:col-span-2"
          >
            <Textarea
              rows={4}
              className="font-mono text-xs"
              value={f.lab.testing}
              onChange={(e) => lab('testing', e.target.value)}
              placeholder="Density @ 15°C | 720–775 | kg/m³"
            />
          </Field>
          <Field label="Required Laboratory Details">
            <Textarea value={f.lab.details} onChange={(e) => lab('details', e.target.value)} />
          </Field>
          <Field label="Laboratory Instructions / Remarks">
            <Textarea value={f.lab.remarks} onChange={(e) => lab('remarks', e.target.value)} />
          </Field>
        </Section>

        <Section n={4} icon="person-gear" title="Assignment" desc="Who is responsible for checking this product.">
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
          n={5}
          icon="shield-lock"
          title="Protection / Lock Settings"
          desc="Control who can read protected product information."
        >
          <div className="sm:col-span-2">
            <Alert kind="info" title="Protected product information requires authorization.">
              QA and Laboratory users must request and enter a one-time code approved by a Super Admin. Access lasts one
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
              onChange={(e) => prot({ maxAttempts: Number(e.target.value) })}
            />
          </Field>
        </Section>

        <Section n={6} icon="toggles" title="Product Status" desc="Choose whether this product is available to teams.">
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
