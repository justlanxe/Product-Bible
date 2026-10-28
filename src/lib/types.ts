export type Role = 'admin' | 'qa' | 'lab';
export type ThemeMode = 'light' | 'dark' | 'system';
export type ProductStatus = 'Active' | 'Inactive' | 'Pending' | 'Draft';
export type Verdict = 'Passed' | 'Failed' | 'Needs Revision';
export type OtpScope = 'product' | 'hotspot';

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'SuperAdmin',
  qa: 'Quality / Check Assurance',
  lab: 'Laboratory',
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
}

export interface Product {
  id: string;
  code: string;
  name: string;
  image: string;
  category: string;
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
    otp: boolean;
    accessCode: string;
    maxAttempts: number;
    fields?: string[];
  };
  hotspots?: Hotspot[];
}

export interface OtpRequest {
  id: string;
  userId: string;
  productId: string;
  date: string;
  time: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  code?: string;
  decidedAt?: string;
  used?: boolean;
  reason?: string;
  // 'product' opens the product; 'hotspot' only reveals its protected image details.
  scope?: OtpScope;
}

export interface Verification {
  id: string;
  productId: string;
  userId: string;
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
  nOtp: boolean;
  nVerify: boolean;
  nSystem: boolean;
  nAssign: boolean;
  otpExpiryMinutes: number;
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
}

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
