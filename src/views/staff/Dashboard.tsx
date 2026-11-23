import { useState, type FormEvent } from 'react';
import { useNow } from '@/hooks/useNow';
import { Badge, Button, Card, CardHead, Empty, I, Mono, PageHeader } from '@/components/ui';
import { useStaff } from '@/hooks/useStaff';
import { ROLE_LABEL } from '@/lib/types';

// The last search, so coming back from a product shows the same results. Per browser tab only.
const KEY = 'opc-staff-search';
const loadSearch = (): { code: string; brand: string } | null => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};

export default function StaffDashboard() {
  const t = useStaff();
  const now = useNow();
  const [code, setCode] = useState(() => loadSearch()?.code ?? '');
  const [brand, setBrand] = useState(() => loadSearch()?.brand ?? '');
  // What was last searched for; nothing is listed until the first search.
  const [query, setQuery] = useState(loadSearch);
  const [err, setErr] = useState('');
  const results = query ? t.search(query.code, query.brand) : [];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() && !brand) return setErr('Enter a product code or choose a brand.');
    setErr('');
    const q = { code: code.trim(), brand };
    setQuery(q);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(q));
    } catch {}
  };
  const clear = () => {
    setCode('');
    setBrand('');
    setQuery(null);
    setErr('');
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
  };
  return (
    <>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-brand-2">
        <I n={t.role === 'qa' ? 'clipboard-check' : 'flask'} />
        {ROLE_LABEL[t.role]} workspace
      </div>
      <PageHeader
        title={`Good day, ${t.user!.name.split(' ')[0]}`}
        sub={
          t.role === 'qa'
            ? 'Review product quality and complete your assigned assurance checks.'
            : 'Access assigned formulations and record your laboratory findings.'
        }
      />
      <form
        onSubmit={submit}
        role="search"
        aria-label="Find a product"
        // Same dark green as the side menu, so the search band reads as part of the app.
        className="mt-8 rounded-xl bg-side p-4 shadow-sm ring-1 ring-black/5 sm:p-5 dark:bg-card dark:shadow-none dark:ring-line"
      >
        <div className="flex flex-col gap-3 md:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Product code</span>
            <I n="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setErr('');
              }}
              placeholder={t.role === 'qa' ? 'Enter the product code, e.g. FP1224-N' : 'Enter the product or formulation code'}
              className="h-12 w-full rounded-lg border-0 bg-white pl-11 pr-4 text-[15px] text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-4 focus:ring-brand-2/60"
            />
          </label>
          <label className="relative md:w-80">
            <span className="sr-only">Brand or category</span>
            <I n="tag" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
            <select
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value);
                setErr('');
              }}
              className="h-12 w-full appearance-none rounded-lg border-0 bg-white pl-11 pr-10 text-[15px] text-slate-900 focus:outline-none focus:ring-4 focus:ring-brand-2/60"
            >
              <option value="">Any brand or category</option>
              {t.settings.categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <I n="chevron-down" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-500" />
          </label>
          <button
            type="submit"
            className="flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-2 px-8 text-base font-semibold text-side transition hover:brightness-110 focus:outline-none focus:ring-4 focus:ring-white/40"
          >
            <I n="search" />
            Search
          </button>
        </div>
        {err && (
          <p role="alert" className="mt-3 text-sm font-medium text-amber-200">
            {err}
          </p>
        )}
      </form>
      <div className="mt-8">
        <CardHead
          title={query ? `Results (${results.length})` : t.role === 'qa' ? 'Find a product' : 'Find a formulation'}
          sub={
            query
              ? [query.code && `Code "${query.code}"`, query.brand && `Brand ${query.brand}`].filter(Boolean).join(' · ')
              : 'Products are shown only after you search by the exact product code or by brand.'
          }
          action={
            query && (
              <Button variant="ghost" icon="x-lg" onClick={clear}>
                Clear search
              </Button>
            )
          }
        />
      </div>
      {!query && (
        <Empty
          icon="search"
          title="Search to see products"
        />
      )}
      {query && !results.length && (
        <Empty
          icon="search"
          title="No matching product"
          desc="Check the code is complete and correct, or try another brand. Only products assigned to you can be found."
        />
      )}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {results.map((p) => {
          const req = t.myRequest(p.id);
          const isLocked = !t.canAccess(p);
          const left = Math.max(0, Math.floor((t.unlockExpiry(p.id) - now) / 1000));
          return (
            // Text only: the image shows once access is approved and the code entered.
            <Card key={p.id} pad={false} className="overflow-hidden">
              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <Mono>{p.code}</Mono>
                  <Badge status={isLocked ? 'Locked' : 'Unlocked'} />
                </div>
                <CardHead title={p.name} sub={p.category} />
                {p.sheet?.itemCode && (
                  <div className="text-xs text-muted">
                    Item Code <Mono>{p.sheet.itemCode}</Mono>
                  </div>
                )}
                {left > 0 && (
                  <div className="flex items-center gap-2 text-xs text-okt">
                    <I n="clock" /> Access expires in {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
                  </div>
                )}
                {isLocked && req?.status === 'Pending' && <Badge status="Pending" label="Access request pending" />}
                <div className="flex gap-2 border-t border-line pt-4">
                  <Button
                    variant={isLocked ? 'outline' : 'primary'}
                    className="flex-1"
                    icon={isLocked ? 'lock' : 'arrow-up-right'}
                    onClick={() => t.open(p)}
                  >
                    {isLocked
                      ? req?.status === 'Approved' && !req.used
                        ? 'Enter access code'
                        : req?.status === 'Pending'
                          ? 'View request'
                          : 'Request access'
                      : 'Open product'}
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <div className="mt-6 flex items-center gap-2 text-xs text-muted">
        <I n="shield-lock" /> Product images and full details require an approved request and a one-time code. Access
        expires after one hour.
      </div>
    </>
  );
}
