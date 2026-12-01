import { useState, type ReactNode } from 'react';
import { useStore } from '@/lib/store';
import type { Settings as S, ThemeMode } from '@/lib/types';
import { shrinkImage } from '@/utils/image';
import { accessMinutes, durationLabel } from '@/utils/helpers';
import {
  Button,
  DEFAULT_WATERMARK,
  Card,
  CardHead,
  Field,
  I,
  Input,
  PageHeader,
  ProductImage,
  Select,
  Textarea,
  Toggle,
  cx,
} from '@/components/ui';
import { DEFAULT_WATERMARK_TEXT } from '@/utils/watermark';

// Keeps blank lines while typing; save() drops them.
const lines = (v: string) => v.split('\n');
const clean = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean);

const Group = ({ title, icon, children }: { title: string; icon: string; children: ReactNode }) => (
  <Card>
    <CardHead title={title} icon={icon} />
    <div className="space-y-4">{children}</div>
  </Card>
);

export default function Settings() {
  const { settings, setSettings, theme, setTheme, toast, log, user } = useStore();
  const [s, setS] = useState<S>(settings);
  const up = (p: Partial<S>) => setS((x) => ({ ...x, ...p }));
  const dirty = JSON.stringify(s) !== JSON.stringify(settings);
  const save = () => {
    const saved = { ...s, categories: clean(s.categories), hotspotCategories: clean(s.hotspotCategories) };
    setSettings(saved);
    setS(saved);
    log({
      user: user!.name,
      role: 'admin',
      action: 'Update',
      module: 'Settings',
      description: 'Super Admin updated system settings.',
      status: 'Success',
    });
    toast('success', 'Settings successfully saved.');
  };
  return (
    <>
      <PageHeader
        title="System Settings"
        sub="Security, watermark, notifications and appearance."
        crumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'System Settings' }]}
        actions={
          <>
            <Button variant="outline" disabled={!dirty} onClick={() => setS(settings)}>
              Discard
            </Button>
            <Button icon="check2" disabled={!dirty} onClick={save}>
              Save Settings
            </Button>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Group title="Security" icon="shield-lock">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Maximum OTP Attempts" hint="Three failed attempts automatically log the user out.">
              <Input type="number" value={3} readOnly disabled />
            </Field>
            <Field label="OTP Expiration" hint="Minutes before an approved code expires">
              <Select value={s.otpExpiryMinutes} onChange={(e) => up({ otpExpiryMinutes: Number(e.target.value) })}>
                {[5, 10, 15, 30].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Product Access Duration"
              hint={`Minutes a product or protected part stays open after its code is entered (5–1440). Now: ${durationLabel(accessMinutes(s))}.`}
            >
              <Input
                type="number"
                min={5}
                max={1440}
                step={5}
                value={s.accessMinutes ?? 60}
                onChange={(e) => up({ accessMinutes: Number(e.target.value) })}
                onBlur={() => up({ accessMinutes: accessMinutes(s) })}
              />
            </Field>
            <Field label="Minimum Password Length">
              <Input
                type="number"
                min={6}
                max={32}
                value={s.minPassword}
                onChange={(e) => up({ minPassword: Number(e.target.value) })}
              />
            </Field>
          </div>
          <div className="rounded-lg border border-line px-4">
            <Toggle
              checked={s.requireSymbol}
              onChange={(v) => up({ requireSymbol: v })}
              label="Password policy: require a symbol"
              desc="Also requires upper case, lower case and a number"
            />
          </div>
        </Group>

        <Group title="Watermark" icon="droplet-half">
          <Toggle
            checked={s.watermark}
            onChange={(v) => up({ watermark: v })}
            label="Enable watermark"
            desc="Shown on product images for QA and Laboratory users"
          />
          <Field label="Watermark Type">
            <div role="radiogroup" aria-label="Watermark type" className="grid grid-cols-2 gap-2">
              {(
                [
                  ['text', 'Text', 'fonts'],
                  ['image', 'Image (logo)', 'image'],
                ] as const
              ).map(([k, label, icon]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={(s.watermarkKind ?? 'text') === k}
                  disabled={!s.watermark}
                  onClick={() => up({ watermarkKind: k })}
                  className={cx(
                    'flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50',
                    (s.watermarkKind ?? 'text') === k ? 'border-brand bg-tint/40 text-okt' : 'border-line hover:bg-soft',
                  )}
                >
                  <I n={icon} />
                  {label}
                </button>
              ))}
            </div>
          </Field>
          {(s.watermarkKind ?? 'text') === 'text' ? (
            <Field
              label="Watermark Text"
              hint="Left empty, it shows “CONFIDENTIAL”. You can also use {name}, {role}, {date} and {time}."
            >
              <Input
                value={s.watermarkText}
                placeholder={DEFAULT_WATERMARK_TEXT}
                onChange={(e) => up({ watermarkText: e.target.value })}
                disabled={!s.watermark}
              />
            </Field>
          ) : (
            <Field
              label="Watermark Image"
              hint="A PNG with a transparent background works best. Without an upload, the Oracle Petroleum logo is used."
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid size-16 shrink-0 place-items-center rounded-lg border border-line bg-[repeating-conic-gradient(#e5e7eb_0%_25%,#fff_0%_50%)] bg-size-[12px_12px] p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a data URL or the bundled logo */}
                  <img src={s.watermarkImage || DEFAULT_WATERMARK} alt="Watermark image" className="max-h-full max-w-full" />
                </span>
                <label
                  className={cx(
                    'inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3.5 py-2 text-sm font-semibold hover:bg-soft',
                    !s.watermark && 'pointer-events-none opacity-50',
                  )}
                >
                  <I n="upload" />
                  Upload image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="sr-only"
                    disabled={!s.watermark}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        // Small and see-through: it is drawn over every product image.
                        up({ watermarkImage: await shrinkImage(file, 400, true) });
                      } catch (err) {
                        toast('error', (err as Error).message);
                      }
                    }}
                  />
                </label>
                {s.watermarkImage && (
                  <Button variant="ghost" icon="arrow-counterclockwise" onClick={() => up({ watermarkImage: '' })}>
                    Use Oracle Petroleum logo
                  </Button>
                )}
              </div>
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Position">
              <Select
                value={s.watermarkPosition}
                disabled={!s.watermark}
                onChange={(e) => up({ watermarkPosition: e.target.value as S['watermarkPosition'] })}
              >
                <option value="diagonal">{s.watermarkKind === 'image' ? 'Repeat pattern' : 'Diagonal repeat'}</option>
                <option value="center">Centered</option>
                <option value="bottom">Bottom banner</option>
              </Select>
            </Field>
            <Field label={`Opacity: ${s.watermarkOpacity}%`}>
              <input
                type="range"
                min={10}
                max={80}
                value={s.watermarkOpacity}
                disabled={!s.watermark}
                onChange={(e) => up({ watermarkOpacity: Number(e.target.value) })}
                className="mt-2 w-full"
              />
            </Field>
          </div>
          <Toggle
            checked={s.watermarkStamp !== false}
            onChange={(v) => up({ watermarkStamp: v })}
            label="Show viewer details"
            desc="A small line with the viewer's name, role, date and time in a corner of each image"
          />
          <Toggle
            checked={!!s.watermarkLens}
            onChange={(v) => up({ watermarkLens: v })}
            label="Blurred image, hover to preview"
            desc="Images show blurred; a sharp, zoomed circle follows the mouse (or finger on phones)"
          />
          <PreviewMark s={s} />
        </Group>

        <Group title="Notifications" icon="bell">
          <div className="divide-y divide-line rounded-lg border border-line px-4">
            <Toggle
              checked={s.nOtp}
              onChange={(v) => up({ nOtp: v })}
              label="OTP notifications"
              desc="New requests and lockouts"
            />
            <Toggle
              checked={s.nAssign}
              onChange={(v) => up({ nAssign: v })}
              label="Assignment notifications"
              desc="When a product is assigned or updated"
            />
            <Toggle
              checked={s.nVerify}
              onChange={(v) => up({ nVerify: v })}
              label="Verification notifications"
              desc="When QA or Laboratory submit a result"
            />
            <Toggle
              checked={s.nSystem}
              onChange={(v) => up({ nSystem: v })}
              label="System notifications"
              desc="Backups, maintenance and updates"
            />
          </div>
        </Group>

        <Group title="Appearance" icon="palette">
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ['light', 'Light Mode', 'sun'],
                ['dark', 'Dark Mode', 'moon-stars'],
                ['system', 'System Default', 'display'],
              ] as [ThemeMode, string, string][]
            ).map(([k, l, ic]) => (
              <button
                key={k}
                onClick={() => setTheme(k)}
                aria-pressed={theme === k}
                className={cx(
                  'flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-semibold transition',
                  theme === k ? 'border-brand bg-tint/40 text-okt' : 'border-line hover:bg-soft',
                )}
              >
                <I n={ic} className="text-xl" />
                {l}
                {theme === k && <I n="check-circle-fill" className="text-brand" />}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">Saved on this device. Each person can pick their own theme from the top bar.</p>
        </Group>

        <Group title="Brands & Categories" icon="tags">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Product Brands" hint="One per line. Used in product forms and filters.">
              <Textarea
                rows={6}
                value={s.categories.join('\n')}
                onChange={(e) => up({ categories: lines(e.target.value) })}
              />
            </Field>
            <Field label="Hotspot Categories" hint="One per line. Used when adding image hotspots.">
              <Textarea
                rows={6}
                value={s.hotspotCategories.join('\n')}
                onChange={(e) => up({ hotspotCategories: lines(e.target.value) })}
              />
            </Field>
          </div>
        </Group>

        <Group title="System Information" icon="info-circle">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="System Name" className="sm:col-span-2">
              <Input value={s.systemName} onChange={(e) => up({ systemName: e.target.value })} />
            </Field>
            <Field label="Company Name">
              <Input value={s.companyName} onChange={(e) => up({ companyName: e.target.value })} />
            </Field>
            <Field label="System Version">
              <Input value="2.4.0" readOnly disabled />
            </Field>
            <Field label="System Status">
              <div className="flex h-11 items-center">
                <span className="inline-flex items-center gap-2 rounded-full bg-tint px-3 py-1 text-sm font-semibold text-okt">
                  <I n="check-circle-fill" />
                  Operational
                </span>
              </div>
            </Field>
          </div>
        </Group>
      </div>
    </>
  );
}

// The settings being edited, drawn over a sample image as product images will show them.
function PreviewMark({ s }: { s: S }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Preview</p>
      <div className="relative overflow-hidden rounded-lg">
        <ProductImage
          src="https://images.unsplash.com/photo-1611273426858-450d8e3c9fce?w=600&h=300&fit=crop&auto=format"
          alt="Watermark preview"
          className="h-40 rounded-lg"
          watermark
          mark={s}
        />
      </div>
    </div>
  );
}
