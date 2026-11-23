import { useEffect } from 'react';
import { StoreProvider, useStore, homePath } from '@/lib/store';
import { Shell, NotAuthorized } from '@/layouts/layout';
import { ToastHost } from '@/components/ui';
import Login from '@/views/Login';
import SetPassword from '@/views/SetPassword';
import Profile from '@/views/Profile';
import Settings from '@/views/admin/Settings';
import AdminDashboard from '@/views/admin/Dashboard';
import Products from '@/views/admin/Products';
import ProductForm from '@/views/admin/ProductForm';
import ProductDetail from '@/views/admin/ProductDetail';
import Accounts from '@/views/admin/Accounts';
import OtpApprovals from '@/views/admin/OtpApprovals';
import Logs from '@/views/admin/Logs';
import Archive from '@/views/admin/Archive';
import Reports from '@/views/Reports';
import ApproverDashboard from '@/views/approver/Dashboard';
import ApproverProducts from '@/views/approver/Products';
import ApproverReview from '@/views/approver/Review';
import StaffDashboard from '@/views/staff/Dashboard';
import { StaffProducts, CheckIndex, ProtectedList, History } from '@/views/staff/Lists';
import Access from '@/views/staff/Access';
import ProductView from '@/views/staff/ProductView';
import Check from '@/views/staff/Check';

function Router() {
  const { ready, user, path, log } = useStore();
  const [clean, query = ''] = path.split('?');
  const seg = clean.split('/').filter(Boolean);
  const [root, page, arg, arg2] = seg;
  const wrong = !!user && !!root && root !== user.role;

  useEffect(() => {
    if (user && !root) window.location.hash = homePath(user.role);
  }, [user, root]);
  useEffect(() => {
    if (wrong)
      log({
        user: user!.name,
        role: user!.role,
        action: 'Unauthorized Access',
        module: 'Security',
        description: `${user!.name} tried to open /${seg.join('/')}.`,
        status: 'Failed',
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrong, clean]);

  if (!ready) return null;
  if (!user) return <Login />;
  if (user.mustChangePassword) return <SetPassword />;
  if (!root) return null;
  if (wrong)
    return (
      <Shell>
        <NotAuthorized />
      </Shell>
    );

  const next = new URLSearchParams(query).get('next') ?? 'view';
  let view: React.ReactNode = <NotAuthorized />;

  if (root === 'admin') {
    if (!page) view = <AdminDashboard />;
    else if (page === 'products')
      view = !arg ? (
        <Products />
      ) : arg === 'new' ? (
        <ProductForm />
      ) : arg2 === 'edit' ? (
        <ProductForm id={arg} />
      ) : (
        <ProductDetail id={arg} />
      );
    else if (page === 'accounts') view = <Accounts />;
    else if (page === 'otp') view = <OtpApprovals />;
    else if (page === 'reports') view = <Reports />;
    else if (page === 'logs') view = <Logs />;
    else if (page === 'archive') view = <Archive />;
    else if (page === 'settings') view = <Settings />;
    else if (page === 'profile') view = <Profile />;
  } else if (root === 'approver') {
    if (!page) view = <ApproverDashboard />;
    else if (page === 'products') view = arg ? <ApproverReview id={arg} /> : <ApproverProducts />;
    else if (page === 'reports') view = <Reports />;
    else if (page === 'profile') view = <Profile />;
  } else {
    if (!page) view = <StaffDashboard />;
    else if (page === 'products') view = <StaffProducts />;
    // QA records its inspection and the Laboratory its test results; both need a code first.
    else if (page === 'check') view = !arg ? <CheckIndex /> : <Check key={arg} id={arg} />;
    else if (page === 'product' && arg) view = <ProductView id={arg} />;
    else if (page === 'access' && arg) view = <Access key={arg} id={arg} next={next} />;
    else if (page === 'protected') view = <ProtectedList />;
    else if (page === 'history') view = <History />;
    else if (page === 'profile') view = <Profile />;
  }
  return <Shell>{view}</Shell>;
}

export default function App() {
  return (
    <StoreProvider>
      <Router />
      <ToastHost />
    </StoreProvider>
  );
}
