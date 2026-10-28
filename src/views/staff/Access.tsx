import { useEffect, useState } from 'react';
import { navigate } from '@/lib/store';
import { Alert, Button, Card, Empty, Field, I, Input, OtpInput, PageHeader, ProductImage, Textarea } from '@/components/ui';
import { useStaff } from '@/hooks/useStaff';
import { useNow } from '@/hooks/useNow';

export default function Access({ id, next }: { id: string; next: string }) {
  const s = useStaff();
  const { role, products, myRequest, requestOtp, resendOtp, verifyOtp, attemptsLeft, canAccess, toast } = s;
  const p = products.find((x) => x.id === id);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(false);
  const [okay, setOkay] = useState(false);
  const [reason, setReason] = useState('');
  const [cool, setCool] = useState(0);
  const now = useNow();
  const target = `/${role}/${next === 'check' ? 'check' : 'product'}/${id}`;

  useEffect(() => {
    if (cool <= 0) return;
    const t = setTimeout(() => setCool(cool - 1), 1000);
    return () => clearTimeout(t);
  }, [cool]);
  useEffect(() => {
    if (p && canAccess(p) && (next !== 'check' || s.unlockExpiry(id) > Date.now()) && !okay) navigate(target);
  }, [p, okay, canAccess, target, next, s, id]);

  if (!p)
    return (
      <Card>
        <Empty
          icon="box-seam"
          title="Product not found."
          action={
            <Button variant="outline" onClick={() => navigate(`/${role}/protected`)}>
              Back to Protected Products
            </Button>
          }
        />
      </Card>
    );

  const req = myRequest(id);
  // Starting a check always needs an approved one-time code, whatever the product's own protection.
  const needsOtp = p.protect.otp || next === 'check';
  const left = attemptsLeft(id);
  const expired =
    req?.status === 'Approved' &&
    !!req.decidedAt &&
    now - new Date(req.decidedAt.replace(' ', 'T')).getTime() >= s.settings.otpExpiryMinutes * 60000;
  const stage = !needsOtp
    ? 'code'
    : !req || req.status === 'Rejected' || req.used || expired
      ? 'request'
      : req.status === 'Pending'
        ? 'wait'
        : 'enter';

  const submit = () => {
    if (code.length < 6) return setErr('Please enter the 6-digit code.');
    const r = verifyOtp(id, code);
    if (r.ok) {
      setOkay(true);
      toast('success', 'Access granted. This product stays unlocked for 1 hour.');
      return;
    }
    if (r.lockedOut) return;
    setErr(
      r.left === 1
        ? 'Invalid OTP. Warning: this is your final attempt before you are logged out.'
        : `Invalid OTP. ${r.left} attempts remaining.`,
    );
    setCode('');
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };
  const resend = () => {
    resendOtp(id);
    setCool(30);
  };

  return (
    <>
      <PageHeader
        title="Protected Access"
        sub="Extra verification is required for this item."
        crumbs={[
          { label: 'Dashboard', to: `/${role}` },
          { label: 'Protected Products', to: `/${role}/protected` },
          { label: 'Access' },
        ]}
      />
      <div className="mx-auto max-w-lg">
        <Card className="text-center">
          <ProductImage src={p.image} alt={p.name} watermark className="mx-auto mb-5 h-36 w-full rounded-xl" />
          <span
            className={`mx-auto grid size-14 place-items-center rounded-full text-2xl ${
              okay ? 'bg-tint text-okt' : 'bg-warn-tint text-warn'
            }`}
          >
            <I n={okay ? 'unlock-fill' : 'lock-fill'} />
          </span>
          <h2 className="mt-4 text-xl font-bold">{p.name}</h2>
          <p className="mt-1 text-sm text-muted">
            This product is protected. Authorization is required before details can be shown.
          </p>

          {okay ? (
            <div className="mt-6 space-y-4" role="status">
              <Alert kind="success" title="Access Granted">
                This product/formulation has been unlocked for 1 hour.
              </Alert>
              <Button className="w-full" onClick={() => navigate(target)}>
                Continue
              </Button>
            </div>
          ) : stage === 'request' ? (
            <div className="mt-6 space-y-4">
              {req?.status === 'Rejected' && (
                <Alert kind="error" title="Request rejected">
                  Your last request was rejected. You can send a new one.
                </Alert>
              )}
              {expired && (
                <Alert kind="warning" title="Access code expired">
                  Request a new one-time code to continue.
                </Alert>
              )}
              <Field label="Reason for access" required>
                <Textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why you need access to this item"
                />
              </Field>
              <Button icon="send" className="w-full" disabled={!reason.trim()} onClick={() => requestOtp(id, reason)}>
                Request Access
              </Button>
              <p className="text-xs text-muted">A Super Admin will review your request and send a one-time code.</p>
            </div>
          ) : stage === 'wait' ? (
            <div className="mt-6 space-y-4" role="status">
              <Alert kind="info" title="Waiting for approval">
                Your request was sent on {req?.date} at {req?.time}. You will be notified once it is reviewed.
              </Alert>
              <Button variant="outline" onClick={() => navigate(`/${role}/protected`)}>
                Back to Protected Products
              </Button>
            </div>
          ) : (
            <div className={`mt-6 space-y-4 ${shake ? 'animate-[shake_.4s]' : ''}`}>
              <Field label={stage === 'code' ? 'Enter the 6-digit access code' : 'Enter the 6-digit OTP'} error={err}>
                <OtpInput
                  value={code}
                  onChange={(v) => {
                    setCode(v);
                    setErr('');
                  }}
                  invalid={!!err}
                />
              </Field>
              <p className={`text-sm font-medium ${left <= 1 ? 'text-danger' : 'text-muted'}`}>
                <I n="shield-exclamation" className="mr-1" />
                Attempts remaining: {left}
              </p>
              {left === 1 && !err && <Alert kind="warning">Final attempt. Another wrong code will log you out.</Alert>}
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button className="flex-1" icon="check2-circle" onClick={submit} disabled={code.length < 6}>
                  Verify
                </Button>
                <Button variant="outline" onClick={() => navigate(`/${role}/protected`)}>
                  Cancel
                </Button>
              </div>
              {stage === 'enter' && (
                <button
                  className="text-sm font-medium text-okt hover:underline disabled:text-muted disabled:no-underline"
                  disabled={cool > 0}
                  onClick={resend}
                >
                  {cool > 0 ? `Resend OTP in ${cool}s` : 'Resend OTP'}
                </button>
              )}
              {stage === 'enter' && (
                <p className="text-xs text-muted">Your code was sent to your notifications bell.</p>
              )}
            </div>
          )}
        </Card>
      </div>
      <span hidden>
        <Input readOnly />
      </span>
    </>
  );
}
