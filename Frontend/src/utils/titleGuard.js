/**
 * Centralized Medical & Academic Honorific Protection Utility (Frontend)
 * ---------------------------------------------------------------------
 * Mirrors Backend/utils/titleGuard.js so notifications, admin tables,
 * audit logs, and rating modals never double-prepend or mutate dr./drg./Prof. titles.
 */

const LEGACY_DOCTOR_TITLE_MAP = [
  ['Dr. Dr. Anisa Wijaya, Sp.JP', 'dr. Anisa Wijaya, Sp.JP'],
  ['dr. dr. Anisa Wijaya, Sp.JP', 'dr. Anisa Wijaya, Sp.JP'],
  ['Dr. Anisa Wijaya, Sp.JP', 'dr. Anisa Wijaya, Sp.JP'],
  ['Dr. Dr. Siti Rahmawati, Sp.PD-KEMD', 'dr. Siti Rahmawati, Sp.PD-KEMD'],
  ['Dr. Siti Rahmawati, Sp.PD-KEMD', 'dr. Siti Rahmawati, Sp.PD-KEMD'],
  ['Dr. Dr. Hendra Pratama, Sp.PD-KHOM', 'dr. Hendra Pratama, Sp.PD-KHOM'],
  ['Dr. Hendra Pratama, Sp.PD-KHOM', 'dr. Hendra Pratama, Sp.PD-KHOM'],
];

const PHONE_CODE_TO_COUNTRY = [
  ['+353', 'Ireland'],
  ['+62', 'Indonesia'],
  ['+61', 'Australia'],
  ['+60', 'Malaysia'],
  ['+91', 'India'],
  ['+48', 'Poland'],
  ['+47', 'Norway'],
  ['+49', 'Germany'],
  ['+46', 'Sweden'],
  ['+44', 'United Kingdom'],
  ['+41', 'Switzerland'],
  ['+39', 'Italy'],
  ['+34', 'Spain'],
  ['+33', 'France'],
  ['+31', 'Netherlands'],
  ['+55', 'Brazil'],
  ['+65', 'Singapore'],
  ['+66', 'Thailand'],
  ['+81', 'Japan'],
  ['+82', 'South Korea'],
  ['+86', 'China'],
  ['+7', 'Russia'],
  ['+1', 'United States'],
];

export const inferCountryFromPhone = (phone = '') => {
  const cleaned = String(phone || '').trim();
  if (!cleaned) return '';
  for (const [code, country] of PHONE_CODE_TO_COUNTRY) {
    if (cleaned.startsWith(code)) return country;
  }
  return '';
};

export const dedupeHonorificPrefixes = (value = '') => {
  if (typeof value !== 'string' || !value) return value;
  return value
    .replace(/\b(dr\.|Dr\.|drg\.|Drg\.)\s+\1\b/g, '$1')
    .replace(/\bDr\.\s+dr\.\s+/g, 'dr. ')
    .replace(/\bdr\.\s+Dr\.\s+/g, 'dr. ')
    .replace(/\bDr\.\s+drg\.\s+/g, 'drg. ')
    .replace(/\bDrg\.\s+drg\.\s+/g, 'drg. ')
    .replace(/\b(Prof\.)\s+\1\b/g, '$1')
    .replace(/\bDr\.\s+(Prof\.)/g, '$1');
};

export const normalizeLegacyDisplay = (value = '') => {
  if (typeof value !== 'string' || !value) return value;
  let out = value;
  for (const [legacy, clean] of LEGACY_DOCTOR_TITLE_MAP) {
    if (out.includes(legacy)) {
      out = out.split(legacy).join(clean);
    }
  }
  out = dedupeHonorificPrefixes(out);
  return out
    .replace(/\bpatient@medconqi\.org\b/gi, 'patient1@medconqi.com')
    .replace(/\bpatient@medconqi\.com\b/gi, 'patient1@medconqi.com')
    .replace(/@medconqi\.org\b/gi, '@medconqi.com');
};

export const formatDoctorDisplayName = (name = '') => {
  if (typeof name !== 'string' || !name) return name;
  return normalizeLegacyDisplay(dedupeHonorificPrefixes(name.trim()));
};

export const sanitizeNotificationMessage = (message = '') => {
  if (typeof message !== 'string' || !message) return message;
  return normalizeLegacyDisplay(dedupeHonorificPrefixes(message));
};
