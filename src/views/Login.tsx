import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/lib/store';
import { Alert, Button, Field, Input, Modal, PasswordField } from '@/components/ui';
import { Logo } from '@/layouts/layout';

export default function Login() {
  const { login, loginNotice, setLoginNotice, toast } = useStore();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [remember, setRemember] = useState(true);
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
    setTimeout(() => {
      const r = login(u, p);
      if (r) { setErr(r); setBusy(false); }
    }, 700);
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-bg p-5">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true" style={{ backgroundImage: 'radial-gradient(circle at 15% 0%, #22c55e26, transparent 40%), radial-gradient(circle at 90% 100%, #84cc1626, transparent 40%)' }} />
      <div className="relative w-full max-w-100">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <div className="rounded-2xl border border-line bg-card p-7 shadow-xl shadow-black/5 sm:p-8">
          <h1 className="text-center text-xl font-bold tracking-tight">Sign in</h1>
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {loginNotice && <Alert kind={loginNotice.kind === 'error' ? 'error' : 'info'} title={loginNotice.kind === 'error' ? 'Signed out' : undefined}>{loginNotice.msg}</Alert>}
            {err && <Alert kind="error">{err}</Alert>}
            <Field label="Username or email">
              <Input icon="person" value={u} onChange={(e) => setU(e.target.value)} placeholder="Username or email" autoComplete="username" autoFocus />
            </Field>
            <Field label="Password"><PasswordField value={p} onChange={setP} placeholder="Password" autoComplete="current-password" invalid={!!err} /></Field>
            <div className="flex items-center justify-between text-sm">
              <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 rounded accent-brand" />Remember me</label>
              <button type="button" onClick={() => setForgot(true)} className="font-semibold text-brand hover:underline">Forgot password?</button>
            </div>
            <Button type="submit" loading={busy} className="w-full min-h-11!">{busy ? 'Signing in…' : 'Login'}</Button>
          </form>
        </div>
      </div>

      <Modal open={forgot} onClose={() => setForgot(false)} title="Reset your password" icon="key" size="sm"
        footer={<><Button variant="outline" onClick={() => setForgot(false)}>Cancel</Button><Button icon="send" onClick={() => { setForgot(false); toast('success', 'If this account exists, reset instructions were sent to your administrator.'); }} disabled={!fEmail.includes('@')}>Send request</Button></>}>
        <p className="mb-4 text-sm text-muted">Enter your work email. A Super Admin will verify your identity and issue a temporary password.</p>
        <Field label="Work email"><Input icon="envelope" type="email" value={fEmail} onChange={(e) => setFEmail(e.target.value)} placeholder="name@oraclepetroleum.com" /></Field>
      </Modal>
    </div>
  );
}
