/**
 * Centralized Medical & Academic Honorific Protection Utility (Backend)
 * --------------------------------------------------------------------
 * 1. Prevents accidental double-prefixed titles (e.g., "Dr. Dr. Anisa Wijaya, Sp.JP").
 * 2. Normalizes ONLY exact known legacy doctor names & legacy @medconqi.org snapshots.
 * 3. Masks/restores academic & medical honorifics around translation API calls so
 *    dr., drg., Dr., Dr. med., Dr. rer. medic., Prof., MD, PhD, MSc, Sp.*, etc.
 *    are NEVER mutated or rewritten by external translators.
 * 4. Provides phone-calling-code -> country fallback when nationality is omitted
 *    (never overriding an explicitly provided nationality).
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

// Ordered longest-first so compound credentials are matched atomically before shorter prefixes
const PROTECTED_HONORIFICS = [
  'Prof. dr.',
  'Dr. rer. medic.',
  'Dr. med.',
  'MB BCh BAO',
  'Sp.PD-KEMD',
  'Sp.PD-KHOM',
  'Sp.PD-KPTI',
  'Sp.THT-KL',
  'Sp.And',
  'Sp.EM',
  'Sp.JP',
  'Sp.OG',
  'Sp.DV',
  'Sp.PM',
  'Sp.P',
  'FRCPCH',
  'FRCPath',
  'FRCOphth',
  'FRCPC',
  'FRCP',
  'Prof.',
  'MMSc',
  'MBBS',
  'DPhil',
  'MMed',
  'drg.',
  'dr.',
  'Dr.',
  'PhD',
  'MSc',
  'FCP',
  'MD',
];

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Build a single exact-case regex matching protected honorifics cleanly at token boundaries
const HONORIFIC_REGEX = new RegExp(
  `(?<![A-Za-z0-9])(${PROTECTED_HONORIFICS.map(escapeRegExp).join('|')})(?![A-Za-z0-9])`,
  'g'
);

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

const inferCountryFromPhone = (phone = '') => {
  const cleaned = String(phone || '').trim();
  if (!cleaned) return '';
  for (const [code, country] of PHONE_CODE_TO_COUNTRY) {
    if (cleaned.startsWith(code)) return country;
  }
  return '';
};

const dedupeHonorificPrefixes = (value = '') => {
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

const normalizeLegacyText = (value = '') => {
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

const formatDoctorDisplayName = (name = '') => {
  if (typeof name !== 'string' || !name) return name;
  return normalizeLegacyText(dedupeHonorificPrefixes(name.trim()));
};

const sanitizeNotificationMessage = (message = '') => {
  if (typeof message !== 'string' || !message) return message;
  return normalizeLegacyText(dedupeHonorificPrefixes(message));
};

/**
 * Replace protected honorifics/credentials with translation-proof tokens
 * before sending free text to an external translation API.
 */
const protectHonorifics = (text = '') => {
  const placeholders = [];
  const protectedText = String(text || '').replace(HONORIFIC_REGEX, (match) => {
    const token = `[[MCQIT${placeholders.length}]]`;
    placeholders.push(match);
    return token;
  });
  return { protectedText, placeholders };
};

/**
 * Restore exact original honorifics/credentials verbatim after translation.
 */
const restoreHonorifics = (text = '', placeholders = []) => {
  if (!placeholders.length) return String(text || '');
  let out = String(text || '');
  placeholders.forEach((orig, idx) => {
    const rx = new RegExp(`\\[\\s*\\[\\s*MCQIT\\s*${idx}\\s*\\]\\s*\\]`, 'gi');
    out = out.replace(rx, orig);
  });
  return out;
};

module.exports = {
  LEGACY_DOCTOR_TITLE_MAP,
  PROTECTED_HONORIFICS,
  inferCountryFromPhone,
  dedupeHonorificPrefixes,
  normalizeLegacyText,
  formatDoctorDisplayName,
  sanitizeNotificationMessage,
  protectHonorifics,
  restoreHonorifics,
};
