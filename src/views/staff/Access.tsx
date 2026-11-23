import { useEffect, useState } from 'react';
import { navigate } from '@/lib/store';
import { Alert, Button, Card, Empty, Field, I, Input, OtpInput, PageHeader } from '@/components/ui';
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
  const [busy, setBusy] = useState(false);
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
            <Button variant="outline" onClick={() => navigate(`/${role}`)}>
              Back to search
            </Button>
          }
        />
      </Card>
    );

  const req = myRequest(id);
  // Every product needs an approved one-time code. The only exception: viewing (not checking) a
  // protected product the Super Admin set up with a fixed access code instead of OTP.
  const needsOtp = !(p.protect.enabled && !p.protect.otp && p.protect.accessCode) || next === 'check';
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

  const submit = async () => {
    if (code.length < 6) return setErr('Please enter the 6-digit code.');
    setBusy(true);
    const r = await verifyOtp(id, code);
    setBusy(false);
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
    // Supabase allows one code email per address every 60 seconds.
    setCool(60);
  };

  return (
    <>
      <PageHeader
        title="Protected Access"
        sub="Extra verification is required for this item."
        crumbs={[
          { label: 'Dashboard', to: `/${role}` },
          { label: 'Access' },
        ]}
      />
      <div className="mx-auto max-w-lg">
        <Card className="text-center">
          {/* No picture here: images show only after access is approved and the code entered. */}
          <span
            className={`mx-auto grid size-14 place-items-center rounded-full text-2xl ${
              okay ? 'bg-tint text-okt' : 'bg-warn-tint text-warn'
            }`}
          >
            <I n={okay ? 'unlock-fill' : 'lock-fill'} />
          </span>
          <h2 className="mt-4 text-xl font-bold">{p.name}</h2>
          <p className="mt-1 text-sm text-muted">
            {p.category} · {p.code}
          </p>
          <p className="mt-1 text-sm text-muted">
            Images and full details are shown after your access request is approved and you enter the code.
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
              <Button icon="send" className="w-full" onClick={() => requestOtp(id)}>
                Request Access
              </Button>
              <p className="text-xs text-muted">An Approver will review your request, and the one-time code is then emailed to you.</p>
            </div>
          ) : stage === 'wait' ? (
            <div className="mt-6 space-y-4" role="status">
              <Alert kind="info" title="Waiting for approval">
                Your request was sent on {req?.date} at {req?.time}. You will be notified once it is reviewed.
              </Alert>
              <Button variant="outline" onClick={() => navigate(`/${role}`)}>
                Back to search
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
                <Button className="flex-1" icon="check2-circle" onClick={submit} disabled={code.length < 6 || busy}>
                  {busy ? 'Checking…' : 'Verify'}
                </Button>
                <Button variant="outline" onClick={() => navigate(`/${role}`)}>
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
                <p className="text-xs text-muted">Your code was sent to the email address on your profile.</p>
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
