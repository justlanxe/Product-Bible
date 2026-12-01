import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  LogEntry,
  Notice,
  OtpRequest,
  OtpScope,
  Product,
  Role,
  Settings,
  ThemeMode,
  User,
  Verification,
} from '@/lib/types';
import type { SupabaseClient } from '@supabase/supabase-js';
import { defaultSettings } from '@/services/data';
import * as db from '@/services/db';
import { supabase as sb } from '@/lib/supabase';
import { accessMinutes } from '@/utils/helpers';

export const now = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
    time: `${p(d.getHours())}:${p(d.getMinutes())}`,
  };
};
const stamp = () => {
  const n = now();
  return `${n.date} ${n.time}`;
};
// The password a Super Admin reset gives an account; the user must change it at next sign-in.
export const DEFAULT_PASSWORD = 'Opc1985!';
const uid = (p: string) => `${p}-${crypto.randomUUID()}`;
const newOtpCode = () => String(Math.floor(100000 + Math.random() * 900000));

const NOT_CONFIGURED = 'Supabase is not configured. Add the keys to .env.local and restart the app.';

async function loadAll(c: SupabaseClient) {
  const [us, pd, ot, vf, lg, nt, st] = await Promise.all([
    c.from('profiles').select('*').order('created'),
    // Without pictures: each product's images are fetched when it is shown (loadMedia).
    c.from('products_light').select('*').order('created', { ascending: false }),
    c.from('otp_requests').select('*').order('date', { ascending: false }).order('time', { ascending: false }),
    c.from('verifications').select('*').order('date', { ascending: false }),
    c.from('logs').select('*').order('date', { ascending: false }).order('time', { ascending: false }).limit(1000),
    c.from('notices').select('*').order('when_at', { ascending: false }),
    c.from('settings').select('*').maybeSingle(),
  ]);
  const failed = [us, pd, ot, vf, lg, nt, st].find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  return {
    users: (us.data ?? []).map(db.toUser),
    products: (pd.data ?? []).map(db.toLightProduct),
    otp: (ot.data ?? []).map(db.toOtp),
    verifs: (vf.data ?? []).map(db.toVerification),
    logs: (lg.data ?? []).map(db.toLog),
    notices: (nt.data ?? []).map(db.toNotice),
    settings: st.data ? db.toSettings(st.data, defaultSettings) : defaultSettings,
  };
}

// Account changes that need the secret key go through the server route.
const adminApi = (method: 'POST' | 'PATCH' | 'DELETE', body: unknown) => serverApi('/api/admin/users', method, body);
// Supabase Auth emails an approved request's one-time code to the requester, and checks it.
// `delay` is set when Supabase's once-a-minute limit means the server sends it a little later.
const emailOtpCode = (id: string): Promise<{ to: string; delay?: number }> => serverApi('/api/otp/email', 'POST', { id });
// An Approver's decision on a request; on approval the server emails the code in the same call.
const decideOtpCode = (id: string, approve: boolean, decidedAt: string): Promise<{ to?: string; delay?: number }> =>
  serverApi('/api/otp/decide', 'POST', { id, approve, decidedAt });
const checkOtpCode = (id: string, code: string): Promise<{ ok: boolean }> =>
  serverApi('/api/otp/verify', 'POST', { id, code });

async function serverApi(path: string, method: 'POST' | 'PATCH' | 'DELETE', body: unknown) {
  const call = (token: string) =>
    fetch(path, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  const { data } = await sb!.auth.getSession();
  let res = await call(data.session?.access_token ?? '');
  // The sign-in token can go stale (a sleeping laptop, a long-idle tab): renew it once and retry.
  if (res.status === 401) {
    const { data: fresh } = await sb!.auth.refreshSession();
    if (!fresh.session) throw new Error('Your session has ended. Sign out, then sign in again.');
    res = await call(fresh.session.access_token);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(res.status === 401 ? 'Your session has ended. Sign out, then sign in again.' : (json.error ?? res.statusText));
  return json;
}

export type ToastKind = 'success' | 'error' | 'info' | 'warning';
interface Toast {
  id: number;
  kind: ToastKind;
  msg: string;
}

export const homePath = (r: Role) => `/${r}`;
const roleName = (r: Role) =>
  r === 'qa' ? 'QA' : r === 'lab' ? 'Laboratory' : r === 'approver' ? 'Approver' : 'Super Admin';

function useHash() {
  const read = () => window.location.hash.replace(/^#/, '') || '/';
  const [path, setPath] = useState(read);
  useEffect(() => {
    const h = () => setPath(read());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  return path;
}
export const navigate = (to: string) => {
  window.location.hash = to;
  window.scrollTo(0, 0);
};

function useStoreValue() {
  const path = useHash();
  // Records load from Supabase after sign-in.
  const [ready, setReady] = useState(!sb);
  const [users, setUsers] = useState<User[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [otp, setOtp] = useState<OtpRequest[]>([]);
  const [verifs, setVerifs] = useState<Verification[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [settings, setSettingsState] = useState<Settings>(defaultSettings);
  const [userId, setUserId] = useState<string | null>(null);
  const [unlocks, setUnlocks] = useState<Record<string, number>>({});
  const [fails, setFails] = useState<Record<string, number>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [loginNotice, setLoginNotice] = useState<{
    kind: ToastKind;
    msg: string;
  } | null>(null);
  const [theme, setThemeState] = useState<ThemeMode>(() => (localStorage.getItem('opc-theme') as ThemeMode) || 'system');

  const user = users.find((x) => x.id === userId) ?? null;

  // Keep the signed-in user's unlocks (each lasts the Access Duration setting) and failed-code counts in this browser,
  // so a page refresh or a new tab neither locks them out again nor resets their attempt limit.
  // Restored when the user is set (sign-in or reload), cleared on sign-out.
  const accessKey = userId ? `opc-access-${userId}` : '';
  const restoreAccess = (id: string) => {
    let saved: { unlocks?: Record<string, number>; fails?: Record<string, number> } = {};
    try {
      saved = JSON.parse(localStorage.getItem(`opc-access-${id}`) ?? '{}');
    } catch {}
    const now = Date.now();
    setUnlocks(Object.fromEntries(Object.entries(saved.unlocks ?? {}).filter(([, until]) => until > now)));
    setFails(saved.fails ?? {});
  };
  useEffect(() => {
    if (!accessKey) return;
    try {
      localStorage.setItem(accessKey, JSON.stringify({ unlocks, fails }));
    } catch {}
  }, [accessKey, unlocks, fails]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () =>
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches));
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  const setTheme = (t: ThemeMode) => {
    localStorage.setItem('opc-theme', t);
    setThemeState(t);
  };

  const toast = useCallback((kind: ToastKind, msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const dismissToast = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));

  // Saves a change to Supabase in the background; a no-op on mock data.
  const write = useCallback(
    (what: string, q: (c: SupabaseClient) => PromiseLike<{ error: { message: string } | null }>) => {
      if (!sb) return;
      Promise.resolve(q(sb)).then(({ error }) => {
        if (error) toast('error', `${what} was not saved: ${error.message}`);
      });
    },
    [toast],
  );

  const log = useCallback(
    (e: Omit<LogEntry, 'id' | 'date' | 'time'>) => {
      const entry: LogEntry = { id: uid('l'), ...now(), ...e };
      setLogs((l) => [entry, ...l]);
      write('Activity log', (c) => c.from('logs').insert(db.fromLog(entry)));
    },
    [write],
  );
  const notify = useCallback(
    (to: string, title: string, desc: string, icon: string) => {
      const n: Notice = { id: uid('n'), to, title, desc, when: stamp(), read: false, icon };
      setNotices((ns) => [n, ...ns]);
      write('Notification', (c) => c.from('notices').insert(db.fromNotice(n)));
    },
    [write],
  );
  const actor = (): { user: string; role: Role } => ({ user: user?.name ?? 'Unknown', role: user?.role ?? 'admin' });

  const setSettings = (s: Settings) => {
    setSettingsState(s);
    write('Settings', (c) => c.from('settings').upsert({ id: 1, data: s }));
  };

  // ---- auth ----
  const beginSession = (found: User) => {
    restoreAccess(found.id);
    setUserId(found.id);
    setLoginNotice(null);
  };
  const signedIn = (found: User) => {
    const lastLogin = stamp();
    setUsers((us) => us.map((x) => (x.id === found.id ? { ...x, lastLogin } : x)));
    write('Last login', (c) => c.from('profiles').update({ last_login: lastLogin }).eq('id', found.id));
    log({
      user: found.name,
      role: found.role,
      action: 'Login',
      module: 'Authentication',
      description: `${found.name} signed in.`,
      status: 'Success',
    });
    navigate(homePath(found.role));
  };
  // Loads everything the signed-in user may see. Returns an error message, or null.
  const loadSession = async (c: SupabaseClient, id: string): Promise<User | string> => {
    try {
      const d = await loadAll(c);
      const found = d.users.find((x) => x.id === id);
      if (!found || found.archived) return 'We could not find an account with those details.';
      if (!found.active) return 'This account has been deactivated. Please contact your administrator.';
      setUsers(d.users);
      setProducts(d.products);
      setOtp(d.otp);
      setVerifs(d.verifs);
      setLogs(d.logs);
      setNotices(d.notices);
      setSettingsState(d.settings);
      return found;
    } catch (e) {
      return `Could not load data from Supabase: ${(e as Error).message}`;
    }
  };

  // Keep a signed-in user signed in across page reloads.
  useEffect(() => {
    if (!sb) return;
    const c = sb;
    // Settings (names, categories…) are readable before sign-in and update live for everyone.
    c.from('settings')
      .select('*')
      .maybeSingle()
      .then(({ data }) => {
        if (data) setSettingsState(db.toSettings(data, defaultSettings));
      });
    const channel = c
      .channel('settings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, (e) => {
        if (e.eventType !== 'DELETE') setSettingsState(db.toSettings(e.new, defaultSettings));
      })
      .subscribe();
    c.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        const r = await loadSession(c, data.session.user.id);
        if (typeof r === 'string') await c.auth.signOut();
        else beginSession(r);
      }
      setReady(true);
    });
    return () => {
      c.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on load; beginSession only sets state
  }, []);

  // If this tab's Supabase login ever changes to another account, reload so the screen
  // matches the account the database sees (otherwise its writes are refused).
  useEffect(() => {
    if (!sb || !userId) return;
    const { data } = sb.auth.onAuthStateChange((_event, session) => {
      if (session && session.user.id !== userId) window.location.reload();
    });
    return () => data.subscription.unsubscribe();
  }, [userId]);

  const knownNotices = useRef(new Set<string>());
  useEffect(() => {
    knownNotices.current = new Set(notices.map((n) => n.id));
  }, [notices]);

  // Live updates: apply other users' changes as they happen (e.g. a QA user's OTP request
  // reaching the Approver, and the approval notice reaching the QA user).
  useEffect(() => {
    if (!sb || !userId) return;
    const c = sb;
    type Change = {
      eventType: 'INSERT' | 'UPDATE' | 'DELETE';
      new: Record<string, unknown>;
      old: Record<string, unknown>;
    };
    const apply =
      <T extends { id: string }>(set: (f: (xs: T[]) => T[]) => void, to: (r: Record<string, unknown>) => T) =>
      (e: Change) => {
        if (e.eventType === 'DELETE') return set((xs) => xs.filter((x) => x.id !== e.old.id));
        const row = to(e.new);
        set((xs) => (xs.some((x) => x.id === row.id) ? xs.map((x) => (x.id === row.id ? row : x)) : [row, ...xs]));
      };
    const onNotice = apply(setNotices, db.toNotice);
    const channel = c
      .channel(`live-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'otp_requests' }, apply(setOtp, db.toOtp))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, (e: Change) => {
        // Kept light like the sign-in list; anyone viewing the product refetches its pictures.
        // A live update can leave out unchanged large columns, so keep what is known about the box image.
        if (e.eventType === 'DELETE') return setProducts((xs) => xs.filter((x) => x.id !== e.old.id));
        const row = db.toLightProduct(e.new);
        setProducts((xs) => {
          const old = xs.find((x) => x.id === row.id);
          if (old && !('box_image' in e.new)) row.hasBoxImage = old.hasBoxImage;
          return old ? xs.map((x) => (x.id === row.id ? row : x)) : [row, ...xs];
        });
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'verifications' },
        apply(setVerifs, db.toVerification),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, apply(setUsers, db.toUser))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'logs' }, apply(setLogs, db.toLog))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notices' }, (e: Change) => {
        // Pop up notices sent by someone else; our own are already in the list.
        if (e.eventType === 'INSERT' && !knownNotices.current.has(e.new.id as string))
          toast('info', `${e.new.title}: ${e.new.descr}`);
        onNotice(e);
      })
      .subscribe();
    return () => {
      c.removeChannel(channel);
    };
  }, [userId, toast]);

  const login = async (username: string, password: string): Promise<string | null> => {
    if (!sb) return NOT_CONFIGURED;
    const { data: rows, error } = await sb.rpc('login_email', { identifier: username });
    if (error) return `Could not reach Supabase: ${error.message}`;
    const acct = (rows as { email: string; name: string; role: Role; active: boolean }[] | null)?.[0];
    if (!acct) return 'We could not find an account with those details.';
    if (!acct.active) return 'This account has been deactivated. Please contact your administrator.';
    const { data, error: authError } = await sb.auth.signInWithPassword({ email: acct.email, password });
    if (authError || !data.user) {
      log({
        user: acct.name,
        role: acct.role,
        action: 'Login Failed',
        module: 'Authentication',
        description: `${acct.name} entered an incorrect password.`,
        status: 'Failed',
      });
      return 'Incorrect password.';
    }
    const r = await loadSession(sb, data.user.id);
    if (typeof r === 'string') {
      await sb.auth.signOut();
      return r;
    }
    beginSession(r);
    signedIn(r);
    return null;
  };
  const logout = (reason?: { kind: ToastKind; msg: string }) => {
    if (user)
      log({
        ...actor(),
        action: 'Logout',
        module: 'Authentication',
        description: reason ? reason.msg : `${user.name} signed out.`,
        status: reason?.kind === 'error' ? 'Warning' : 'Success',
      });
    try {
      if (userId) localStorage.removeItem(`opc-access-${userId}`);
    } catch {}
    setUserId(null);
    setUnlocks({});
    setFails({});
    // The next person to sign in on this tab should not see this person's last product search.
    try {
      sessionStorage.removeItem('opc-staff-search');
    } catch {}
    setLoginNotice(reason ?? null);
    sb?.auth.signOut();
    setUsers([]);
    setProducts([]);
    setOtp([]);
    setVerifs([]);
    setLogs([]);
    setNotices([]);
    navigate('/');
  };
  // Returns an error message, or null when the password was changed.
  const changePassword = async (current: string, next: string): Promise<string | null> => {
    if (!user) return 'Not signed in.';
    if (!sb) return NOT_CONFIGURED;
    const { data } = await sb.auth.getUser();
    const { error } = await sb.auth.signInWithPassword({ email: data.user?.email ?? '', password: current });
    if (error) return 'Incorrect password.';
    const { error: e2 } = await sb.auth.updateUser({ password: next });
    return e2 ? e2.message : null;
  };
  // After signing in with the default password: set a new one and clear the reset flag.
  const setOwnPassword = async (next: string): Promise<string | null> => {
    if (!user) return 'Not signed in.';
    if (!sb) return NOT_CONFIGURED;
    if (next === DEFAULT_PASSWORD) return 'Choose a password different from the default one.';
    const { error } = await sb.auth.updateUser({ password: next });
    if (error) return error.message;
    const { error: e2 } = await sb.from('profiles').update({ must_change_password: false }).eq('id', user.id);
    if (e2) return e2.message;
    setUsers((us) => us.map((x) => (x.id === user.id ? { ...x, mustChangePassword: false } : x)));
    log({ ...actor(), action: 'Password Change', module: 'Authentication', description: `${user.name} replaced the default password.`, status: 'Success' });
    return null;
  };

  // ---- products ----
  // Fetches a product's pictures (product / box image, part photos) and merges them in.
  // Called when a product is shown; at most one request per product at a time.
  const mediaLoading = useRef(new Set<string>());
  const loadMedia = useCallback(
    async (id: string) => {
      if (!sb || mediaLoading.current.has(id)) return;
      mediaLoading.current.add(id);
      try {
        const { data, error } = await sb
          .from('products')
          .select('image, box_image, hotspots, box_hotspots')
          .eq('id', id)
          .maybeSingle();
        if (error) throw error;
        if (!data) return;
        setProducts((ps) =>
          ps.map((x) =>
            x.id === id
              ? {
                  ...x,
                  image: (data.image as string) ?? '',
                  boxImage: (data.box_image as string | null) ?? '',
                  hotspots: (data.hotspots as Product['hotspots']) ?? [],
                  boxHotspots: (data.box_hotspots as Product['hotspots']) ?? [],
                  hasBoxImage: !!data.box_image,
                  mediaLoaded: true,
                }
              : x,
          ),
        );
      } catch (e) {
        toast('error', `The product pictures could not be loaded: ${(e as Error).message}`);
      } finally {
        mediaLoading.current.delete(id);
      }
    },
    [toast],
  );
  const saveProduct = (p: Product, isNew: boolean) => {
    // A product edited from its light copy would save without its pictures and wipe them.
    if (!isNew && !p.mediaLoaded) {
      toast('error', 'The product pictures are still loading. Please try saving again in a moment.');
      return;
    }
    p = { ...p, mediaLoaded: true, hasBoxImage: !!p.boxImage };
    setProducts((ps) => (isNew ? [p, ...ps] : ps.map((x) => (x.id === p.id ? p : x))));
    write('Product', (c) => c.from('products').upsert(db.fromProduct(p)));
    log({
      ...actor(),
      action: isNew ? 'Create' : 'Update',
      module: 'Products',
      description: `Super Admin ${isNew ? 'created' : 'updated'} ${p.name}.`,
      status: 'Success',
    });
    const targets = p.assignedUser
      ? [p.assignedUser]
      : users
          .filter(
            (x) =>
              x.active && !x.archived && (p.assignedRole === 'both' ? x.role === 'qa' || x.role === 'lab' : x.role === p.assignedRole),
          )
          .map((x) => x.id);
    if (settings.nAssign)
      targets.forEach((t) =>
        notify(
          t,
          isNew ? 'Product assigned' : 'Product updated',
          `${p.name} (${p.code}) ${isNew ? 'was assigned to you.' : 'was updated.'}`,
          'bi-box-seam',
        ),
      );
  };
  const setProductArchived = (id: string, archived: boolean) => {
    const p = products.find((x) => x.id === id);
    setProducts((ps) => ps.map((x) => (x.id === id ? { ...x, archived } : x)));
    write('Product', (c) => c.from('products').update({ archived }).eq('id', id));
    if (p)
      log({
        ...actor(),
        action: archived ? 'Archive' : 'Restore',
        module: 'Archive',
        description: `Super Admin ${archived ? 'archived' : 'restored'} ${p.name}.`,
        status: 'Warning',
      });
  };
  const deleteProduct = (id: string) => {
    const p = products.find((x) => x.id === id);
    setProducts((ps) => ps.filter((x) => x.id !== id));
    write('Product deletion', (c) => c.from('products').delete().eq('id', id));
    if (p)
      log({
        ...actor(),
        action: 'Delete',
        module: 'Products',
        description: `Super Admin permanently deleted ${p.name}.`,
        status: 'Warning',
      });
  };

  // ---- users ----
  // On Supabase, a failed account call undoes the local change.
  // Resolves true once the server has applied the change; on failure rolls back and says why.
  const accountCall = (call: Promise<unknown>, before: User[]): Promise<boolean> =>
    call.then(
      () => true,
      (e: Error) => {
        setUsers(before);
        toast('error', `Account change failed: ${e.message}`);
        return false;
      },
    );

  const saveUser = (u: User, isNew: boolean) => {
    const before = users;
    setUsers((us) => (isNew ? [...us, u] : us.map((x) => (x.id === u.id ? u : x))));
    if (sb)
      accountCall(
        isNew
          ? adminApi('POST', { user: u }).then(({ user: created }: { user: User }) =>
              setUsers((us) => us.map((x) => (x.id === u.id ? created : x))),
            )
          : adminApi('PATCH', { id: u.id, patch: { ...u, id: undefined, password: undefined } }),
        before,
      );
    log({
      ...actor(),
      action: isNew ? 'Create' : 'Update',
      module: 'Accounts',
      description: `Super Admin ${isNew ? 'created' : 'updated'} account ${u.username}.`,
      status: 'Success',
    });
  };
  const patchUser = (id: string, patch: Partial<User>, action: string): Promise<boolean> => {
    const u = users.find((x) => x.id === id);
    const before = users;
    // On Supabase the password lives in Auth only, never in the local user list.
    setUsers((us) => us.map((x) => (x.id === id ? { ...x, ...patch, password: '' } : x)));
    const done = sb ? accountCall(adminApi('PATCH', { id, patch }), before) : Promise.resolve(true);
    if (u)
      log({
        ...actor(),
        action,
        module: 'Accounts',
        description: `Super Admin ${({ Reset: 'reset the password of', Activate: 'activated', Deactivate: 'deactivated', Archive: 'archived', Restore: 'restored' } as Record<string, string>)[action] ?? action.toLowerCase()} account ${u.username}.`,
        status: 'Warning',
      });
    return done;
  };
  const deleteUser = (id: string) => {
    const u = users.find((x) => x.id === id);
    const before = users;
    setUsers((us) => us.filter((x) => x.id !== id));
    if (sb) accountCall(adminApi('DELETE', { id }), before);
    if (u)
      log({
        ...actor(),
        action: 'Delete',
        module: 'Accounts',
        description: `Super Admin permanently deleted account ${u.username}.`,
        status: 'Warning',
      });
  };
  // Resolves false (after saying why) when a new email could not be saved.
  const updateProfile = async (patch: Partial<User>): Promise<boolean> => {
    if (!user) return false;
    const before = users;
    setUsers((us) => us.map((x) => (x.id === user.id ? { ...x, ...patch } : x)));
    const row = db.fromUser({ ...user, ...patch });
    // A new email also becomes the sign-in email, where one-time codes are sent.
    if (sb && patch.email !== undefined && patch.email.trim().toLowerCase() !== user.email.toLowerCase()) {
      const ok = await serverApi('/api/profile/email', 'PATCH', { email: patch.email }).then(
        () => true,
        (e: Error) => {
          setUsers(before);
          toast('error', `Profile was not saved: ${e.message}`);
          return false;
        },
      );
      if (!ok) return false;
    }
    write('Profile', (c) =>
      c.from('profiles').update({ name: row.name, phone: row.phone, photo: row.photo }).eq('id', user.id),
    );
    return true;
  };

  // ---- protection ----
  // Product access and each protected hotspot are unlocked separately, each by its own OTP.
  // `hid` names the one hotspot for scope 'hotspot'.
  const unlockKey = (pid: string, scope: OtpScope = 'product', hid = '') =>
    scope === 'product' ? `${userId}:${pid}` : `${userId}:${pid}:${scope}:${hid}`;
  const unlockExpiry = (pid: string, scope: OtpScope = 'product', hid = '') =>
    unlocks[unlockKey(pid, scope, hid)] ?? 0;
  const inScope = (r: OtpRequest, scope: OtpScope, hid = '') =>
    (r.scope ?? 'product') === scope && (scope !== 'hotspot' || (r.hotspotId ?? '') === hid);
  // How a request reads in messages: the product code, or the hotspot's name on it.
  const target = (p: Product | undefined, scope: OtpScope = 'product', hid = '') => {
    if (scope !== 'hotspot') return p?.code ?? '';
    const h = [...(p?.hotspots ?? []), ...(p?.boxHotspots ?? [])].find((x) => x.id === hid);
    return `protected hotspot "${h?.name ?? 'detail'}" of ${p?.code ?? ''}`;
  };
  const canAccess = (p: Product) =>
    !!user &&
    (user.role === 'admin' ||
      user.role === 'approver' ||
      ((p.assignedRole === 'both' || p.assignedRole === user.role) &&
        (!p.assignedUser || p.assignedUser === user.id) &&
        // A protected product's images and full details need an approved access request and its
        // code; an unprotected one opens directly for its assigned users.
        (!p.protect.enabled || unlockExpiry(p.id) > Date.now())));
  const myRequest = (pid: string, scope: OtpScope = 'product', hid = '') => {
    const mine = otp.filter((r) => r.userId === userId && r.productId === pid && inScope(r, scope, hid));
    return mine.find((r) => !r.used && r.status !== 'Rejected') ?? mine[0];
  };

  const requestOtp = (pid: string, reason = '', scope: OtpScope = 'product', hid = '') => {
    if (!user) return;
    const p = products.find((x) => x.id === pid);
    if (!p) return;
    if (otp.some((r) => r.userId === user.id && r.productId === pid && inScope(r, scope, hid) && r.status === 'Pending'))
      return;
    const what = target(p, scope, hid);
    const req: OtpRequest = {
      id: uid('r'),
      userId: user.id,
      productId: pid,
      ...now(),
      reason: reason || (scope === 'hotspot' ? `View ${what}` : ''),
      scope,
      hotspotId: scope === 'hotspot' ? hid : undefined,
      status: 'Pending',
    };
    setOtp((o) => [req, ...o]);
    write('Access request', async (c) => {
      const res = await c.from('otp_requests').insert(db.fromOtp(req));
      // Once saved, email the Approvers (the server skips this if notifications are off or
      // email is not set up). The in-app notice below goes out either way.
      if (!res.error && settings.nOtp)
        serverApi('/api/otp/notify', 'POST', { id: req.id }).catch((e: Error) =>
          console.error('Approver email failed:', e.message),
        );
      return res;
    });
    log({
      ...actor(),
      action: 'OTP Request',
      module: 'Security',
      description: `${user.name} requested access to ${scope === 'hotspot' ? what : p.name}.`,
      status: 'Warning',
    });
    if (settings.nOtp)
      notify(
        'approver',
        'New OTP request',
        `${user.name} (${roleName(user.role)}) requested access to ${what}.`,
        'bi-key',
      );
    toast('info', 'Request sent. An Approver will review it shortly.');
  };
  const decideOtp = (id: string, approve: boolean) => {
    const r = otp.find((x) => x.id === id);
    if (!r) return;
    const p = products.find((x) => x.id === r.productId);
    // On Supabase the code is made and emailed by Supabase Auth, so none is kept here.
    const code = approve && !sb ? newOtpCode() : undefined;
    const decided = { status: approve ? 'Approved' : 'Rejected', code, decidedAt: stamp(), decidedBy: user?.name } as const;
    setOtp((o) => o.map((x) => (x.id === id ? { ...x, ...decided } : x)));
    const who = users.find((x) => x.id === r.userId);
    const what = target(p, r.scope, r.hotspotId);
    const recorded = () => {
      log({
        ...actor(),
        action: approve ? 'Approve' : 'Reject',
        module: 'OTP Approvals',
        description: `${user?.name} (Approver) ${approve ? 'approved' : 'rejected'} the access request from ${who?.name} for ${what}.`,
        status: approve ? 'Success' : 'Failed',
      });
      // Only the requester gets the notice; the code itself goes to their email, never the bell.
      notify(
        r.userId,
        approve ? 'Access approved' : 'OTP rejected',
        approve
          ? `Your request for ${what} was approved. Check your email (${who?.email}) for the one-time code.`
          : `Your request for ${what} was rejected.`,
        approve ? 'bi-unlock' : 'bi-x-circle',
      );
    };
    if (!sb) {
      recorded();
      return toast(approve ? 'success' : 'info', approve ? 'Request approved.' : 'Request rejected.');
    }
    // One server call saves the decision and, on approval, emails the code straight away.
    decideOtpCode(id, approve, decided.decidedAt).then(
      (res) => {
        recorded();
        if (!approve) return toast('info', 'Request rejected.');
        toast(
          'success',
          res.delay
            ? `Request approved. The one-time code will be emailed to ${res.to} in about ${res.delay} seconds.`
            : `Request approved. The one-time code was emailed to ${res.to}.`,
        );
      },
      (e: Error) => {
        // Saved but not emailed: the requester can press Resend. Not saved: undo it on screen.
        if (/approved, but/i.test(e.message)) return (recorded(), toast('error', e.message));
        setOtp((o) => o.map((x) => (x.id === id ? r : x)));
        toast('error', `The decision was not saved: ${e.message}`);
      },
    );
  };
  const resendOtp = (pid: string, scope: OtpScope = 'product', hid = '') => {
    const r = otp.find(
      (x) => x.userId === userId && x.productId === pid && inScope(x, scope, hid) && x.status === 'Approved' && !x.used,
    );
    if (!r || !sb) return toast('error', 'There is no active code to resend.');
    emailOtpCode(r.id).then(
      ({ to, delay }) =>
        toast('info', delay ? `Your code will be sent to ${to} in about ${delay} seconds.` : `Your code was sent again to ${to}.`),
      (e: Error) => toast('error', `The code could not be emailed: ${e.message}`),
    );
  };
  const verifyOtp = async (
    pid: string,
    code: string,
    scope: OtpScope = 'product',
    hid = '',
  ): Promise<{
    ok: boolean;
    left: number;
    lockedOut: boolean;
  }> => {
    const p = products.find((x) => x.id === pid);
    if (!p || !user) return { ok: false, left: 0, lockedOut: false };
    // The product's own limit (1-5), else the system default; the same number attemptsLeft counts down from.
    const max = p.protect.maxAttempts || settings.otpAttempts;
    const live = otp.find(
      (r) =>
        r.userId === user.id &&
        r.productId === pid &&
        inScope(r, scope, hid) &&
        r.status === 'Approved' &&
        !r.used &&
        !!r.decidedAt &&
        Date.now() - new Date(r.decidedAt.replace(' ', 'T')).getTime() < settings.otpExpiryMinutes * 60000,
    );
    let req: OtpRequest | undefined;
    if (live) {
      if (!sb) req = live.code === code ? live : undefined;
      else {
        const res = await checkOtpCode(live.id, code).catch((e: Error) => {
          toast('error', `The code could not be checked: ${e.message}`);
          return null;
        });
        if (!res) return { ok: false, left: attemptsLeft(pid), lockedOut: false };
        if (res.ok) req = live;
      }
    }
    if (req) {
      const used = req.id;
      // The verify route has already marked it used in Supabase.
      setOtp((o) => o.map((x) => (x.id === used ? { ...x, used: true } : x)));
      setUnlocks((u) => ({ ...u, [unlockKey(pid, scope, hid)]: Date.now() + accessMinutes(settings) * 60000 }));
      setFails((f) => ({ ...f, [pid]: 0 }));
      log({
        ...actor(),
        action: 'OTP Verified',
        module: 'Security',
        description: `${user.name} verified OTP and unlocked ${scope === 'hotspot' ? target(p, scope, hid) : p.name}.`,
        status: 'Success',
      });
      return { ok: true, left: max, lockedOut: false };
    }
    const n = (fails[pid] ?? 0) + 1;
    setFails((f) => ({ ...f, [pid]: n }));
    log({
      ...actor(),
      action: 'OTP Failed',
      module: 'Security',
      description: `User failed OTP verification for ${p.name}.`,
      status: 'Failed',
    });
    if (n >= max) {
      if (settings.nOtp)
        notify(
          'admin',
          'OTP lockout',
          `${user.name} (${roleName(user.role)}) was logged out after ${max} failed OTP attempts on ${p.code}.`,
          'bi-shield-exclamation',
        );
      logout({
        kind: 'error',
        msg: `Maximum OTP attempts reached. You have been logged out for security.`,
      });
      return { ok: false, left: 0, lockedOut: true };
    }
    return { ok: false, left: max - n, lockedOut: false };
  };
  const attemptsLeft = (pid: string) =>
    (products.find((x) => x.id === pid)?.protect.maxAttempts || settings.otpAttempts) - (fails[pid] ?? 0);

  // ---- verification ----
  const saveVerification = (v: Verification) => {
    setVerifs((vs) => (vs.some((x) => x.id === v.id) ? vs.map((x) => (x.id === v.id ? v : x)) : [v, ...vs]));
    write('Verification', (c) => c.from('verifications').upsert(db.fromVerification(v)));
    const p = products.find((x) => x.id === v.productId);
    if (v.status === 'Submitted') {
      log({
        ...actor(),
        action: v.role === 'qa' ? 'Verify' : 'Submit',
        module: 'Verification',
        description:
          v.role === 'qa'
            ? `QA user verified ${p?.name}.`
            : `Laboratory user submitted formulation result for ${p?.name}.`,
        status: v.result === 'Passed' ? 'Success' : v.result === 'Failed' ? 'Failed' : 'Warning',
      });
      if (settings.nVerify)
        notify(
          'admin',
          'Verification completed',
          `${user?.name} (${roleName(v.role)}) submitted a ${v.result.toLowerCase()} result for ${p?.code}.`,
          'bi-clipboard-check',
        );
    }
  };
  const setVerifArchived = (id: string, archived: boolean) => {
    setVerifs((vs) => vs.map((x) => (x.id === id ? { ...x, archived } : x)));
    write('Verification', (c) => c.from('verifications').update({ archived }).eq('id', id));
  };
  const deleteVerif = (id: string) => {
    setVerifs((vs) => vs.filter((x) => x.id !== id));
    write('Verification deletion', (c) => c.from('verifications').delete().eq('id', id));
  };

  const myNotices = notices.filter(
    (n) =>
      user &&
      (n.to === user.id || (user.role === 'admin' && n.to === 'admin') || (user.role === 'approver' && n.to === 'approver')),
  );
  const markRead = (id?: string) => {
    const ids = myNotices.filter((x) => !x.read && (!id || x.id === id)).map((x) => x.id);
    setNotices((n) => n.map((x) => (ids.includes(x.id) ? { ...x, read: true } : x)));
    if (ids.length) write('Notification', (c) => c.from('notices').update({ read: true }).in('id', ids));
  };
  // Deletes this user's notifications (for admins, also the shared admin ones).
  const clearNotices = () => {
    const ids = myNotices.map((x) => x.id);
    if (!ids.length) return;
    setNotices((n) => n.filter((x) => !ids.includes(x.id)));
    write('Clearing notifications', (c) => c.from('notices').delete().in('id', ids));
  };

  return {
    ready,
    path,
    user,
    users,
    products,
    otp,
    verifs,
    logs,
    notices: myNotices,
    settings,
    setSettings,
    theme,
    setTheme,
    toasts,
    dismissToast,
    toast,
    loginNotice,
    setLoginNotice,
    login,
    logout,
    changePassword,
    log,
    notify,
    saveProduct,
    loadMedia,
    setProductArchived,
    deleteProduct,
    saveUser,
    patchUser,
    deleteUser,
    updateProfile,
    setOwnPassword,
    canAccess,
    unlockExpiry,
    myRequest,
    requestOtp,
    decideOtp,
    resendOtp,
    verifyOtp,
    attemptsLeft,
    saveVerification,
    setVerifArchived,
    deleteVerif,
    markRead,
    clearNotices,
  };
}

type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const v = useStoreValue();
  const memo = useMemo(() => v, [v]);
  return <Ctx.Provider value={memo}>{children}</Ctx.Provider>;
}
export const useStore = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('StoreProvider missing');
  return c;
};

// Makes sure a shown product has its pictures: starts loading them if only its light copy
// (loaded at sign-in) is there. The product re-renders with them once they arrive.
export function useProductMedia(p: Product | undefined) {
  const { loadMedia } = useStore();
  const id = p?.id;
  const loaded = !!p?.mediaLoaded;
  useEffect(() => {
    if (id && !loaded) loadMedia(id);
  }, [id, loaded, loadMedia]);
}
