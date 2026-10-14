import type { Hotspot, LogEntry, Notice, OtpRequest, Product, Settings, User, Verification } from '@/lib/types';

export const initialSettings: Settings = {
  otpAttempts: 3,
  sessionMinutes: 60,
  minPassword: 8,
  requireSymbol: true,
  watermark: true,
  watermarkText: 'CONFIDENTIAL — ORACLE PETROLEUM CORP.',
  watermarkPosition: 'diagonal',
  watermarkOpacity: 35,
  nOtp: true,
  nVerify: true,
  nSystem: true,
  nAssign: true,
  otpExpiryMinutes: 10,
  systemName: 'Gas Management & Verification System',
  companyName: 'Oracle Petroleum Corp.',
};

const hs = (id: string, name: string, description: string, category: string, x: number, y: number, prot = false, visibleTo: Hotspot['visibleTo'] = 'both', behavior: Hotspot['behavior'] = 'hover'): Hotspot => ({ id, name, description, category, x, y, protected: prot, visibleTo, behavior });
const CYLINDER: Hotspot[] = [
  hs('h1', 'Cap / Takip ng Boto', 'Protective component used to secure and protect the valve.', 'Component', 50, 18),
  hs('h2', 'Valve', 'Brass regulator valve rated for 20 bar. Inspect threads and seat for wear before every fill.', 'Technical Detail', 52, 34, true),
  hs('h3', 'Safety Seal', 'Tamper-evident seal. A broken or missing seal means the cylinder must be quarantined.', 'Safety Feature', 38, 42, false, 'qa'),
  hs('h4', 'Cylinder Body', 'Steel body, hydrostatically tested every 5 years. Check for dents, corrosion and weld defects.', 'Quality Information', 50, 66, false, 'both', 'both'),
  hs('h5', 'Product Label', 'Shows batch number, net weight and hazard class. Must be legible and undamaged.', 'Product Information', 70, 78, false, 'both', 'click'),
];

export const CATEGORIES = ['Gasoline', 'Diesel', 'LPG', 'Aviation Fuel', 'Fuel Oil', 'Lubricants'];

const u = (
  id: string, name: string, username: string, role: User['role'], pass: string,
  extra: Partial<User> = {},
): User => ({
  id, name, username, role, password: pass,
  email: `${username}@oraclepetroleum.com`, active: true, archived: false,
  phone: '+63 917 555 01' + id.slice(1).padStart(2, '0'),
  lastLogin: '2026-10-01 16:20', created: '2026-01-12', ...extra,
});

export const initialUsers: User[] = [
  u('u1', 'Isabel Navarro', 'admin', 'admin', 'Admin@2026'),
  u('u2', 'Ana Reyes', 'ana.reyes', 'qa', 'Qa@2026', { lastLogin: '2026-10-02 07:55' }),
  u('u3', 'Marco Tan', 'marco.tan', 'lab', 'Lab@2026', { lastLogin: '2026-10-02 08:10' }),
  u('u4', 'Lena Cruz', 'lena.cruz', 'qa', 'Qa@2026', { lastLogin: '2026-09-30 13:42' }),
  u('u5', 'Dev Santos', 'dev.santos', 'lab', 'Lab@2026', { active: false, lastLogin: '2026-08-19 09:03' }),
  u('u6', 'Priya Nair', 'priya.nair', 'lab', 'Lab@2026', { lastLogin: '2026-10-01 10:31', created: '2026-03-04' }),
  u('u7', 'Tomas Villar', 'tomas.villar', 'qa', 'Qa@2026', { archived: true, active: false, lastLogin: '2026-04-02 11:00' }),
];

const IMG = (id: string) => `https://images.unsplash.com/photo-${id}?w=900&h=600&fit=crop&auto=format`;

const base = (p: Partial<Product> & Pick<Product, 'id' | 'code' | 'name' | 'image' | 'category'>): Product => ({
  status: 'Active', archived: false, created: '2026-09-10', updated: '2026-09-28',
  qa: {
    description: 'Commercial grade product intended for retail and bulk distribution.',
    specs: 'Appearance: clear and bright\nColour: per standard\nVisual contamination: none',
    parameters: 'Appearance\nColour\nDensity @ 15°C\nFlash point',
    inspection: 'Sample from three tank levels. Record batch number and tank ID.',
    remarks: 'Escalate any deviation to the QA supervisor before release.',
  },
  lab: {
    description: 'Laboratory characterisation of blend composition and physical properties.',
    formulation: 'Base blend with approved performance additive package.',
    specs: 'Conforms to company specification OPC-SPEC-2026.',
    testing: 'Density @ 15°C | 720–775 | kg/m³\nFlash point | ≥ 40 | °C\nSulfur content | ≤ 10 | mg/kg\nWater content | ≤ 200 | mg/kg',
    details: 'Duplicate determinations required. Use calibrated instruments only.',
    remarks: 'Retain 1 L sample for 90 days.',
  },
  assignedRole: 'both', assignedUser: '',
  protect: { enabled: false, otp: false, accessCode: '', maxAttempts: 3 },
  ...p,
});

export const initialProducts: Product[] = [
  base({
    id: 'p1', code: 'OPC-GAS-095', name: 'Gasoline RON 95 Premium', category: 'Gasoline',
    image: IMG('1611273426858-450d8e3c9fce'),
    assignedRole: 'both', protect: { enabled: true, otp: true, accessCode: '195044', maxAttempts: 3 },
    qa: {
      description: 'Unleaded premium gasoline with detergent additive for retail forecourts. QA verifies appearance, colour and density before release to terminals.',
      specs: 'Appearance: clear and bright\nColour: dyed yellow\nDensity: 720–775 kg/m³\nSediment: none visible',
      parameters: 'Appearance\nColour\nDensity @ 15°C\nSediment',
      inspection: 'Sample from top, middle and bottom of tank after 4 h settling. Record tank ID and batch.',
      remarks: 'Any off-spec reading requires a second sample before rejecting.',
    },
  }),
  base({
    id: 'p2', code: 'OPC-DSL-010', name: 'Ultra-Low Sulfur Diesel', category: 'Diesel',
    image: IMG('1558618666-fcd25c85cd64'), assignedRole: 'qa', assignedUser: 'u2',
    protect: { enabled: true, otp: true, accessCode: '770210', maxAttempts: 3 },
    created: '2026-09-11',
    lab: { ...base({ id: '', code: '', name: '', image: '', category: '' }).lab, testing: 'Sulfur content | ≤ 10 | mg/kg\nCetane number | ≥ 51 | —\nDensity @ 15°C | 820–845 | kg/m³' },
  }),
  base({
    id: 'p3', hotspots: CYLINDER, code: 'OPC-LPG-060', name: 'LPG Propane–Butane 60/40', category: 'LPG',
    image: IMG('1504307651254-35680f356dfd'), assignedRole: 'lab', assignedUser: 'u3',
    protect: { enabled: true, otp: true, accessCode: '606040', maxAttempts: 3 },
    created: '2026-09-12',
    lab: {
      description: 'Liquefied petroleum gas, 60% propane / 40% butane, for industrial burners and auto-LPG.',
      formulation: 'Propane 60 mol%, n-butane 38 mol%, iso-butane 2 mol%. Ethyl mercaptan odorant at 17 mg/m³.',
      specs: 'Vapour pressure @ 40°C ≤ 1550 kPa. Copper strip corrosion class 1.',
      testing: 'Vapour pressure @ 40°C | ≤ 1550 | kPa\nPropane content | 58–62 | mol%\nResidue on evaporation | ≤ 60 | mg/kg\nOdorant | 15–20 | mg/m³',
      details: 'Pressurised cylinder sampling only. Operators must wear gas detector.',
      remarks: 'Report odorant level to the safety desk.',
    },
  }),
  base({
    id: 'p4', hotspots: CYLINDER, code: 'OPC-ATF-A1', name: 'Aviation Turbine Fuel Jet A-1', category: 'Aviation Fuel',
    image: IMG('1540962351504-03099e0a754b'), assignedRole: 'both', created: '2026-09-13',
  }),
  base({
    id: 'p5', code: 'OPC-HFO-180', name: 'Heavy Fuel Oil Grade 180', category: 'Fuel Oil',
    image: IMG('1559302504-64aae6ca6b6d'), status: 'Inactive', assignedRole: 'lab', assignedUser: 'u6',
    created: '2026-09-14', protect: { enabled: true, otp: true, accessCode: '180180', maxAttempts: 3 },
  }),
  base({
    id: 'p6', code: 'OPC-LUB-5W30', name: 'Synthetic Engine Oil 5W-30', category: 'Lubricants',
    image: IMG('1635784063388-1ff609e4eb16'), status: 'Pending', assignedRole: 'qa', assignedUser: 'u4',
    created: '2026-09-29', updated: '2026-09-29',
  }),
  base({
    id: 'p7', code: 'OPC-GAS-091', name: 'Gasoline RON 91 Regular', category: 'Gasoline',
    image: IMG('1545262810-77515befe149'), archived: true, status: 'Inactive', created: '2026-02-02', updated: '2026-07-15',
  }),
];

export const initialOtp: OtpRequest[] = [
  { id: 'r1', userId: 'u2', productId: 'p1', date: '2026-10-02', time: '08:42', status: 'Pending' },
  { id: 'r2', userId: 'u3', productId: 'p3', date: '2026-10-01', time: '14:15', status: 'Approved', code: '384920', decidedAt: '2026-10-01 14:30' },
  { id: 'r3', userId: 'u4', productId: 'p2', date: '2026-09-30', time: '11:30', status: 'Rejected', decidedAt: '2026-09-30 12:05' },
  { id: 'r4', userId: 'u2', productId: 'p2', date: '2026-10-02', time: '09:05', status: 'Approved', code: '482915', decidedAt: '2026-10-02 09:12' },
  { id: 'r5', userId: 'u6', productId: 'p5', date: '2026-10-02', time: '09:40', status: 'Pending' },
  { id: 'r6', userId: 'u3', productId: 'p1', date: '2026-09-28', time: '10:20', status: 'Approved', code: '120934', decidedAt: '2026-09-28 10:50' },
];

export const initialVerifications: Verification[] = [
  { id: 'v1', productId: 'p4', userId: 'u2', role: 'qa', date: '2026-09-29', result: 'Passed', remarks: 'All parameters within limits.', status: 'Submitted', archived: false,
    entries: [{ parameter: 'Appearance', range: '', actual: 'Clear and bright', unit: '', remarks: '' }, { parameter: 'Density @ 15°C', range: '', actual: '802', unit: 'kg/m³', remarks: '' }] },
  { id: 'v2', productId: 'p1', userId: 'u4', role: 'qa', date: '2026-09-27', result: 'Needs Revision', remarks: 'Colour slightly off; retest after re-blend.', status: 'Submitted', archived: false, entries: [] },
  { id: 'v3', productId: 'p2', userId: 'u2', role: 'qa', date: '2026-09-25', result: 'Failed', remarks: 'Visible haze at bottom sample.', status: 'Submitted', archived: false, entries: [] },
  { id: 'v4', productId: 'p3', userId: 'u3', role: 'lab', date: '2026-09-30', result: 'Passed', remarks: 'Vapour pressure 1490 kPa.', status: 'Submitted', archived: false,
    entries: [{ parameter: 'Vapour pressure @ 40°C', range: '≤ 1550', actual: '1490', unit: 'kPa', remarks: '' }] },
  { id: 'v5', productId: 'p4', userId: 'u3', role: 'lab', date: '2026-09-26', result: 'Passed', remarks: 'Freeze point −51°C.', status: 'Submitted', archived: false, entries: [] },
  { id: 'v6', productId: 'p1', userId: 'u3', role: 'lab', date: '2026-09-24', result: 'Needs Revision', remarks: 'Sulfur reading borderline; repeat.', status: 'Submitted', archived: false, entries: [] },
  { id: 'v7', productId: 'p5', userId: 'u6', role: 'lab', date: '2026-09-22', result: 'Failed', remarks: 'Viscosity above limit.', status: 'Submitted', archived: false, entries: [] },
  { id: 'v8', productId: 'p7', userId: 'u2', role: 'qa', date: '2026-06-18', result: 'Passed', remarks: 'Routine check.', status: 'Submitted', archived: true, entries: [] },
];

export const initialLogs: LogEntry[] = [
  { id: 'l1', user: 'Ana Reyes', role: 'qa', action: 'OTP Request', module: 'Security', description: 'Ana Reyes requested access to Gasoline RON 95 Premium.', date: '2026-10-02', time: '08:42', status: 'Warning' },
  { id: 'l2', user: 'Isabel Navarro', role: 'admin', action: 'Approve', module: 'OTP Approvals', description: 'Super Admin approved OTP for Ultra-Low Sulfur Diesel.', date: '2026-10-02', time: '09:12', status: 'Success' },
  { id: 'l3', user: 'Marco Tan', role: 'lab', action: 'Submit', module: 'Verification', description: 'Laboratory user submitted formulation result for LPG Propane–Butane 60/40.', date: '2026-09-30', time: '15:44', status: 'Success' },
  { id: 'l4', user: 'Lena Cruz', role: 'qa', action: 'OTP Failed', module: 'Security', description: 'User failed OTP verification for Ultra-Low Sulfur Diesel.', date: '2026-09-30', time: '11:52', status: 'Failed' },
  { id: 'l5', user: 'Ana Reyes', role: 'qa', action: 'Verify', module: 'Verification', description: 'QA user verified Aviation Turbine Fuel Jet A-1.', date: '2026-09-29', time: '10:05', status: 'Success' },
  { id: 'l6', user: 'Isabel Navarro', role: 'admin', action: 'Create', module: 'Products', description: 'Super Admin created Synthetic Engine Oil 5W-30.', date: '2026-09-29', time: '09:00', status: 'Success' },
  { id: 'l7', user: 'Isabel Navarro', role: 'admin', action: 'Deactivate', module: 'Accounts', description: 'Super Admin deactivated account dev.santos.', date: '2026-09-18', time: '16:30', status: 'Warning' },
  { id: 'l8', user: 'Isabel Navarro', role: 'admin', action: 'Reject', module: 'OTP Approvals', description: 'Super Admin rejected OTP request for Ultra-Low Sulfur Diesel.', date: '2026-09-30', time: '12:05', status: 'Failed' },
  { id: 'l9', user: 'Priya Nair', role: 'lab', action: 'Login', module: 'Authentication', description: 'Priya Nair signed in.', date: '2026-10-01', time: '10:31', status: 'Success' },
];

export const initialNotices: Notice[] = [
  { id: 'n1', to: 'admin', title: 'New OTP request', desc: 'Ana Reyes requested access to OPC-GAS-095.', when: '2026-10-02 08:42', read: false, icon: 'bi-key' },
  { id: 'n2', to: 'admin', title: 'New OTP request', desc: 'Priya Nair requested access to OPC-HFO-180.', when: '2026-10-02 09:40', read: false, icon: 'bi-key' },
  { id: 'n3', to: 'admin', title: 'System notification', desc: 'Nightly backup completed successfully.', when: '2026-10-02 02:00', read: true, icon: 'bi-info-circle' },
  { id: 'n4', to: 'u2', title: 'OTP approved', desc: 'Access to OPC-DSL-010 approved. Your one-time code is 482915.', when: '2026-10-02 09:12', read: false, icon: 'bi-unlock' },
  { id: 'n5', to: 'u2', title: 'Product assigned', desc: 'Ultra-Low Sulfur Diesel was assigned to you.', when: '2026-09-28 14:00', read: true, icon: 'bi-box-seam' },
  { id: 'n6', to: 'u3', title: 'OTP approved', desc: 'Access to OPC-LPG-060 approved. Your one-time code is 384920.', when: '2026-10-01 14:30', read: false, icon: 'bi-unlock' },
  { id: 'n7', to: 'u3', title: 'Verification required', desc: 'Gasoline RON 95 Premium needs a laboratory check.', when: '2026-09-28 10:50', read: true, icon: 'bi-clipboard-check' },
  { id: 'n8', to: 'u4', title: 'OTP rejected', desc: 'Your request for OPC-DSL-010 was rejected.', when: '2026-09-30 12:05', read: false, icon: 'bi-x-circle' },
  { id: 'n9', to: 'u6', title: 'Product assigned', desc: 'Heavy Fuel Oil Grade 180 was assigned to you.', when: '2026-09-14 09:00', read: true, icon: 'bi-box-seam' },
];
