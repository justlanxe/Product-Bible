import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/lib/store';
import { Alert, Button, Field, Input, Modal, PasswordField, I, CardHead, Card } from '@/components/ui';
import { Logo } from '@/layouts/layout';

export default function Login() {
  const { login, loginNotice, setLoginNotice, toast } = useStore();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [fEmail, setFEmail] = useState('');

  const submit = (e: SubmitEvent) => {
    e.preventDefault();
    setLoginNotice(null);
    if (!u.trim() || !p) return setErr('Please enter your username or email and your password.');
    setErr('');
    setBusy(true);
    login(u, p).then((r) => {
      if (r) {
        setErr(r);
        setBusy(false);
      }
    });
  };

  return (
    <div className="login-background grid min-h-screen place-items-center bg-bg p-5">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo large />
        </div>
        <Card className="rounded-2xl! p-7! shadow-xl shadow-black/5 sm:p-8!">
          <CardHead
            title={loginNotice?.msg.includes('expired') ? 'Your session has ended' : 'Sign in'}
            sub="Sign in to your secure workspace."
          />
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {loginNotice && (
              <Alert
                kind={loginNotice.kind === 'error' ? 'error' : 'info'}
                title={loginNotice.kind === 'error' ? 'Signed out' : undefined}
              >
                {loginNotice.msg}
              </Alert>
            )}
            {err && <Alert kind="error">{err}</Alert>}
            <Field label="Username or email">
              <Input
                icon="person"
                value={u}
                onChange={(e) => setU(e.target.value)}
                placeholder="Username or email"
                autoComplete="username"
                autoFocus
              />
            </Field>
            <Field label="Password">
              <PasswordField
                value={p}
                onChange={setP}
                placeholder="Password"
                autoComplete="current-password"
                invalid={!!err}
              />
            </Field>
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={() => setForgot(true)}
                variant="ghost"
                className="min-h-0! p-0! text-brand! hover:underline"
              >
                Forgot password?
              </Button>
            </div>
            <Button type="submit" loading={busy} className="w-full min-h-11!">
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </Card>
        <div className="mt-5 text-center text-xs text-muted">
          <I n="shield-lock" className="mr-1" /> Authorized personnel only
        </div>
      </div>

      <Modal
        open={forgot}
        onClose={() => setForgot(false)}
        title="Reset your password"
        icon="key"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setForgot(false)}>
              Cancel
            </Button>
            <Button
              icon="send"
              onClick={() => {
                setForgot(false);
                toast('success', 'If this account exists, reset instructions were sent to your administrator.');
              }}
              disabled={!fEmail.includes('@')}
            >
              Send request
            </Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-muted">
          Enter your work email. A Super Admin will verify your identity and issue a temporary password.
        </p>
        <Field label="Work email">
          <Input
            icon="envelope"
            type="email"
            value={fEmail}
            onChange={(e) => setFEmail(e.target.value)}
            placeholder="name@oraclepetroleum.com"
          />
        </Field>
      </Modal>
    </div>
  );
}
