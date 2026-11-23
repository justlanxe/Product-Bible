import { useState } from 'react';
import { useStore } from '@/lib/store';
import { ROLE_LABEL, type Settings } from '@/lib/types';
import { Avatar } from '@/layouts/layout';
import { Badge, Button, Card, CardHead, Field, I, Input, Modal, PageHeader, PasswordField, cx } from '@/components/ui';
import { Info } from './admin/ProductDetail';

// Shrinks a picked photo to a small square JPEG so it can be stored on the profile.
const toAvatar = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      canvas
        .getContext('2d')!
        .drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('That file is not an image.'));
    img.src = URL.createObjectURL(file);
  });

// The password requirements from System Settings, each with whether `pw` meets it.
export const passwordRules = (settings: Settings, pw: string): [string, boolean][] => [
  [`At least ${settings.minPassword} characters`, pw.length >= settings.minPassword],
  ['An upper case and a lower case letter', /[A-Z]/.test(pw) && /[a-z]/.test(pw)],
  ['At least one number', /\d/.test(pw)],
  ...(settings.requireSymbol
    ? ([['At least one symbol (e.g. @ # !)', /[^A-Za-z0-9]/.test(pw)]] as [string, boolean][])
    : []),
];

export default function Profile() {
  const { user, updateProfile, changePassword, settings, toast, log } = useStore();
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(user!.name);
  const [email, setEmail] = useState(user!.email);
  const [phone, setPhone] = useState(user!.phone);
  const [cur, setCur] = useState('');
  const [nw, setNw] = useState('');
  const [cf, setCf] = useState('');
  const [curErr, setCurErr] = useState('');
  if (!user) return null;
  // QA and Laboratory reach this page from "Settings" in their name menu.
  const staffPage = user.role === 'qa' || user.role === 'lab';

  const rules = passwordRules(settings, nw);
  const ok = rules.every((r) => r[1]) && nw === cf && !!cur;

  const changePw = async () => {
    const err = await changePassword(cur, nw);
    if (err) return setCurErr(err);
    setCurErr('');
    log({
      user: user.name,
      role: user.role,
      action: 'Password Change',
      module: 'Authentication',
      description: `${user.name} changed their password.`,
      status: 'Success',
    });
    setCur('');
    setNw('');
    setCf('');
    toast('success', 'Password successfully changed.');
  };

  return (
    <>
      <PageHeader
        title={staffPage ? 'Settings' : 'Profile'}
        sub="Your account details and security."
        crumbs={[{ label: 'Dashboard', to: `/${user.role}` }, { label: staffPage ? 'Settings' : 'Profile' }]}
        actions={
          <Button icon="pencil" onClick={() => setEdit(true)}>
            Edit Profile
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <div className="mb-6 flex flex-wrap items-center gap-5">
            <div className="relative">
              <Avatar user={user} className="size-24 text-3xl" />
              <label
                className="absolute -bottom-1 -right-1 grid size-9 cursor-pointer place-items-center rounded-full border-2 border-card bg-soft text-fg shadow focus-within:ring-2 focus-within:ring-brand-2"
                title="Change photo"
              >
                <I n="camera" />
                <span className="sr-only">Change profile photo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f)
                      toAvatar(f)
                        .then((photo) => {
                          updateProfile({ photo });
                          toast('success', 'Profile photo updated.');
                        })
                        .catch((err: Error) => toast('error', err.message));
                  }}
                />
              </label>
            </div>
            <div>
              <h2 className="text-xl font-bold">{user.name}</h2>
              <p className="text-sm text-muted">{ROLE_LABEL[user.role]}</p>
              <div className="mt-2">
                <Badge
                  status={user.active ? 'Active' : 'Inactive'}
                  label={user.active ? 'Active account' : 'Inactive account'}
                />
              </div>
            </div>
          </div>
          <dl className="grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
            <Info label="Full Name">{user.name}</Info>
            <Info label="Username">
              <span className="font-mono text-xs">{user.username}</span>
            </Info>
            <Info label="Email">{user.email}</Info>
            <Info label="Contact Information">{user.phone}</Info>
            <Info label="Role">{ROLE_LABEL[user.role]}</Info>
            <Info label="Account Status">{user.active ? 'Active' : 'Inactive'}</Info>
            <Info label="Date Created">{user.created}</Info>
            <Info label="Last Login">{user.lastLogin}</Info>
          </dl>
        </Card>

        <Card>
          <CardHead title="Change Password" icon="key" sub="Choose a strong password you do not use elsewhere." />
          <div className="space-y-4">
            <Field label="Current Password" error={curErr}>
              <PasswordField value={cur} onChange={setCur} invalid={!!curErr} autoComplete="current-password" />
            </Field>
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
            <Button icon="shield-check" disabled={!ok} onClick={changePw} className="w-full">
              Update Password
            </Button>
          </div>
        </Card>
      </div>

      <Modal
        open={edit}
        onClose={() => setEdit(false)}
        title="Edit Profile"
        icon="pencil"
        footer={
          <>
            <Button variant="outline" onClick={() => setEdit(false)}>
              Cancel
            </Button>
            <Button
              icon="check2"
              disabled={!name.trim() || !/^\S+@\S+\.\S+$/.test(email)}
              onClick={async () => {
                if (!(await updateProfile({ name: name.trim(), email: email.trim(), phone }))) return;
                setEdit(false);
                toast('success', 'Profile successfully updated.');
              }}
            >
              Save Changes
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Contact Number">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="Username" hint="Only a Super Admin can change usernames.">
            <Input value={user.username} disabled />
          </Field>
        </div>
      </Modal>
    </>
  );
}
