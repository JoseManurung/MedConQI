const reviewModel = require('../schemas/reviewModel');
const docModel = require('../schemas/docModel');

const COMPLIMENT_KEYS = [
  'attentive',
  'clear_explanation',
  'on_time',
  'empathetic',
  'thorough',
];

const IMPROVEMENT_KEYS = [
  'communication',
  'wait_time',
  'thoroughness',
  'empathy',
  'clinic_comfort',
];

const maskReviewerName = (fullName = 'Patient') => {
  const cleaned = String(fullName || 'Patient').trim();
  if (!cleaned) return 'P******';
  return cleaned
    .split(/\s+/)
    .map((part) => {
      if (part.length <= 1) return part;
      return `${part[0]}${'*'.repeat(Math.min(part.length - 1, 6))}`;
    })
    .join(' ');
};

const emptyRatingStats = () => ({
  average: 0,
  count: 0,
  starCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  complimentCounts: {
    attentive: 0,
    clear_explanation: 0,
    on_time: 0,
    empathetic: 0,
    thorough: 0,
  },
  improvementCounts: {
    communication: 0,
    wait_time: 0,
    thoroughness: 0,
    empathy: 0,
    clinic_comfort: 0,
  },
});

const recalculateDoctorRatingStats = async (doctorId) => {
  const reviews = await reviewModel.find({ doctorId });
  const stats = emptyRatingStats();

  if (reviews.length === 0) {
    await docModel.findByIdAndUpdate(doctorId, { ratingStats: stats });
    return stats;
  }

  let sum = 0;
  for (const rev of reviews) {
    const star = Math.min(5, Math.max(1, Number(rev.rating)));
    sum += star;
    stats.starCounts[star] = (stats.starCounts[star] || 0) + 1;

    if (star === 5 && Array.isArray(rev.compliments)) {
      for (const c of rev.compliments) {
        if (COMPLIMENT_KEYS.includes(c)) {
          stats.complimentCounts[c] = (stats.complimentCounts[c] || 0) + 1;
        }
      }
    } else if (star <= 4 && Array.isArray(rev.improvements)) {
      for (const imp of rev.improvements) {
        if (IMPROVEMENT_KEYS.includes(imp)) {
          stats.improvementCounts[imp] = (stats.improvementCounts[imp] || 0) + 1;
        }
      }
    }
  }

  stats.count = reviews.length;
  stats.average = Number((sum / reviews.length).toFixed(1));

  await docModel.findByIdAndUpdate(doctorId, { ratingStats: stats });
  return stats;
};

/**
 * Clean bilingual clinical complaint detection & translation.
 * Strictly avoids producing broken mixed-language fragments (e.g., "I have ingin berkonsultasi...").
 * Only populates a translated string when it matches a curated full-sentence clinical template
 * or when our dictionary covers nearly every content word cleanly; otherwise leaves the alternate
 * translation empty so the UI faithfully displays the original clinical text.
 */
const EXACT_TEMPLATE_PAIRS = [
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
];

const ID_WORDS = new Set([
  'saya', 'ingin', 'berkonsultasi', 'kontrol', 'nyeri', 'dada', 'sesak', 'napas',
  'demam', 'batuk', 'pusing', 'lemas', 'mual', 'sakit', 'kepala', 'perut', 'sering',
  'buang', 'air', 'kecil', 'tidak', 'ada', 'menyangkal', 'sudah', 'selama', 'hari',
  'minggu', 'bulan', 'anak', 'tenggorokan', 'pilek', 'gatal', 'ruam', 'kabur',
  'kesemutan', 'berdebar', 'bengkak', 'dengan', 'tanpa', 'dan', 'atau', 'yang',
  'merasa', 'mengalami', 'keluhan', 'dokter', 'jadwal', 'ringan', 'berat', 'pada',
]);

const EN_WORDS = new Set([
  'i', 'have', 'my', 'with', 'without', 'and', 'or', 'for', 'days', 'day', 'weeks',
  'week', 'mild', 'severe', 'persistent', 'chronic', 'pain', 'chest', 'shortness',
  'breath', 'fever', 'cough', 'headache', 'dizziness', 'fatigue', 'nausea', 'sore',
  'throat', 'runny', 'nose', 'denies', 'no', 'blurred', 'vision', 'follow', 'up',
  'standing', 'when', 'frequent', 'urination', 'diabetes', 'rash', 'itchy', 'joint',
]);

const detectComplaintLanguage = (text = '') => {
  const tokens = String(text || '').toLowerCase().match(/[a-z]+/g) || [];
  let idHits = 0;
  let enHits = 0;
  for (const tok of tokens) {
    if (ID_WORDS.has(tok)) idHits += 1;
    if (EN_WORDS.has(tok)) enHits += 1;
  }
  return idHits > enHits ? 'id' : 'en';
};

const detectAndTranslateComplaint = (text = '') => {
  const original = String(text || '').trim();
  if (!original) {
    return {
      complaintLanguage: 'en',
      complaintTranslatedEn: '',
      complaintTranslatedId: '',
    };
  }

  const lower = original.toLowerCase();
  const exactMatch = EXACT_TEMPLATE_PAIRS.find(
    (p) => p.en.toLowerCase() === lower || p.id.toLowerCase() === lower
  );

  if (exactMatch) {
    const isId = exactMatch.id.toLowerCase() === lower;
    return {
      complaintLanguage: isId ? 'id' : 'en',
      complaintTranslatedEn: exactMatch.en,
      complaintTranslatedId: exactMatch.id,
    };
  }

  // No high-confidence full translation available -> keep alternate field empty
  // so doctors never see corrupted mixed-language sentences.
  const complaintLanguage = detectComplaintLanguage(original);
  return {
    complaintLanguage,
    complaintTranslatedEn: '',
    complaintTranslatedId: '',
  };
};

module.exports = {
  COMPLIMENT_KEYS,
  IMPROVEMENT_KEYS,
  maskReviewerName,
  emptyRatingStats,
  recalculateDoctorRatingStats,
  detectAndTranslateComplaint,
};
