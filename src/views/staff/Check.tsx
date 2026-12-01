import { useState } from 'react';
import { navigate, useProductMedia } from '@/lib/store';
import { useNow } from '@/hooks/useNow';
import { parseLines, type Verdict, type Verification } from '@/lib/types';
import {
  Alert,
  Button,
  Card,
  CardHead,
  Confirm,
  Empty,
  Field,
  I,
  Input,
  PageHeader,
  ProductImage,
  Textarea,
  cx,
} from '@/components/ui';
import { formulation, useStaff } from '@/hooks/useStaff';

const VERDICTS: { v: Verdict; icon: string; tone: string }[] = [
  { v: 'Passed', icon: 'check-circle-fill', tone: 'text-okt' },
  { v: 'Failed', icon: 'x-circle-fill', tone: 'text-danger' },
  { v: 'Needs Revision', icon: 'arrow-repeat', tone: 'text-warn' },
];

const newId = () => `v-${Date.now().toString(36)}`;

export default function Check({ id }: { id: string }) {
  const s = useStaff();
  const { role, products, L, draft, done, saveVerification, toast, user, submitted } = s;
  const p = products.find((x) => x.id === id);
  useProductMedia(p);
  const existing = p ? draft(p) : undefined;
  const base = p
    ? role === 'qa'
      ? parseLines(p.qa.parameters).map((x) => ({
          parameter: x,
          range: '',
          unit: '',
        }))
      : parseLines(p.lab.testing).map((l) => {
          const [a, b = '', c = ''] = l.split('|').map((x) => x.trim());
          return { parameter: a, range: b, unit: c };
        })
    : [];
  const [rows, setRows] = useState(() =>
    base.map((b) => {
      const e = existing?.entries.find((x) => x.parameter === b.parameter);
      return {
        ...b,
        actual: e?.actual ?? '',
        remarks: e?.remarks ?? '',
        result: e?.result ?? '',
      };
    }),
  );
  const [verdict, setVerdict] = useState<Verdict | ''>(existing?.result ?? '');
  const [remarks, setRemarks] = useState(existing?.remarks ?? '');
  const [file, setFile] = useState('');
  const [errs, setErrs] = useState(false);
  const [ask, setAsk] = useState(false);
  const now = useNow();

  if (!p)
    return (
      <Card>
        <Empty
          icon="box-seam"
          title="No products found."
          action={
            <Button variant="outline" onClick={() => navigate(`/${role}`)}>
              Back
            </Button>
          }
        />
      </Card>
    );
  if (!s.mine.some((item) => item.id === p.id))
    return <Empty icon="shield-lock" title="This item is not assigned to your role." />;
  if (!s.canAccess(p) || s.unlockExpiry(p.id) <= now)
    return (
      <Card>
        <Empty
          icon="lock-fill"
          title={s.unlockExpiry(p.id) ? 'Access Expired' : 'Check verification required'}
          desc="Verify a one-time code before starting or continuing this check."
          action={<Button onClick={() => navigate(`/${role}/access/${p.id}?next=check`)}>Request Access</Button>}
        />
      </Card>
    );
  const already = done(p);
  const upd = (i: number, patch: Partial<(typeof rows)[number]>) =>
    setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const build = (status: 'Draft' | 'Submitted'): Verification => ({
    id: existing?.id ?? newId(),
    productId: p.id,
    userId: user!.id,
    role,
    date: new Date().toISOString().slice(0, 10),
    result: (verdict || 'Needs Revision') as Verdict,
    remarks,
    status,
    archived: false,
    entries: rows.map((r) => ({
      parameter: r.parameter,
      range: r.range,
      actual: r.actual,
      unit: r.unit,
      remarks: r.remarks,
      result: r.result,
    })),
  });
  const saveDraft = () => {
    saveVerification(build('Draft'));
    toast('success', 'Draft saved.');
  };
  const valid = !!verdict && rows.every((r) => r.actual.trim());
  const trySubmit = () => {
    if (!valid) {
      setErrs(true);
      toast('error', 'Complete all fields and choose a result before submitting.');
      return;
    }
    setAsk(true);
  };
  const submit = () => {
    saveVerification(build('Submitted'));
    toast(
      'success',
      role === 'qa' ? 'Verification successfully submitted.' : 'Formulation result successfully submitted.',
    );
    navigate(`/${role}/history`);
  };
  const bad = (v: string) => errs && !v.trim();

  return (
    <>
      <PageHeader
        title={L.check}
        sub={`${role === 'qa' ? p.name : formulation(p)} · ${p.code}`}
        crumbs={[
          { label: 'Dashboard', to: `/${role}` },
          { label: L.check, to: `/${role}/check` },
          { label: role === 'qa' ? p.name : formulation(p) },
        ]}
        actions={
          <Button variant="outline" icon="eye" onClick={() => navigate(`/${role}/product/${p.id}`)}>
            View details
          </Button>
        }
      />
      {existing && (
        <div className="mb-4">
          <Alert kind="info" title="Draft restored">
            Continuing from your saved draft.
          </Alert>
        </div>
      )}
      {already && (
        <div className="mb-4">
          <Alert kind="warning" title="Already submitted">
            You have submitted a result for this item. Submitting again creates a new record.
          </Alert>
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
        <Card pad={false} className="h-fit overflow-hidden">
          <ProductImage src={p.image} alt={p.name} watermark pending={!p.mediaLoaded} className="aspect-[4/3] w-full" />
          <div className="p-5 text-sm text-muted">{(role === 'qa' ? p.qa : p.lab).description}</div>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHead
              title={role === 'qa' ? 'Inspection Parameters' : 'Laboratory Results'}
              icon={role === 'qa' ? 'check2-square' : 'beaker'}
            />
            {rows.length === 0 ? (
              <Empty
                icon="list-check"
                title="No parameters listed for this item."
                desc="Choose the verdict below and describe what you checked in the remarks."
              />
            ) : role === 'qa' ? (
              <div className="space-y-4">
                {rows.map((r, i) => (
                  <fieldset key={r.parameter} className="rounded-lg border border-line p-4">
                    <legend className="px-1 text-sm font-semibold">{r.parameter}</legend>
                    <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                      <Field label="Inspection input" error={bad(r.actual) ? 'Required' : undefined}>
                        <Input
                          value={r.actual}
                          onChange={(e) => upd(i, { actual: e.target.value })}
                          placeholder="Observed value"
                        />
                      </Field>
                      <Field label="Result">
                        <select
                          value={r.result}
                          onChange={(e) => upd(i, { result: e.target.value })}
                          className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-sm focus:border-brand-2 focus:outline-none focus:ring-2 focus:ring-brand-2/30"
                        >
                          <option value="">Select</option>
                          <option>Pass</option>
                          <option>Fail</option>
                        </select>
                      </Field>
                    </div>
                  </fieldset>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-soft text-xs uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-3 py-2.5">Parameter</th>
                      <th className="px-3 py-2.5">Required Range</th>
                      <th className="px-3 py-2.5">Actual Result</th>
                      <th className="px-3 py-2.5">Unit</th>
                      <th className="px-3 py-2.5">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((r, i) => (
                      <tr key={r.parameter}>
                        <td className="px-3 py-2 font-medium">{r.parameter}</td>
                        <td className="px-3 py-2 font-mono text-xs text-muted">{r.range || '—'}</td>
                        <td className="px-3 py-2">
                          <Input
                            aria-label={`Actual result for ${r.parameter}`}
                            value={r.actual}
                            aria-invalid={bad(r.actual)}
                            className={cx('!w-28', bad(r.actual) && '!border-danger')}
                            onChange={(e) => upd(i, { actual: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2 text-muted">{r.unit || '—'}</td>
                        <td className="px-3 py-2">
                          <Input
                            aria-label={`Remarks for ${r.parameter}`}
                            value={r.remarks}
                            onChange={(e) => upd(i, { remarks: e.target.value })}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <CardHead title="Verdict" icon="patch-check" />
            <div role="radiogroup" aria-label="Verdict" className="grid gap-3 sm:grid-cols-3">
              {VERDICTS.map((o) => (
                <button
                  key={o.v}
                  role="radio"
                  aria-checked={verdict === o.v}
                  onClick={() => setVerdict(o.v)}
                  className={cx(
                    'flex items-center gap-2.5 rounded-xl border p-3.5 text-left text-sm font-semibold transition',
                    verdict === o.v ? 'border-brand bg-tint/40' : 'border-line hover:bg-soft',
                    errs && !verdict && 'border-danger',
                  )}
                >
                  <I
                    n={verdict === o.v ? o.icon : 'circle'}
                    className={cx('text-lg', verdict === o.v ? o.tone : 'text-muted')}
                  />
                  {o.v}
                </button>
              ))}
            </div>
            {errs && !verdict && (
              <p className="mt-2 text-sm text-danger" role="alert">
                Please choose a result.
              </p>
            )}
            <div className="mt-5 space-y-4">
              <Field label="Remarks">
                <Textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Observations, deviations or follow-up actions"
                />
              </Field>
              <Field label="Attachment (optional)" hint="Photo or report, image files only">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFile(e.target.files?.[0]?.name ?? '')}
                  className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-soft file:px-3 file:py-2 file:font-semibold"
                />
                {file && (
                  <span className="mt-1 block text-xs text-muted">
                    <I n="paperclip" /> {file}
                  </span>
                )}
              </Field>
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-line pt-5">
              <Button variant="outline" icon="save" onClick={saveDraft}>
                Save Draft
              </Button>
              <Button icon="send-check" onClick={trySubmit}>
                {L.submit}
              </Button>
            </div>
          </Card>
        </div>
      </div>
      <Confirm
        open={ask}
        onClose={() => setAsk(false)}
        onConfirm={submit}
        title="Submit?"
        message="Are you sure you want to submit this verification?"
        confirmLabel="Submit"
      />
      <span hidden>{submitted.length}</span>
    </>
  );
}
