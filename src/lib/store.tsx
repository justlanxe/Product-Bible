import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { LogEntry, Notice, OtpRequest, Product, Role, Settings, ThemeMode, User, Verification } from '@/lib/types';
import { initialLogs, initialNotices, initialOtp, initialProducts, initialSettings, initialUsers, initialVerifications } from '@/services/data';

export const now = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` };
};
const stamp = () => {
  const n = now();
  return `${n.date} ${n.time}`;
};
let seq = 100;
const uid = (p: string) => `${p}${++seq}${Date.now().toString(36).slice(-3)}`;

export type ToastKind = 'success' | 'error' | 'info' | 'warning';
interface Toast {
  id: number;
  kind: ToastKind;
  msg: string;
}

export const homePath = (r: Role) => `/${r}`;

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
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [otp, setOtp] = useState<OtpRequest[]>(initialOtp);
  const [verifs, setVerifs] = useState<Verification[]>(initialVerifications);
  const [logs, setLogs] = useState<LogEntry[]>(initialLogs);
  const [notices, setNotices] = useState<Notice[]>(initialNotices);
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [userId, setUserId] = useState<string | null>(null);
  const [expiry, setExpiry] = useState(0);
  const [unlocks, setUnlocks] = useState<Record<string, number>>({});
  const [fails, setFails] = useState<Record<string, number>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [loginNotice, setLoginNotice] = useState<{ kind: ToastKind; msg: string } | null>(null);
  const [theme, setThemeState] = useState<ThemeMode>(() => (localStorage.getItem('opc-theme') as ThemeMode) || 'system');

  const user = users.find((x) => x.id === userId) ?? null;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches));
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

  const log = useCallback((e: Omit<LogEntry, 'id' | 'date' | 'time'>) => {
    setLogs((l) => [{ id: uid('l'), ...now(), ...e }, ...l]);
  }, []);
  const notify = useCallback((to: string, title: string, desc: string, icon: string) => {
    setNotices((n) => [{ id: uid('n'), to, title, desc, when: stamp(), read: false, icon }, ...n]);
  }, []);
  const actor = (): { user: string; role: Role } => ({ user: user?.name ?? 'Unknown', role: user?.role ?? 'admin' });

  // ---- auth ----
  const login = (username: string, password: string): string | null => {
    const found = users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase() || x.email.toLowerCase() === username.trim().toLowerCase());
    if (!found || found.archived || found.password !== password) {
      if (found && found.password !== password) log({ user: found.name, role: found.role, action: 'Login Failed', module: 'Authentication', description: `${found.name} entered an incorrect password.`, status: 'Failed' });
      return found && found.password !== password ? 'Incorrect password.' : 'We could not find an account with those details.';
    }
    if (!found.active) return 'This account has been deactivated. Please contact your administrator.';
    setUsers((us) => us.map((x) => (x.id === found.id ? { ...x, lastLogin: stamp() } : x)));
    setUserId(found.id);
    setExpiry(Date.now() + settings.sessionMinutes * 60000);
    setLoginNotice(null);
    setLogs((l) => [{ id: uid('l'), ...now(), user: found.name, role: found.role, action: 'Login', module: 'Authentication', description: `${found.name} signed in.`, status: 'Success' }, ...l]);
    navigate(homePath(found.role));
    return null;
  };
  const logout = (reason?: { kind: ToastKind; msg: string }) => {
    if (user) log({ ...actor(), action: 'Logout', module: 'Authentication', description: reason ? reason.msg : `${user.name} signed out.`, status: reason?.kind === 'error' ? 'Warning' : 'Success' });
    setUserId(null);
    setUnlocks({});
    setFails({});
    setLoginNotice(reason ?? null);
    navigate('/');
  };
  const extendSession = () => setExpiry(Date.now() + settings.sessionMinutes * 60000);

  // ---- products ----
  const saveProduct = (p: Product, isNew: boolean) => {
    setProducts((ps) => (isNew ? [p, ...ps] : ps.map((x) => (x.id === p.id ? p : x))));
    log({ ...actor(), action: isNew ? 'Create' : 'Update', module: 'Products', description: `Super Admin ${isNew ? 'created' : 'updated'} ${p.name}.`, status: 'Success' });
    const targets = p.assignedUser ? [p.assignedUser] : users.filter((x) => x.active && !x.archived && (p.assignedRole === 'both' ? x.role !== 'admin' : x.role === p.assignedRole)).map((x) => x.id);
    if (settings.nAssign) targets.forEach((t) => notify(t, isNew ? 'Product assigned' : 'Product updated', `${p.name} (${p.code}) ${isNew ? 'was assigned to you.' : 'was updated.'}`, 'bi-box-seam'));
  };
  const setProductArchived = (id: string, archived: boolean) => {
    const p = products.find((x) => x.id === id);
    setProducts((ps) => ps.map((x) => (x.id === id ? { ...x, archived } : x)));
    if (p) log({ ...actor(), action: archived ? 'Archive' : 'Restore', module: 'Archive', description: `Super Admin ${archived ? 'archived' : 'restored'} ${p.name}.`, status: 'Warning' });
  };
  const deleteProduct = (id: string) => {
    const p = products.find((x) => x.id === id);
    setProducts((ps) => ps.filter((x) => x.id !== id));
    if (p) log({ ...actor(), action: 'Delete', module: 'Products', description: `Super Admin permanently deleted ${p.name}.`, status: 'Warning' });
  };

  // ---- users ----
  const saveUser = (u: User, isNew: boolean) => {
    setUsers((us) => (isNew ? [...us, u] : us.map((x) => (x.id === u.id ? u : x))));
    log({ ...actor(), action: isNew ? 'Create' : 'Update', module: 'Accounts', description: `Super Admin ${isNew ? 'created' : 'updated'} account ${u.username}.`, status: 'Success' });
  };
  const patchUser = (id: string, patch: Partial<User>, action: string) => {
    const u = users.find((x) => x.id === id);
    setUsers((us) => us.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    if (u) log({ ...actor(), action, module: 'Accounts', description: `Super Admin ${({ Reset: 'reset the password of', Activate: 'activated', Deactivate: 'deactivated', Archive: 'archived', Restore: 'restored' } as Record<string, string>)[action] ?? action.toLowerCase()} account ${u.username}.`, status: 'Warning' });
  };
  const deleteUser = (id: string) => {
    const u = users.find((x) => x.id === id);
    setUsers((us) => us.filter((x) => x.id !== id));
    if (u) log({ ...actor(), action: 'Delete', module: 'Accounts', description: `Super Admin permanently deleted account ${u.username}.`, status: 'Warning' });
  };
  const updateProfile = (patch: Partial<User>) => {
    if (!user) return;
    setUsers((us) => us.map((x) => (x.id === user.id ? { ...x, ...patch } : x)));
  };

  // ---- protection ----
  const unlockKey = (pid: string) => `${userId}:${pid}`;
  const unlockExpiry = (pid: string) => unlocks[unlockKey(pid)] ?? 0;
  const canAccess = (p: Product) => !user || user.role === 'admin' || !p.protect.enabled || unlockExpiry(p.id) > Date.now();
  const myRequest = (pid: string) => otp.find((r) => r.userId === userId && r.productId === pid && !r.used && r.status !== 'Rejected') ?? otp.find((r) => r.userId === userId && r.productId === pid);

  const requestOtp = (pid: string) => {
    if (!user) return;
    const p = products.find((x) => x.id === pid);
    if (!p) return;
    const n = now();
    setOtp((o) => [{ id: uid('r'), userId: user.id, productId: pid, ...n, status: 'Pending' }, ...o]);
    log({ ...actor(), action: 'OTP Request', module: 'Security', description: `${user.name} requested access to ${p.name}.`, status: 'Warning' });
    if (settings.nOtp) notify('admin', 'New OTP request', `${user.name} requested access to ${p.code}.`, 'bi-key');
    toast('info', 'Request sent. A Super Admin will review it shortly.');
  };
  const decideOtp = (id: string, approve: boolean) => {
    const r = otp.find((x) => x.id === id);
    if (!r) return;
    const p = products.find((x) => x.id === r.productId);
    const code = approve ? String(Math.floor(100000 + Math.random() * 900000)) : undefined;
    setOtp((o) => o.map((x) => (x.id === id ? { ...x, status: approve ? 'Approved' : 'Rejected', code, decidedAt: stamp() } : x)));
    const who = users.find((x) => x.id === r.userId);
    log({ ...actor(), action: approve ? 'Approve' : 'Reject', module: 'OTP Approvals', description: `Super Admin ${approve ? 'approved' : 'rejected'} OTP request from ${who?.name} for ${p?.name}.`, status: approve ? 'Success' : 'Failed' });
    notify(r.userId, approve ? 'OTP approved' : 'OTP rejected', approve ? `Access to ${p?.code} approved. Your one-time code is ${code}.` : `Your request for ${p?.code} was rejected.`, approve ? 'bi-unlock' : 'bi-x-circle');
    toast(approve ? 'success' : 'info', approve ? 'Request approved. A one-time code was sent to the user.' : 'Request rejected.');
  };
  const resendOtp = (pid: string) => {
    const r = otp.find((x) => x.userId === userId && x.productId === pid && x.status === 'Approved' && !x.used);
    const p = products.find((x) => x.id === pid);
    if (r && p && user) notify(user.id, 'OTP re-sent', `Your one-time code for ${p.code} is ${r.code}.`, 'bi-key');
    toast('info', 'A new copy of your code was sent to your notifications.');
  };
  const verifyOtp = (pid: string, code: string): { ok: boolean; left: number; lockedOut: boolean } => {
    const p = products.find((x) => x.id === pid);
    if (!p || !user) return { ok: false, left: 0, lockedOut: false };
    const max = p.protect.maxAttempts || settings.otpAttempts;
    const req = otp.find((r) => r.userId === user.id && r.productId === pid && r.status === 'Approved' && !r.used && r.code === code);
    const accessOk = !p.protect.otp && code === p.protect.accessCode;
    if (req || accessOk) {
      if (req) setOtp((o) => o.map((x) => (x.id === req.id ? { ...x, used: true } : x)));
      setUnlocks((u) => ({ ...u, [unlockKey(pid)]: Date.now() + 3600000 }));
      setFails((f) => ({ ...f, [pid]: 0 }));
      log({ ...actor(), action: 'OTP Verified', module: 'Security', description: `${user.name} verified OTP and unlocked ${p.name}.`, status: 'Success' });
      return { ok: true, left: max, lockedOut: false };
    }
    const n = (fails[pid] ?? 0) + 1;
    setFails((f) => ({ ...f, [pid]: n }));
    log({ ...actor(), action: 'OTP Failed', module: 'Security', description: `User failed OTP verification for ${p.name}.`, status: 'Failed' });
    if (n >= max) {
      if (settings.nOtp) notify('admin', 'OTP lockout', `${user.name} was logged out after ${max} failed OTP attempts on ${p.code}.`, 'bi-shield-exclamation');
      logout({ kind: 'error', msg: `Maximum OTP attempts reached. You have been logged out for security.` });
      return { ok: false, left: 0, lockedOut: true };
    }
    return { ok: false, left: max - n, lockedOut: false };
  };
  const attemptsLeft = (pid: string) => (products.find((x) => x.id === pid)?.protect.maxAttempts ?? settings.otpAttempts) - (fails[pid] ?? 0);

  // ---- verification ----
  const saveVerification = (v: Verification) => {
    setVerifs((vs) => (vs.some((x) => x.id === v.id) ? vs.map((x) => (x.id === v.id ? v : x)) : [v, ...vs]));
    const p = products.find((x) => x.id === v.productId);
    if (v.status === 'Submitted') {
      log({ ...actor(), action: v.role === 'qa' ? 'Verify' : 'Submit', module: 'Verification', description: v.role === 'qa' ? `QA user verified ${p?.name}.` : `Laboratory user submitted formulation result for ${p?.name}.`, status: v.result === 'Passed' ? 'Success' : v.result === 'Failed' ? 'Failed' : 'Warning' });
      if (settings.nVerify) notify('admin', 'Verification completed', `${user?.name} submitted a ${v.result.toLowerCase()} result for ${p?.code}.`, 'bi-clipboard-check');
    }
  };
  const setVerifArchived = (id: string, archived: boolean) => setVerifs((vs) => vs.map((x) => (x.id === id ? { ...x, archived } : x)));
  const deleteVerif = (id: string) => setVerifs((vs) => vs.filter((x) => x.id !== id));

  const markRead = (id?: string) => setNotices((n) => n.map((x) => (!id || x.id === id ? { ...x, read: true } : x)));
  const myNotices = notices.filter((n) => user && (n.to === user.id || (user.role === 'admin' && n.to === 'admin')));

  return {
    path, user, users, products, otp, verifs, logs, notices: myNotices, settings, setSettings, theme, setTheme, expiry,
    toasts, dismissToast, toast, loginNotice, setLoginNotice,
    login, logout, extendSession, log, notify,
    saveProduct, setProductArchived, deleteProduct, saveUser, patchUser, deleteUser, updateProfile,
    canAccess, unlockExpiry, myRequest, requestOtp, decideOtp, resendOtp, verifyOtp, attemptsLeft,
    saveVerification, setVerifArchived, deleteVerif, markRead,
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
