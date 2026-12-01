import type { Product } from '@/lib/types';
export const assignLabel = (a: Product['assignedRole']) =>
  a === 'qa' ? 'Quality / Check Assurance' : a === 'lab' ? 'Laboratory' : 'QA + Laboratory';
export const assignShort = (a: Product['assignedRole']) =>
  a === 'qa' ? 'QA' : a === 'lab' ? 'Laboratory' : 'QA + Lab';
export const includes = (hay: (string | undefined)[], q: string) =>
  !q || hay.some((h) => h?.toLowerCase().includes(q.toLowerCase()));

// How long a product or protected part stays open after its one-time code is entered, in
// minutes: the Super Admin's setting, kept between 5 minutes and 24 hours (default 1 hour).
export const accessMinutes = (s: { accessMinutes?: number }) =>
  Math.min(1440, Math.max(5, Math.round(s.accessMinutes || 60)));
// "1 hour", "45 minutes", "1 hour 30 minutes".
export const durationLabel = (min: number) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const part = (n: number, u: string) => `${n} ${u}${n === 1 ? '' : 's'}`;
  return [h && part(h, 'hour'), m && part(m, 'minute')].filter(Boolean).join(' ');
};
