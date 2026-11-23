import { useState, type ReactNode } from 'react';
import { homePath, navigate, useStore } from '@/lib/store';
import { ROLE_LABEL, type Role, type ThemeMode, type User } from '@/lib/types';
import { LogoMark } from '@/components/LogoMark';
import { Button, Dropdown, I, MenuItem, Modal, cx } from '@/components/ui';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  badge?: number;
}

export const navFor = (role: Role, pending: number): NavItem[] => {
  const b = `/${role}`;
  if (role === 'admin')
    return [
      { to: b, label: 'Dashboard', icon: 'speedometer2' },
      { to: `${b}/products`, label: 'Products', icon: 'box-seam' },
      { to: `${b}/accounts`, label: 'Users', icon: 'people' },
      { to: `${b}/otp`, label: 'OTP Approvals', icon: 'key', badge: pending },
      { to: `${b}/reports`, label: 'Monthly Reports', icon: 'calendar3' },
      { to: `${b}/logs`, label: 'Activity Logs', icon: 'clock-history' },
      { to: `${b}/archive`, label: 'Archive', icon: 'archive' },
      { to: `${b}/settings`, label: 'System Settings', icon: 'gear' },
      { to: `${b}/profile`, label: 'Profile', icon: 'person-circle' },
    ];
  if (role === 'approver')
    return [
      { to: b, label: 'Dashboard', icon: 'speedometer2' },
      { to: `${b}/products`, label: 'Product Approvals', icon: 'patch-check', badge: pending },
      { to: `${b}/reports`, label: 'Monthly Reports', icon: 'calendar3' },
      { to: `${b}/profile`, label: 'Profile', icon: 'person-circle' },
    ];
  return [
    { to: b, label: 'Dashboard', icon: 'speedometer2' },
    { to: `${b}/profile`, label: 'Profile', icon: 'person-circle' },
  ];
};

export const Logo = ({ light, large }: { light?: boolean; large?: boolean }) => {
  const { settings } = useStore();
  // Set like the company signage: the first word large ("ORACLE"), the rest small and widely
  // spaced underneath ("PETROLEUM"). A trailing "Corp." is left off the wordmark.
  const [first = '', ...rest] = settings.companyName.trim().split(/\s+/);
  const second = rest.filter((w) => !/^(corp|corporation|inc|co)\.?$/i.test(w)).join(' ');
  return (
    <span className={cx('flex items-center', large ? 'flex-col gap-3 text-center' : 'min-w-0 gap-2.5')}>
      <LogoMark className={cx('shrink-0', large ? 'size-20' : 'size-10')} />
      <span
        aria-label={settings.companyName}
        className={cx('min-w-0 font-brand uppercase leading-none', light ? 'text-white' : 'text-fg')}
      >
        <span className={cx('block font-semibold tracking-[0.04em]', large ? 'text-4xl' : 'text-xl')}>{first}</span>
        {second && (
          <span
            className={cx(
              'block font-medium',
              large ? 'mt-1.5 text-sm tracking-[0.42em]' : 'mt-1 text-[9.5px] tracking-[0.36em]',
              light ? 'text-white/80' : 'text-muted',
            )}
          >
            {second}
          </span>
        )}
        {large && (
          <span className="mt-3 block text-sm font-semibold normal-case tracking-[0.06em] text-brand-2">
            {settings.systemName}
          </span>
        )}
      </span>
    </span>
  );
};

function ThemeMenu() {
  const { theme, setTheme } = useStore();
  const opts: [ThemeMode, string, string][] = [
    ['light', 'Light mode', 'sun'],
    ['dark', 'Dark mode', 'moon-stars'],
    ['system', 'System default', 'display'],
  ];
  return (
    <Dropdown
      label="Change theme"
      width="w-48"
      trigger={
        <span className="grid size-10 place-items-center text-lg text-muted hover:text-fg">
          <I n={theme === 'dark' ? 'moon-stars' : theme === 'light' ? 'sun' : 'circle-half'} />
        </span>
      }
    >
      {(close) =>
        opts.map(([k, l, ic]) => (
          <MenuItem
            key={k}
            icon={ic}
            active={theme === k}
            onClick={() => {
              setTheme(k);
              close();
            }}
          >
            {l}
          </MenuItem>
        ))
      }
    </Dropdown>
  );
}

function Notifications() {
  const { notices, markRead, clearNotices } = useStore();
  const unread = notices.filter((n) => !n.read).length;
  return (
    <Dropdown
      label={`Notifications, ${unread} unread`}
      width="w-[min(22rem,calc(100vw-2rem))]"
      trigger={
        <span className="relative grid size-10 place-items-center text-lg text-muted hover:text-fg">
          <I n="bell" />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-white dark:text-red-950">
              {unread}
            </span>
          )}
        </span>
      }
    >
      {() => (
        <div>
          <div className="flex items-center justify-between px-3 py-2">
            <b className="text-sm">Notifications</b>
            {notices.length > 0 && (
              <div className="flex items-center gap-3">
                {unread > 0 && (
                  <button onClick={() => markRead()} className="text-xs font-semibold text-brand hover:underline">
                    Mark all as read
                  </button>
                )}
                <button
                  onClick={() => clearNotices()}
                  className="flex items-center gap-1 text-xs font-semibold text-danger hover:underline"
                >
                  <I n="trash" />
                  Clear all
                </button>
              </div>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notices.length === 0 && (
              <p className="px-3 py-8 text-center text-sm text-muted">
                <I n="bell-slash" className="mb-2 block text-2xl" />
                You are all caught up.
              </p>
            )}
            {notices.map((n) => (
              <button
                key={n.id}
                onClick={() => markRead(n.id)}
                className="flex w-full gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-soft"
              >
                <span
                  className={cx(
                    'mt-0.5 grid size-8 shrink-0 place-items-center rounded-full',
                    n.read ? 'bg-soft text-muted' : 'bg-tint text-okt',
                  )}
                >
                  <I n={n.icon} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {n.title}
                    {!n.read && <span className="size-2 rounded-full bg-brand-2" aria-label="Unread" />}
                  </span>
                  <span className="block text-xs text-muted">{n.desc}</span>
                  <span className="mt-0.5 block text-[11px] text-muted/80">{n.when}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Dropdown>
  );
}

export const initials = (n: string) =>
  n
    .split(' ')
    .map((x) => x[0])
    .slice(0, 2)
    .join('');

// The user's profile photo, or their initials when they have none.
export function Avatar({ user, className }: { user: Pick<User, 'name' | 'photo'>; className?: string }) {
  return user.photo ? (
    /* eslint-disable-next-line @next/next/no-img-element -- uploaded data-URL image */
    <img src={user.photo} alt="" className={cx('rounded-full object-cover', className)} />
  ) : (
    <span className={cx('grid place-items-center rounded-full bg-brand font-bold text-brand-fg', className)}>
      {initials(user.name)}
    </span>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { user, path, otp, logout, settings, products, review } = useStore();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  // Close the mobile drawer after navigating.
  const [lastPath, setLastPath] = useState(path);
  if (lastPath !== path) {
    setLastPath(path);
    setDrawer(false);
  }
  if (!user) return null;
  // The menu badge: OTP requests waiting for a Super Admin, or products waiting for an Approver.
  const pending =
    user.role === 'approver'
      ? products.filter((p) => !p.archived && review(p).status === 'Awaiting approval').length
      : otp.filter((r) => r.status === 'Pending').length;
  const items = navFor(user.role, pending);
  // QA and Laboratory work from the dashboard alone: no side menu; the name menu holds Profile and Logout.
  const staff = user.role === 'qa' || user.role === 'lab';
  const isActive = (to: string) => (to === `/${user.role}` ? path === to : path === to || path.startsWith(to + '/'));

  const nav = (compact: boolean) => (
    <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {items.map((it) => (
        <a
          key={it.to}
          href={`#${it.to}`}
          aria-current={isActive(it.to) ? 'page' : undefined}
          className={cx(
            'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
            isActive(it.to) ? 'bg-brand-2 text-side' : 'text-side-fg hover:bg-white/10 hover:text-white',
            compact && 'justify-center px-0',
          )}
        >
          <I n={it.icon} className="text-base" />
          {!compact && <span className="flex-1 truncate">{it.label}</span>}
          {!compact && !!it.badge && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-amber-950">
              {it.badge}
            </span>
          )}
          {compact && !!it.badge && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-amber-400" />}
          {compact && (
            <span
              role="tooltip"
              className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-xs text-white opacity-0 shadow-lg group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              {it.label}
            </span>
          )}
        </a>
      ))}
    </nav>
  );
  const foot = (compact: boolean) => (
    <div className="space-y-1 border-t border-white/10 p-3">
      <button
        onClick={() => setConfirmOut(true)}
        className={cx(
          'group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-side-fg transition hover:bg-white/10 hover:text-white',
          compact && 'justify-center px-0',
        )}
      >
        <I n="box-arrow-right" className="text-base" />
        {!compact ? (
          'Logout'
        ) : (
          <span
            role="tooltip"
            className="pointer-events-none absolute left-full z-50 ml-3 rounded bg-slate-900 px-2 py-1 text-xs text-white opacity-0 group-hover:opacity-100"
          >
            Logout
          </span>
        )}
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-bg">
      {!staff && (
        <aside
          className={cx(
            'fixed inset-y-0 left-0 z-40 hidden flex-col bg-side transition-[width] duration-200 lg:flex',
            collapsed ? 'w-18' : 'w-64',
          )}
        >
          <div className={cx('flex min-h-16 items-center border-b border-white/10', collapsed ? 'justify-center' : 'px-4 py-3')}>
            {collapsed ? (
              <LogoMark className="size-10 shrink-0" />
            ) : (
              <Logo light />
            )}
          </div>
          {!collapsed && (
            <div className="px-6 pt-7 text-xs font-semibold uppercase tracking-widest text-side-fg/60">Workspace</div>
          )}
          {nav(collapsed)}
          {!collapsed && (
            <div className="mx-5 mb-6 rounded-lg border border-white/10 p-4 text-xs leading-relaxed text-side-fg">
              <I n="shield-lock" className="mb-2 block text-lg text-brand-2" />
              <span className="block font-semibold text-white">Controlled access environment</span>
              Confidential product information.
              <br />
              Authorized personnel only.
            </div>
          )}
          {foot(collapsed)}
        </aside>
      )}

      {drawer && !staff && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/60" onClick={() => setDrawer(false)} />
          <aside className="pop absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-side">
            <div className="flex min-h-16 items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <Logo light />
              <button aria-label="Close navigation" onClick={() => setDrawer(false)} className="text-side-fg">
                <I n="x-lg" className="text-xl" />
              </button>
            </div>
            {nav(false)}
            {foot(false)}
          </aside>
        </div>
      )}

      <div className={cx('transition-[padding] duration-200', !staff && (collapsed ? 'lg:pl-18' : 'lg:pl-64'))}>
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-card/90 px-4 backdrop-blur sm:px-6">
          {staff ? (
            <a href={`#/${user.role}`} aria-label="Go to dashboard" className="shrink-0">
              <Logo />
            </a>
          ) : (
            <>
              <button
                aria-label="Open navigation"
                onClick={() => setDrawer(true)}
                className="grid size-10 place-items-center rounded-lg text-xl text-muted hover:bg-soft lg:hidden"
              >
                <I n="list" />
              </button>
              <button
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-pressed={collapsed}
                onClick={() => setCollapsed(!collapsed)}
                className="hidden size-10 place-items-center rounded-lg text-xl text-muted hover:bg-soft lg:grid"
              >
                <I n={collapsed ? 'layout-sidebar-inset' : 'layout-sidebar-inset-reverse'} />
              </button>
            </>
          )}
          <div className={cx('ml-1 hidden min-w-0 md:block', staff && 'ml-4 border-l border-line pl-4')}>
            <p className="truncate font-brand text-sm font-semibold tracking-[0.03em]">{settings.systemName}</p>
            <p className="text-xs text-muted">{ROLE_LABEL[user.role]}</p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <ThemeMenu />
            <Notifications />

            {(() => {
              const me = (
                <span className="flex items-center gap-2.5 py-1 pl-1 pr-2">
                  <Avatar user={user} className="size-9 text-sm" />
                  <span className="hidden text-left leading-tight sm:block">
                    <span className="block text-sm font-semibold">{user.name}</span>
                    <span className="block text-xs text-muted">{ROLE_LABEL[user.role]}</span>
                  </span>
                  {staff && <I n="chevron-down" className="text-xs text-muted" />}
                </span>
              );
              return staff ? (
                <Dropdown label="Account menu" width="w-60" trigger={me}>
                  {(close) => (
                    <>
                      <div className="border-b border-line px-3 pb-2.5 pt-1.5">
                        <p className="truncate text-sm font-semibold">{user.name}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                      <div className="py-1">
                        {/* Settings: the profile page, where the name and password are changed. */}
                        <MenuItem
                          icon="gear"
                          active={path === `/${user.role}/profile`}
                          onClick={() => {
                            close();
                            navigate(`/${user.role}/profile`);
                          }}
                        >
                          Settings
                        </MenuItem>
                      </div>
                      <div className="border-t border-line pt-1">
                        <MenuItem
                          icon="box-arrow-right"
                          danger
                          onClick={() => {
                            close();
                            setConfirmOut(true);
                          }}
                        >
                          Logout
                        </MenuItem>
                      </div>
                    </>
                  )}
                </Dropdown>
              ) : (
                me
              );
            })()}
          </div>
        </header>
        <main className="mx-auto max-w-350 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <Modal
        open={confirmOut}
        onClose={() => setConfirmOut(false)}
        title="Sign out?"
        icon="box-arrow-right"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmOut(false)}>
              Cancel
            </Button>
            <Button variant="danger" icon="box-arrow-right" onClick={() => logout()}>
              Logout
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">Any unsaved work and unlocked protected products will be closed.</p>
      </Modal>
    </div>
  );
}

export function NotAuthorized() {
  const { user } = useStore();
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="max-w-md text-center">
        <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-danger-tint text-3xl text-danger">
          <I n="shield-x" />
        </span>
        <h1 className="text-xl font-bold">You are not authorized to access this page.</h1>
        <p className="mt-2 text-sm text-muted">This area belongs to another role. This attempt has been recorded.</p>
        {user && (
          <Button className="mt-5" icon="house" onClick={() => navigate(homePath(user.role))}>
            Go to my dashboard
          </Button>
        )}
      </div>
    </div>
  );
}
