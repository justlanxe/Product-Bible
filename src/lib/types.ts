export type Role = 'admin' | 'qa' | 'lab' | 'approver';
export type ThemeMode = 'light' | 'dark' | 'system';
export type ProductStatus = 'Active' | 'Inactive' | 'Pending' | 'Draft';
export type Verdict = 'Passed' | 'Failed' | 'Needs Revision';
export type OtpScope = 'product' | 'hotspot';

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'SuperAdmin',
  qa: 'Quality / Check Assurance',
  lab: 'Laboratory',
  approver: 'Approver',
};

export interface User {
  id: string;
  name: string;
  email: string;
  username: string;
  password: string;
  role: Role;
  active: boolean;
  archived: boolean;
  phone: string;
  lastLogin: string;
  created: string;
  photo?: string;
  // True after a Super Admin resets the password to the default; cleared once the user sets their own.
  mustChangePassword?: boolean;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  image: string;
  category: string; // The product brand (Settings › Product Brands).
  status: ProductStatus;
  archived: boolean;
  created: string;
  updated: string;
  qa: {
    description: string;
    specs: string;
    parameters: string;
    inspection: string;
    remarks: string;
  };
  lab: {
    description: string;
    formulation: string;
    specs: string;
    testing: string;
    details: string;
    remarks: string;
  };
  assignedRole: 'qa' | 'lab' | 'both';
  assignedUser: string;
  updatedBy?: string;
  protect: {
    enabled: boolean;
    maxAttempts: number;
    // No longer used (unlocking always takes an approved OTP); may still be in saved products.
    otp?: boolean;
    accessCode?: string;
    fields?: string[];
  };
  hotspots?: Hotspot[];
  // The box / carton image, with its own parts.
  boxImage?: string;
  boxHotspots?: Hotspot[];
  sheet?: ProductSheet;
  // The Standard and Special formulations, each with its own description and MSDS text.
  formulas?: Formulas;
  // False while only the light copy is loaded (no product / box image, no part photos); the
  // pictures are fetched when the product is shown. Never save a product that is not loaded.
  mediaLoaded?: boolean;
  // Whether the product has a box image, known before the pictures load.
  hasBoxImage?: boolean;
}

export interface Formula {
  description: string;
  msds: string;
}
export type FormulaKind = 'standard' | 'special';
export type Formulas = Record<FormulaKind, Formula>;
export const FORMULA_KINDS: [FormulaKind, string][] = [
  ['standard', 'Standard'],
  ['special', 'Special'],
];
export const blankFormulas = (): Formulas => ({
  standard: { description: '', msds: '' },
  special: { description: '', msds: '' },
});

// Reference details printed at the bottom of a product sheet.
export interface ProductSheet {
  itemCode: string;
  pdn: string;
  completionDate: string;
  stickerApproval: string;
  boxApproval: string;
  formulation: string;
  notedBy: string;
  preparedBy: string;
  approvedBy: string;
}

// The item code is the product's own code (Product.code), entered once under Basic Product Information.
export const SHEET_FIELDS: [keyof ProductSheet, string][] = [
  ['pdn', 'PDN'],
  ['completionDate', 'Completion Date'],
  ['stickerApproval', 'Sticker Design Approval Control No.'],
  ['boxApproval', 'Box Design Approval Control No.'],
  ['formulation', 'Formulation'],
  ['notedBy', 'Noted by'],
  ['preparedBy', 'Prepared by'],
  ['approvedBy', 'Approved by'],
];

export const blankSheet = (): ProductSheet => ({
  itemCode: '',
  pdn: '',
  completionDate: '',
  stickerApproval: '',
  boxApproval: '',
  formulation: '',
  notedBy: '',
  preparedBy: '',
  approvedBy: '',
});

export interface OtpRequest {
  id: string;
  userId: string;
  productId: string;
  date: string;
  time: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  code?: string;
  decidedAt?: string;
  // The Approver who approved or rejected it (set by the database).
  decidedBy?: string;
  used?: boolean;
  reason?: string;
  // 'product' opens the product; 'hotspot' only reveals one protected image detail.
  scope?: OtpScope;
  // For a 'hotspot' request: the one hotspot it opens.
  hotspotId?: string;
}

export interface Verification {
  id: string;
  productId: string;
  // Empty once the account is deleted; the record stays, under userName.
  userId: string;
  // The checker's name, kept by the database so the record reads correctly after the account is gone.
  userName?: string;
  role: 'qa' | 'lab';
  date: string;
  result: Verdict;
  remarks: string;
  status: 'Submitted' | 'Draft';
  archived: boolean;
  entries: {
    parameter: string;
    range: string;
    actual: string;
    unit: string;
    remarks: string;
    result?: string;
  }[];
}


export interface LogEntry {
  id: string;
  user: string;
  role: Role;
  action: string;
  module: string;
  description: string;
  date: string;
  time: string;
  status: 'Success' | 'Warning' | 'Failed';
}

export interface Notice {
  id: string;
  to: string; // user id or role key 'admin'
  title: string;
  desc: string;
  when: string;
  read: boolean;
  icon: string;
}

export interface Settings {
  otpAttempts: number;
  minPassword: number;
  requireSymbol: boolean;
  watermark: boolean;
  watermarkText: string;
  watermarkPosition: 'diagonal' | 'center' | 'bottom';
  watermarkOpacity: number;
  // Text (watermarkText) or an image laid over product photos; an empty image means the
  // Oracle Petroleum logo.
  watermarkKind?: 'text' | 'image';
  watermarkImage?: string;
  // A small "name · role · date time" line of the viewer in a corner of the image. On unless false.
  watermarkStamp?: boolean;
  // Show product images blurred, with a sharp magnifier circle under the pointer (finger on phones).
  watermarkLens?: boolean;
  nOtp: boolean;
  nVerify: boolean;
  nSystem: boolean;
  nAssign: boolean;
  otpExpiryMinutes: number;
  // How long a product or protected part stays open after its code is entered (default 60).
  accessMinutes?: number;
  systemName: string;
  companyName: string;
  categories: string[];
  hotspotCategories: string[];
}

export const parseLines = (s: string) =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

export interface Hotspot {
  id: string;
  name: string;
  description: string;
  category: string;
  behavior: 'hover' | 'click' | 'both';
  visibleTo: 'admin' | 'qa' | 'lab' | 'both';
  protected: boolean;
  x: number;
  y: number;
  width?: number;
  height?: number;
  // Product-sheet details for this part: e.g. item code 0000000460-O, packaging "ROUND WHITE CAP".
  itemCode?: string;
  packagingType?: string;
  photo?: string;
  // Extra spec lines, one per line as "Label: value" (e.g. "Font Type: Calibri"). A value's
  // further lines are indented, so "Bold: Left column…\n  Right column…" stays one entry.
  specs?: string;
}

export interface SpecRow {
  label: string;
  value: string;
}
export function parseSpecs(text = ''): SpecRow[] {
  const rows: SpecRow[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const i = line.indexOf(':');
    if (/^\s/.test(line) && rows.length) rows[rows.length - 1].value += `\n${line.trim()}`;
    else if (i > 0) rows.push({ label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() });
    else rows.push({ label: '', value: line.trim() });
  }
  return rows;
}

// Back to text: "Label: value" per row, a value's further lines indented. Empty rows are dropped.
export const formatSpecs = (rows: SpecRow[]) =>
  rows
    .filter((r) => r.value.trim())
    .map((r) => {
      const [first, ...more] = r.value.trim().split('\n');
      const head = r.label ? `${r.label}: ${first.trim()}` : first.trim();
      return [head, ...more.filter((l) => l.trim()).map((l) => `  ${l.trim()}`)].join('\n');
    })
    .join('\n');

// The box details a product sheet lists for each part; Bold and Format often take two lines.
export const BOX_SPECS: { label: string; lines?: number }[] = [
  { label: 'Dimension' },
  { label: 'Font Type' },
  { label: 'Font Size' },
  { label: 'Bold', lines: 2 },
  { label: 'Format', lines: 2 },
];

export const HOTSPOT_VISIBLE: Record<Hotspot['visibleTo'], string> = {
  admin: 'Super Admin',
  qa: 'Quality / Check Assurance',
  lab: 'Laboratory',
  both: 'QA + Laboratory',
};
export const HOTSPOT_BEHAVIOR: Record<Hotspot['behavior'], string> = {
  hover: 'Hover',
  click: 'Click',
  both: 'Hover + Click',
};
