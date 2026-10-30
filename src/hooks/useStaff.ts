import { useStore } from '@/lib/store';
import type { Product } from '@/lib/types';

export function useStaff() {
  const s = useStore();
  const role = s.user!.role as 'qa' | 'lab';
  const mine = s.products.filter(
    (p) =>
      !p.archived &&
      p.status === 'Active' &&
      (p.assignedRole === 'both' || p.assignedRole === role) &&
      (!p.assignedUser || p.assignedUser === s.user!.id),
  );
  const myVerifs = s.verifs.filter((v) => v.userId === s.user!.id && !v.archived);
  const submitted = myVerifs.filter((v) => v.status === 'Submitted');
  const done = (p: Product) => submitted.some((v) => v.productId === p.id);
  const draft = (p: Product) => myVerifs.find((v) => v.productId === p.id && v.status === 'Draft');
  const state = (p: Product) => (done(p) ? 'Verified' : draft(p) ? 'In Progress' : 'Pending');
  const protection = (p: Product): string =>
    !p.protect.enabled ? 'Unprotected' : s.canAccess(p) ? 'Unlocked' : 'Locked';
  const L =
    role === 'qa'
      ? {
          item: 'Product',
          items: 'Products',
          list: 'Gas Products',
          check: 'Check Assurance',
          result: 'Verification',
          submit: 'Submit Verification',
          assigned: 'Assigned Products',
          pending: 'Pending Checks',
          completed: 'Completed Checks',
          verified: 'Verified Products',
          date: 'Verification Date',
        }
      : {
          item: 'Formulation',
          items: 'Formulations',
          list: 'Formulations',
          check: 'Check Formulation',
          result: 'Result',
          submit: 'Submit Result',
          assigned: 'Assigned Formulations',
          pending: 'Pending Tests',
          completed: 'Completed Tests',
          verified: 'Verified Formulations',
          date: 'Test Date',
        };
  const open = (p: Product, next: 'view' | 'check' = 'view') => {
    const base = `/${role}`;
    // Laboratory has no results form: "Check Formulation" opens the product page with the
    // formulation unlocked, once an approved one-time code has been entered.
    const target = next === 'check' && role === 'qa' ? `${base}/check/${p.id}` : `${base}/product/${p.id}`;
    window.location.hash = (next === 'check' ? s.unlockExpiry(p.id) > Date.now() : s.canAccess(p))
      ? target
      : `${base}/access/${p.id}?next=${next}`;
  };
  return {
    ...s,
    role,
    mine,
    myVerifs,
    submitted,
    done,
    draft,
    state,
    protection,
    L,
    open,
  };
}
export const formulation = (p: Product) => `FRM-${p.code.replace(/^OPC-/, '')}`;
