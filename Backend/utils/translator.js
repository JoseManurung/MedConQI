const axios = require('axios');
const { protectHonorifics, restoreHonorifics } = require('./titleGuard');

/**
 * In-memory translation cache keyed by `${targetLang}::${genderKey}::${text}`.
 * Bounded to prevent unbounded memory growth in long-running processes.
 */
const MAX_CACHE_ENTRIES = 1000;
const translationCache = new Map();

const setCachedTranslation = (key, value) => {
  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = translationCache.keys().next().value;
    if (oldestKey !== undefined) {
      translationCache.delete(oldestKey);
    }
  }
  translationCache.set(key, value);
};

const CURATED_PAIRS = [
  {
    en: 'Follow-up for Type 2 Diabetes, mild fatigue, denies chest pain or blurred vision.',
    id: 'Kontrol lanjutan Diabetes Tipe 2, kelelahan ringan, menyangkal nyeri dada atau pandangan kabur.',
  },
  {
    en: 'Persistent fatigue and mild headache for 5 days, mild dizziness when standing, denies chest pain.',
    id: 'Kelelahan terus-menerus dan sakit kepala ringan selama 5 hari, pusing ringan saat berdiri, menyangkal nyeri dada.',
  },
  {
    en: 'Runny nose, sore throat, and mild fever for 3 days, denies shortness of breath.',
    id: 'Pilek, sakit tenggorokan, dan demam ringan selama 3 hari, menyangkal sesak napas.',
  },
  {
    en: 'Very attentive and explained my lab results clearly.',
    id: 'Sangat perhatian dan menjelaskan hasil lab saya dengan jelas.',
  },
  {
    en: 'Friendly doctor, clear explanation, and minimal waiting time.',
    id: 'Dokter ramah, penjelasan jelas, dan waktu tunggu minimal.',
  },
  {
    en: 'Thorough consultation and caring approach.',
    id: 'Konsultasi menyeluruh dan pendekatan yang penuh perhatian.',
  },
];

const ID_MARKERS = new Set([
  'saya', 'ingin', 'berkonsultasi', 'kontrol', 'nyeri', 'dada', 'sesak', 'napas',
  'demam', 'batuk', 'pusing', 'lemas', 'mual', 'muntah', 'diare', 'sakit', 'kepala',
  'perut', 'sering', 'buang', 'air', 'kecil', 'tidak', 'bukan', 'belum', 'ada',
  'menyangkal', 'sudah', 'selama', 'sejak', 'kemarin', 'hari', 'minggu', 'bulan',
  'tahun', 'anak', 'tenggorokan', 'pilek', 'gatal', 'ruam', 'kabur', 'kesemutan',
  'berdebar', 'bengkak', 'dengan', 'tanpa', 'dan', 'atau', 'yang', 'merasa',
  'mengalami', 'keluhan', 'dokter', 'dokternya', 'jadwal', 'ringan', 'berat',
  'pada', 'sangat', 'ramah', 'sabar', 'teliti', 'penjelasan', 'menjelaskan',
  'jelas', 'waktu', 'tunggu', 'hasil', 'konsultasi', 'perhatian', 'pelayanan',
  'bagus', 'baik', 'memuaskan', 'membantu', 'cepat', 'puas', 'dia', 'beliau',
  'kurang', 'lebih', 'sekali', 'banget', 'telinga', 'hidung', 'mata', 'kulit',
]);

const EN_MARKERS = new Set([
  'i', 'have', 'had', 'my', 'with', 'without', 'and', 'or', 'for', 'days', 'day',
  'weeks', 'week', 'mild', 'severe', 'persistent', 'chronic', 'pain', 'chest',
  'shortness', 'breath', 'fever', 'cough', 'headache', 'dizziness', 'fatigue',
  'nausea', 'sore', 'throat', 'runny', 'nose', 'denies', 'no', 'blurred', 'vision',
  'follow', 'up', 'standing', 'when', 'frequent', 'urination', 'diabetes', 'rash',
  'itchy', 'joint', 'doctor', 'very', 'attentive', 'explained', 'results', 'clearly',
  'friendly', 'clear', 'explanation', 'waiting', 'time', 'thorough', 'caring',
  'consultation', 'helpful', 'great', 'good', 'experience', 'recommended', 'she',
  'he', 'her', 'his', 'him', 'patient', 'polite', 'kind',
]);

const normalizeTargetLang = (lang) => {
  const value = String(lang || '').trim().toLowerCase();
  if (value === 'id' || value === 'en') return value;
  return null;
};

const normalizeGenderKey = (gender) => {
  const value = String(gender || '').trim().toLowerCase();
  if (value === 'female' || value === 'f') return 'female';
  if (value === 'male' || value === 'm') return 'male';
  return '';
};

const detectTextLanguage = (text = '') => {
  const tokens = String(text || '').toLowerCase().match(/[a-z]+/g) || [];
  let idHits = 0;
  let enHits = 0;
  for (const tok of tokens) {
    if (ID_MARKERS.has(tok) || (tok.length >= 5 && tok.endsWith('nya'))) idHits += 1;
    if (EN_MARKERS.has(tok)) enHits += 1;
  }
  if (idHits === enHits) return 'unknown';
  return idHits > enHits ? 'id' : 'en';
};

const isMixedLanguageText = (text = '') => {
  const lower = String(text || '').toLowerCase();
  if (/i have ingin|saya have|denies tidak|with dengan|and dan /i.test(lower)) {
    return true;
  }
  const tokens = lower.match(/[a-z]+/g) || [];
  let idHits = 0;
  let enHits = 0;
  for (const tok of tokens) {
    if (ID_MARKERS.has(tok) || (tok.length >= 5 && tok.endsWith('nya'))) idHits += 1;
    if (EN_MARKERS.has(tok)) enHits += 1;
  }
  return idHits >= 2 && enHits >= 2;
};

/**
 * Map Indonesian gender-neutral 3rd-person pronouns (dia/beliau) rendered in English
 * to match the reviewed doctor's gender (`she/her` for Female, `he/him` for Male).
 */
const applyDoctorPronounGender = (translated, targetLang, genderKey, sourceText = '') => {
  if (targetLang !== 'en' || !translated) return translated;
  if (genderKey !== 'female' && genderKey !== 'male') return translated;

  let out = String(translated);
  const hasBeliauNoMereka =
    /\bbeliau\b/i.test(sourceText) && !/\bmereka\b/i.test(sourceText);

  if (genderKey === 'female') {
    out = out
      .replace(/\bHe's\b/g, "She's")
      .replace(/\bhe's\b/g, "she's")
      .replace(/\bHimself\b/g, 'Herself')
      .replace(/\bhimself\b/g, 'herself')
      .replace(/\bHe\b/g, 'She')
      .replace(/\bhe\b/g, 'she')
      .replace(/\bHim\b/g, 'Her')
      .replace(/\bhim\b/g, 'her')
      .replace(/\bHis\s+(?=[A-Za-z])/g, 'Her ')
      .replace(/\bhis\s+(?=[A-Za-z])/g, 'her ')
      .replace(/\bHis\b/g, 'Hers')
      .replace(/\bhis\b/g, 'hers');
    if (hasBeliauNoMereka) {
      out = out
        .replace(/\bThey are\b/g, 'She is')
        .replace(/\bthey are\b/g, 'she is')
        .replace(/\bThey\b/g, 'She')
        .replace(/\bthey\b/g, 'she');
    }
  } else {
    out = out
      .replace(/\bShe's\b/g, "He's")
      .replace(/\bshe's\b/g, "he's")
      .replace(/\bHerself\b/g, 'Himself')
      .replace(/\bherself\b/g, 'himself')
      .replace(/\bShe\b/g, 'He')
      .replace(/\bshe\b/g, 'he')
      .replace(/\bHers\b/g, 'His')
      .replace(/\bhers\b/g, 'his')
      .replace(/\bHer\s+(?=[A-Za-z])/g, 'His ')
      .replace(/\bher\s+(?=[A-Za-z])/g, 'his ')
      .replace(/\bHer\b/g, 'Him')
      .replace(/\bher\b/g, 'him');
    if (hasBeliauNoMereka) {
      out = out
        .replace(/\bThey are\b/g, 'He is')
        .replace(/\bthey are\b/g, 'he is')
        .replace(/\bThey\b/g, 'He')
        .replace(/\bthey\b/g, 'he');
    }
  }
  return out;
};

const callConfiguredTranslator = async (text, sourceLang, targetLang, genderKey) => {
  const customUrl =
    process.env.TRANSLATION_API_URL ||
    (process.env.USE_ML_TRANSLATE === 'true' && process.env.ML_SERVICE_URL
      ? `${process.env.ML_SERVICE_URL.replace(/\/$/, '')}/translate`
      : '');

  if (!customUrl) return '';

  try {
    const res = await axios.post(
      customUrl,
      {
        text,
        q: text,
        source: sourceLang === 'unknown' ? 'auto' : sourceLang,
        target: targetLang,
        targetLang,
        doctorGender: genderKey || undefined,
      },
      { timeout: 2500 }
    );
    const candidate =
      res.data?.translatedText || res.data?.translation || res.data?.data?.translatedText;
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  } catch {
    // Fall through cleanly to next translation provider / fallback
  }
  return '';
};

const callGtxTranslator = async (text, sourceLang, targetLang) => {
  if (process.env.DISABLE_EXTERNAL_TRANSLATE === 'true') return '';

  try {
    const response = await axios.get('https://translate.googleapis.com/translate_a/single', {
      params: {
        client: 'gtx',
        sl: sourceLang === 'unknown' ? 'auto' : sourceLang,
        tl: targetLang,
        dt: 't',
        q: text,
      },
      timeout: 3000,
    });

    const segments = Array.isArray(response.data?.[0]) ? response.data[0] : [];
    const translated = segments
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('')
      .trim();

    return translated || '';
  } catch {
    return '';
  }
};

/**
 * Automatically translate free-text clinical complaints or patient review comments
 * between English and Indonesian without mutating stored database records.
 * Never performs naive partial word-substitution; returns full translation or safe raw fallback.
 */
const translateText = async (text = '', targetLang = 'en', options = {}) => {
  const original = String(text || '').trim();
  const normalizedTarget = normalizeTargetLang(targetLang);
  if (!original || !normalizedTarget) {
    return original;
  }

  const genderKey = normalizeGenderKey(options?.doctorGender);
  const cacheKey = `${normalizedTarget}::${genderKey}::${original}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  const lower = original.toLowerCase();
  const curated = CURATED_PAIRS.find(
    (pair) => pair.en.toLowerCase() === lower || pair.id.toLowerCase() === lower
  );
  if (curated) {
    const resolved = applyDoctorPronounGender(
      curated[normalizedTarget] || original,
      normalizedTarget,
      genderKey,
      original
    );
    setCachedTranslation(cacheKey, resolved);
    return resolved;
  }

  const detected = detectTextLanguage(original);
  if (detected === normalizedTarget && !isMixedLanguageText(original)) {
    const resolved = applyDoctorPronounGender(original, normalizedTarget, genderKey, original);
    setCachedTranslation(cacheKey, resolved);
    return resolved;
  }

  const { protectedText, placeholders } = protectHonorifics(original);
  const rawTranslated =
    (await callConfiguredTranslator(protectedText, detected, normalizedTarget, genderKey)) ||
    (await callGtxTranslator(protectedText, detected, normalizedTarget));
  const translated = rawTranslated ? restoreHonorifics(rawTranslated, placeholders) : '';

  if (translated && !isMixedLanguageText(translated)) {
    const finalOutput = applyDoctorPronounGender(translated, normalizedTarget, genderKey, original);
    setCachedTranslation(cacheKey, finalOutput);
    return finalOutput;
  }

  // Clean fallback notice instead of half-swapped mixed-language text
  if (detected === 'id' && normalizedTarget === 'en') {
    const fallbackNotice = `[Original ID] ${original}`;
    return fallbackNotice;
  }
  if (detected === 'en' && normalizedTarget === 'id') {
    const fallbackNotice = `[Teks Asli EN] ${original}`;
    return fallbackNotice;
  }

  setCachedTranslation(cacheKey, original);
  return original;
};

module.exports = {
  normalizeTargetLang,
  normalizeGenderKey,
  detectTextLanguage,
  isMixedLanguageText,
  translateText,
};
