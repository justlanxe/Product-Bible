import type { Product } from '@/lib/types';
export const assignLabel = (a: Product['assignedRole']) =>
  a === 'qa' ? 'Quality / Check Assurance' : a === 'lab' ? 'Laboratory' : 'QA + Laboratory';
export const assignShort = (a: Product['assignedRole']) =>
  a === 'qa' ? 'QA' : a === 'lab' ? 'Laboratory' : 'QA + Lab';
export const includes = (hay: (string | undefined)[], q: string) =>
  !q || hay.some((h) => h?.toLowerCase().includes(q.toLowerCase()));
