// Converts between the app's objects (camelCase) and Supabase rows (snake_case).
// Only type imports here, so scripts/seed-supabase.ts can reuse it under plain Node.
import type { Formulas, LogEntry, Notice, OtpRequest, Product, ProductSheet, Settings, User, Verification } from '@/lib/types';

type Row = Record<string, unknown>;
const noSheet: ProductSheet = {
  itemCode: '', pdn: '', completionDate: '', stickerApproval: '', boxApproval: '', formulation: '', notedBy: '', preparedBy: '', approvedBy: '',
};
const noFormula = { description: '', msds: '' };
const toFormulas = (v: unknown): Formulas => {
  const f = (v ?? {}) as Partial<Formulas>;
  return { standard: { ...noFormula, ...f.standard }, special: { ...noFormula, ...f.special } };
};

export const toUser = (r: Row): User => ({
  id: r.id as string, name: r.name as string, email: r.email as string, username: r.username as string, password: '',
  role: r.role as User['role'], active: r.active as boolean, archived: r.archived as boolean, phone: r.phone as string,
  lastLogin: r.last_login as string, created: r.created as string, photo: (r.photo as string | null) ?? '',
  mustChangePassword: !!r.must_change_password,
});
export const fromUser = (u: User) => ({
  id: u.id, name: u.name, email: u.email, username: u.username, role: u.role, active: u.active, archived: u.archived,
  phone: u.phone, last_login: u.lastLogin, created: u.created, photo: u.photo,
  must_change_password: u.mustChangePassword,
});

export const toProduct = (r: Row): Product => ({
  id: r.id as string, code: r.code as string, name: r.name as string, image: r.image as string, category: r.category as string,
  status: r.status as Product['status'], archived: r.archived as boolean, created: r.created as string, updated: r.updated as string,
  qa: r.qa as Product['qa'], lab: r.lab as Product['lab'], assignedRole: r.assigned_role as Product['assignedRole'],
  assignedUser: (r.assigned_user as string | null) ?? '', updatedBy: (r.updated_by as string | null) ?? undefined,
  protect: r.protect as Product['protect'], hotspots: r.hotspots as Product['hotspots'],
  boxImage: (r.box_image as string | null) ?? '', boxHotspots: (r.box_hotspots as Product['hotspots']) ?? [],
  sheet: { ...noSheet, ...((r.sheet as Partial<ProductSheet> | null) ?? {}) },
  formulas: toFormulas(r.formulas),
  mediaLoaded: true,
  hasBoxImage: !!r.box_image,
});
// A row of the products_light view (or a live-update row): everything but the pictures.
export const toLightProduct = (r: Row): Product => {
  const strip = (hs: unknown) => ((hs as Product['hotspots']) ?? []).map((h) => ({ ...h, photo: undefined }));
  return {
    ...toProduct(r),
    image: '',
    boxImage: '',
    hotspots: strip(r.hotspots),
    boxHotspots: strip(r.box_hotspots),
    mediaLoaded: false,
    hasBoxImage: 'has_box_image' in r ? !!r.has_box_image : !!r.box_image,
  };
};
export const fromProduct = (p: Product) => ({
  id: p.id, code: p.code, name: p.name, image: p.image, category: p.category, status: p.status, archived: p.archived,
  created: p.created, updated: p.updated, qa: p.qa, lab: p.lab, assigned_role: p.assignedRole, assigned_user: p.assignedUser || null,
  updated_by: p.updatedBy ?? null, protect: p.protect, hotspots: p.hotspots ?? [],
  box_image: p.boxImage ?? '', box_hotspots: p.boxHotspots ?? [], sheet: p.sheet ?? noSheet,
  formulas: toFormulas(p.formulas),
});

export const toOtp = (r: Row): OtpRequest => ({
  id: r.id as string, userId: r.user_id as string, productId: r.product_id as string, date: r.date as string, time: r.time as string,
  status: r.status as OtpRequest['status'], code: (r.code as string | null) ?? undefined,
  decidedAt: (r.decided_at as string | null) ?? undefined, decidedBy: (r.decided_by as string | null) ?? undefined, used: r.used as boolean, reason: (r.reason as string | null) ?? '', scope: (r.scope as OtpRequest['scope']) ?? 'product',
  hotspotId: (r.hotspot_id as string | null) ?? undefined,
});
export const fromOtp = (o: OtpRequest) => ({
  id: o.id, user_id: o.userId, product_id: o.productId, date: o.date, time: o.time, status: o.status,
  code: o.code ?? null, decided_at: o.decidedAt ?? null, used: o.used ?? false, reason: o.reason ?? '', scope: o.scope ?? 'product',
  hotspot_id: o.hotspotId ?? null,
});

export const toVerification = (r: Row): Verification => ({
  id: r.id as string, productId: r.product_id as string, userId: (r.user_id as string | null) ?? '', userName: (r.user_name as string) || undefined, role: r.role as Verification['role'],
  date: r.date as string, result: r.result as Verification['result'], remarks: r.remarks as string,
  status: r.status as Verification['status'], archived: r.archived as boolean, entries: r.entries as Verification['entries'],
});
export const fromVerification = (v: Verification) => ({
  id: v.id, product_id: v.productId, user_id: v.userId || null, role: v.role, date: v.date, result: v.result, remarks: v.remarks,
  status: v.status, archived: v.archived, entries: v.entries,
});

export const toLog = (r: Row): LogEntry => ({
  id: r.id as string, user: r.user_name as string, role: r.role as LogEntry['role'], action: r.action as string,
  module: r.module as string, description: r.description as string, date: r.date as string, time: r.time as string,
  status: r.status as LogEntry['status'],
});
export const fromLog = (l: LogEntry) => ({
  id: l.id, user_name: l.user, role: l.role, action: l.action, module: l.module, description: l.description,
  date: l.date, time: l.time, status: l.status,
});

export const toNotice = (r: Row): Notice => ({
  id: r.id as string, to: r.to_id as string, title: r.title as string, desc: r.descr as string, when: r.when_at as string,
  read: r.read as boolean, icon: r.icon as string,
});
export const fromNotice = (n: Notice) => ({ id: n.id, to_id: n.to, title: n.title, descr: n.desc, when_at: n.when, read: n.read, icon: n.icon });

export const toSettings = (r: Row, fallback: Settings): Settings => ({ ...fallback, ...(r.data as Partial<Settings>) });
