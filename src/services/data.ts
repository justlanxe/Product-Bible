import type { Settings } from '@/lib/types';

// All system data (accounts, products, categories, names, settings…) lives in Supabase;
// example data is in supabase/seed.sql. These neutral values only fill the gap until the
// settings row has loaded.
export const defaultSettings: Settings = {
  otpAttempts: 3,
  minPassword: 8,
  requireSymbol: true,
  watermark: false,
  watermarkText: '',
  watermarkPosition: 'diagonal',
  watermarkOpacity: 35,
  watermarkKind: 'text',
  watermarkImage: '',
  watermarkStamp: true,
  watermarkLens: false,
  nOtp: true,
  nVerify: true,
  nSystem: true,
  nAssign: true,
  otpExpiryMinutes: 10,
  accessMinutes: 60,
  systemName: '',
  companyName: '',
  categories: [],
  hotspotCategories: [],
};
