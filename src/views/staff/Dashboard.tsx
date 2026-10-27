import { useEffect, useState } from 'react';
import { Badge, Button, Card, CardHead, Empty, I, Mono, PageHeader, ProductImage, Stat } from '@/components/ui';
import { useStaff } from '@/hooks/useStaff';
import { ROLE_LABEL } from '@/lib/types';

export default function StaffDashboard() {
  const t = useStaff();
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const locked = t.mine.filter((p) => !t.canAccess(p));
  const pending = t.otp.filter((r) => r.userId === t.user?.id && r.status === 'Pending');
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
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon="box-seam" label="Available Products" value={t.mine.length} />
        <Stat icon="lock" label="Locked Products" value={locked.length} tone="warn" />
        <Stat
          icon="unlock"
          label="Unlocked Products"
          value={t.mine.filter((p) => p.protect.enabled && t.canAccess(p)).length}
        />
        <Stat icon="hourglass-split" label="Pending Requests" value={pending.length} tone="warn" />
      </div>
      <div className="mt-8">
        <CardHead
          title={t.role === 'qa' ? 'Products & formulations' : 'Laboratory formulations'}
          sub="Only items assigned to your role are shown."
        />
      </div>
      {!t.mine.length && <Empty title="No products assigned" icon="box-seam" />}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {t.mine.map((p) => {
          const req = t.myRequest(p.id);
          const isLocked = !t.canAccess(p);
          const left = Math.max(0, Math.floor((t.unlockExpiry(p.id) - Date.now()) / 1000));
          return (
            <Card key={p.id} pad={false} className="overflow-hidden">
              <ProductImage src={p.image} alt={p.name} watermark className="h-40 w-full" />
              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <Mono>{p.code}</Mono>
                  <Badge status={isLocked ? 'Locked' : p.protect.enabled ? 'Unlocked' : 'Available'} />
                </div>
                <CardHead title={p.name} sub={p.category} />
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
                  {!isLocked && (
                    <Button variant="outline" icon="clipboard-check" onClick={() => t.open(p, 'check')}>
                      Start check
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <div className="mt-6 flex items-center gap-2 text-xs text-muted">
        <I n="shield-lock" /> Protected information requires approval and a one-time code. Access expires after one
        hour.
      </div>
    </>
  );
}
