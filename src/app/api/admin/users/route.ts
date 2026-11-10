import { createClient } from '@supabase/supabase-js';
import type { User } from '@/lib/types';
import { fromUser, toUser } from '@/services/db';

// Account changes that need the secret key: creating, deleting and resetting the password of
// another user. The caller must send their session token and be an active Super Admin.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

const fail = (status: number, error: string) => Response.json({ error }, { status });

async function adminClient(request: Request) {
  if (!url || !secret) return { error: fail(500, 'SUPABASE_SECRET_KEY is not set in .env.local.') };
  const sb = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
  const { data } = token ? await sb.auth.getUser(token) : { data: { user: null } };
  if (!data.user) return { error: fail(401, 'Not signed in.') };
  const { data: me } = await sb.from('profiles').select('role, active, archived').eq('id', data.user.id).single();
  if (!me || me.role !== 'admin' || !me.active || me.archived) return { error: fail(403, 'Only a Super Admin can manage accounts.') };
  return { sb, me: data.user.id };
}

// Profile columns for just the fields present in a partial update.
function profilePatch(patch: Partial<User>) {
  const row = fromUser({ ...({} as User), ...patch });
  return Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined && v !== null));
}

export async function POST(request: Request) {
  const { sb, error } = await adminClient(request);
  if (error) return error;
  const { user } = (await request.json()) as { user: User };
  const { data, error: e1 } = await sb.auth.admin.createUser({ email: user.email, password: user.password, email_confirm: true });
  if (e1 || !data.user) return fail(400, e1?.message ?? 'Could not create the account.');
  const { data: row, error: e2 } = await sb.from('profiles').insert({ ...fromUser(user), id: data.user.id }).select().single();
  if (e2) {
    await sb.auth.admin.deleteUser(data.user.id);
    return fail(400, e2.message);
  }
  return Response.json({ user: toUser(row) });
}

export async function PATCH(request: Request) {
  const { sb, error } = await adminClient(request);
  if (error) return error;
  const { id, patch } = (await request.json()) as { id: string; patch: Partial<User> };
  if (patch.email) {
    patch.email = patch.email.trim();
    // Supabase only answers "Error updating user" when the email is taken, so check first.
    const { data: taken } = await sb.from('profiles').select('name').ilike('email', patch.email.replace(/[%_\\]/g, '\\$&')).neq('id', id).limit(1);
    if (taken?.length) return fail(400, `${patch.email} is already used by ${taken[0].name}. Each account needs its own email.`);
  }
  if (patch.password || patch.email) {
    const { error: e } = await sb.auth.admin.updateUserById(id, {
      ...(patch.password ? { password: patch.password } : {}),
      ...(patch.email ? { email: patch.email, email_confirm: true } : {}),
    });
    if (e)
      return fail(
        400,
        patch.email && e.status === 500 ? `${patch.email} is already used by another account. Each account needs its own email.` : e.message,
      );
  }
  const { password: _, ...rest } = patch;
  void _;
  const row = profilePatch(rest);
  if (Object.keys(row).length) {
    const { error: e } = await sb.from('profiles').update(row).eq('id', id);
    if (e) return fail(400, e.message);
  }
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const { sb, me, error } = await adminClient(request);
  if (error) return error;
  const { id } = (await request.json()) as { id: string };
  // A Super Admin cannot delete their own account, so the system is never left without one.
  if (id === me) return fail(400, 'You cannot delete your own account.');
  const { error: e } = await sb.auth.admin.deleteUser(id);
  if (e) return fail(400, e.message);
  return Response.json({ ok: true });
}
