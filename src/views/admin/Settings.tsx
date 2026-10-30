import { useState, type ReactNode } from 'react';
import { useStore } from '@/lib/store';
import type { Settings as S, ThemeMode } from '@/lib/types';
import {
  Button,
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
          <Field label="Watermark Text">
            <Input
              value={s.watermarkText}
              onChange={(e) => up({ watermarkText: e.target.value })}
              disabled={!s.watermark}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Position">
              <Select
                value={s.watermarkPosition}
                disabled={!s.watermark}
                onChange={(e) => up({ watermarkPosition: e.target.value as S['watermarkPosition'] })}
              >
                <option value="diagonal">Diagonal repeat</option>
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

function PreviewMark({ s }: { s: S }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Preview</p>
      <div className="relative">
        <ProductImage
          src="https://images.unsplash.com/photo-1611273426858-450d8e3c9fce?w=600&h=300&fit=crop&auto=format"
          alt="Watermark preview"
          className="h-32 rounded-lg"
        />
        {s.watermark && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg" aria-hidden="true">
            {s.watermarkPosition === 'diagonal' &&
              [22, 55, 88].map((t) => (
                <span
                  key={t}
                  className="absolute left-1/2 whitespace-nowrap font-mono text-[10px] font-bold text-white [text-shadow:0_1px_3px_rgba(0,0,0,.6)]"
                  style={{
                    top: `${t}%`,
                    opacity: s.watermarkOpacity / 100,
                    transform: 'translate(-50%,-50%) rotate(-28deg)',
                  }}
                >
                  {s.watermarkText}
                </span>
              ))}
            {s.watermarkPosition === 'center' && (
              <span
                className="absolute left-1/2 top-1/2 w-4/5 -translate-x-1/2 -translate-y-1/2 text-center font-mono text-xs font-bold text-white [text-shadow:0_1px_3px_rgba(0,0,0,.6)]"
                style={{ opacity: s.watermarkOpacity / 100 }}
              >
                {s.watermarkText}
              </span>
            )}
            {s.watermarkPosition === 'bottom' && (
              <span
                className="absolute inset-x-0 bottom-0 bg-black/40 py-1 text-center font-mono text-[10px] font-bold text-white"
                style={{ opacity: Math.max(s.watermarkOpacity / 100, 0.5) }}
              >
                {s.watermarkText}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
