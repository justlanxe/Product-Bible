import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/lib/store';
import { Alert, Button, Card, CardHead, Field, I, PasswordField, cx } from '@/components/ui';
import { Logo } from '@/layouts/layout';
import { passwordRules } from './Profile';

// Shown instead of the app after signing in with the default password a Super Admin reset to.
export default function SetPassword() {
  const { user, settings, setOwnPassword, logout, toast } = useStore();
  const [nw, setNw] = useState('');
  const [cf, setCf] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const rules = passwordRules(settings, nw);
  const ok = rules.every((r) => r[1]) && nw === cf;

  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ok) return;
    setBusy(true);
    const error = await setOwnPassword(nw);
    setBusy(false);
    if (error) return setErr(error);
    toast('success', 'Password changed. Welcome!');
  };

  return (
    <div className="login-background grid min-h-screen place-items-center bg-bg p-5">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo large />
        </div>
        <Card className="rounded-2xl! p-7! shadow-xl shadow-black/5 sm:p-8!">
          <CardHead title="Set a new password" sub={`Hi ${user?.name}, your password was reset.`} />
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <Alert kind="info">You signed in with the default password. Choose your own password to continue.</Alert>
            {err && <Alert kind="error">{err}</Alert>}
            <Field label="New Password">
              <PasswordField value={nw} onChange={setNw} autoComplete="new-password" />
            </Field>
            <Field label="Confirm New Password" error={cf && nw !== cf ? 'Passwords do not match.' : undefined}>
              <PasswordField value={cf} onChange={setCf} autoComplete="new-password" />
            </Field>
            <ul className="space-y-1.5 rounded-lg bg-soft p-3.5 text-sm" aria-label="Password requirements">
              {rules.map(([t, m]) => (
                <li key={t} className={cx('flex items-center gap-2', m ? 'text-okt' : 'text-muted')}>
                  <I n={m ? 'check-circle-fill' : 'circle'} />
                  {t}
                </li>
              ))}
            </ul>
            <Button type="submit" icon="shield-check" disabled={!ok} loading={busy} className="w-full">
              Save and continue
            </Button>
            <button type="button" onClick={() => logout()} className="w-full text-sm text-muted hover:underline">
              Sign out
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
