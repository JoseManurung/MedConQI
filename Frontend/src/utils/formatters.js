const SPECIALTY_MAP_ID = {
  Cardiology: 'Kardiologi',
  Oncology: 'Onkologi',
  Endocrinology: 'Endokrinologi',
  Neurology: 'Neurologi',
  Pulmonology: 'Pulmonologi',
  'Internal Medicine': 'Penyakit Dalam',
  'General Practice': 'Praktik Umum',
  'Emergency Medicine': 'Kedokteran Darurat',
  Pediatrics: 'Pediatri / Anak',
  'Obstetrics & Gynecology': 'Obstetri & Ginekologi',
  Urogynecology: 'Uroginekologi',
  Andrology: 'Andrologi',
  ENT: 'THT-KL',
  Ophthalmology: 'Mata (Oftalmologi)',
  Dermatology: 'Kulit & Kelamin',
  'Aesthetic Medicine': 'Kedokteran Estetika',
  Orthopedics: 'Ortopedi',
  Psychiatry: 'Psikiatri',
  'Cardiology / Emergency Medicine': 'Kardiologi / Kedokteran Darurat',
  'Pulmonology / Emergency Medicine': 'Pulmonologi / Kedokteran Darurat',
  'Neurology / Emergency Medicine': 'Neurologi / Kedokteran Darurat',
  'Emergency Medicine / Psychiatry': 'Kedokteran Darurat / Psikiatri',
  'Clinical Genetics & Nutrigenomics': 'Genetika Klinis & Nutrigenomik',
  'Infectious Diseases & Clinical Microbiology': 'Penyakit Infeksi & Mikrobiologi Klinis',
  'Infectious Diseases & Travel Medicine': 'Penyakit Infeksi & Kedokteran Perjalanan',
  'Rheumatology / Immunology': 'Reumatologi / Imunologi',
  'Geriatrics / Preventive Medicine': 'Geriatri / Kedokteran Preventif',
  'Tropical Medicine': 'Kedokteran Tropis',
  'Dentistry / Oral Medicine': 'Kedokteran Gigi & Penyakit Mulut',
  'Clinical Nutrition': 'Gizi Klinis',
  'Clinical Pharmacology & Pharmacogenomics': 'Farmakologi Klinis & Farmakogenomik',
  'Nephrology & Renal Medicine': 'Nefrologi & Ginjal-Hipertensi',
};

const KEYWORD_MAP_ID = {
  'chest pain': 'Nyeri dada',
  hypertension: 'Hipertensi',
  'breast lump': 'Benjolan payudara',
  oncology: 'Onkologi',
  'fasting glucose': 'Gula darah puasa',
  'diabetes mellitus': 'Diabetes melitus',
  polyuria: 'Sering buang air kecil',
  migraine: 'Migrain',
  headache: 'Sakit kepala',
  stroke: 'Stroke',
  seizure: 'Kejang',
  neuropathy: 'Neuropati',
  asthma: 'Asma',
  copd: 'PPOK',
  dyspnea: 'Sesak napas',
  'chronic cough': 'Batuk kronis',
  spirometry: 'Spirometri',
  creatinine: 'Kreatinin',
  hemoglobin: 'Hemoglobin',
  autoimmune: 'Autoimun',
  'preventive care': 'Perawatan preventif',
  fever: 'Demam',
  fatigue: 'Kelelahan',
  'health screening': 'Skrining kesehatan',
  'pediatric allergy': 'Alergi anak',
  immunization: 'Imunisasi',
  'growth monitoring': 'Pemantauan tumbuh kembang',
  'prenatal care': 'Perawatan prenatal',
  ultrasound: 'USG',
  'menstrual health': 'Kesehatan menstruasi',
  fertility: 'Kesuburan',
  'pelvic floor': 'Dasar panggul',
  'female reproductive health': 'Kesehatan reproduksi wanita',
  urodynamics: 'Urodinamik',
  incontinence: 'Inkontinensia',
  'male fertility': 'Kesuburan pria',
  testosterone: 'Testosteron',
  'reproductive health': 'Kesehatan reproduksi',
  'hormonal profile': 'Profil hormon',
  sinusitis: 'Sinusitis',
  'allergic rhinitis': 'Rinitis alergi',
  audiometry: 'Audiometri',
  tonsillitis: 'Tonsilitis',
  vertigo: 'Vertigo',
  'sleep apnea': 'Sleep apnea',
  'voice disorders': 'Gangguan suara',
  endoscopy: 'Endoskopi',
  'chronic sinusitis': 'Sinusitis kronis',
  'blurred vision': 'Pandangan kabur',
  glaucoma: 'Glaukoma',
  cataract: 'Katarak',
  'diabetic retinopathy': 'Retinopati diabetik',
  eczema: 'Eksim',
  acne: 'Jerawat',
  'skin rash': 'Ruam kulit',
  'allergy testing': 'Tes alergi',
  psoriasis: 'Psoriasis',
  'laser therapy': 'Terapi laser',
  'skin rejuvenation': 'Peremajaan kulit',
  'hyper-pigmentation': 'Hiperpigmentasi',
  'anti-aging': 'Anti-penuaan',
  'joint pain': 'Nyeri sendi',
  'fracture care': 'Perawatan patah tulang',
  'sports injury': 'Cedera olahraga',
  'spine health': 'Kesehatan tulang belakang',
  anxiety: 'Kecemasan',
  depression: 'Depresi',
  insomnia: 'Insomnia',
  'stress management': 'Manajemen stres',
  tuberculosis: 'Tuberkulosis',
  pneumonia: 'Pneumonia',
  'shortness of breath': 'Sesak napas',
  'red-flag triage': 'Triase gawat darurat',
  trauma: 'Trauma',
  'acute care': 'Perawatan akut',
  'ldl cholesterol': 'Kolesterol LDL',
  'brca1/2': 'BRCA1/2',
  pharmacogenomics: 'Farmakogenomik',
  'hereditary screening': 'Skrining herediter',
  nutrigenomics: 'Nutrigenomik',
  'genetic counseling': 'Konseling genetik',
  'antimicrobial stewardship': 'Penatagunaan antimikroba',
  sepsis: 'Sepsis',
  'viral hepatitis': 'Hepatitis virus',
  'fungal infection': 'Infeksi jamur',
  'culture sensitivity': 'Uji kepekaan kultur',
  'travel vaccination': 'Vaksinasi perjalanan',
  dengue: 'Demam berdarah (DBD)',
  typhoid: 'Tifoid',
  'malaria prophylaxis': 'Profilaksis malaria',
  'post-travel fever': 'Demam pasca-perjalanan',
  'rheumatoid arthritis': 'Artritis reumatoid',
  'lupus (sle)': 'Lupus (SLE)',
  'ana profile': 'Profil ANA',
  'joint inflammation': 'Peradangan sendi',
  'biologic therapy': 'Terapi biologis',
  'frailty screening': 'Skrining kerapuhan lansia',
  'memory care': 'Perawatan memori',
  'polypharmacy review': 'Tinjauan polifarmasi',
  'fall prevention': 'Pencegahan jatuh',
  'healthy aging': 'Penuaan sehat',
  'dengue fever': 'Demam berdarah dengue',
  leptospirosis: 'Leptospirosis',
  'tropical malaria': 'Malaria tropis',
  'parasitic infection': 'Infeksi parasit',
  'vector-borne fever': 'Demam tular vektor',
  'oral lesions': 'Lesi rongga mulut',
  'periodontal care': 'Perawatan periodontal',
  'tmj pain': 'Nyeri sendi rahang (TMJ)',
  'dry mouth': 'Mulut kering',
  'oral cancer screening': 'Skrining kanker mulut',
  'metabolic nutrition': 'Nutrisi metabolik',
  'medical dietetics': 'Dietetik medis',
  malnutrition: 'Malnutrisi',
  'bariatric nutrition': 'Nutrisi bariatrik',
  'micronutrient panel': 'Panel mikronutrien',
  'drug interactions': 'Interaksi obat',
  'cyp450 testing': 'Tes CYP450',
  'dose optimization': 'Optimasi dosis',
  'adverse drug reaction': 'Reaksi obat merugikan',
  polypharmacy: 'Polifarmasi',
  'egfr decline': 'Penurunan eGFR',
  'chronic kidney disease': 'Penyakit ginjal kronis',
  proteinuria: 'Proteinuria',
  'electrolyte balance': 'Keseimbangan elektrolit',
  'renal hypertension': 'Hipertensi renal',
};

const STATUS_MAP_ID = {
  pending: 'MENUNGGU',
  approved: 'DISETUJUI',
  rejected: 'DITOLAK',
  completed: 'SELESAI',
  waitlist: 'DAFTAR TUNGGU',
};

const RISK_MAP_ID = {
  LOW: 'RENDAH',
  MEDIUM: 'SEDANG',
  HIGH: 'TINGGI',
};

const AUDIT_ACTION_MAP = {
  en: {
    VIEW_FHIR_SUMMARY: 'View FHIR Summary',
    DOWNLOAD_RAW_DOCUMENT: 'Download Patient Document',
    APPROVE_APPOINTMENT: 'Approve Appointment',
    REJECT_APPOINTMENT: 'Reject Appointment',
  },
  id: {
    VIEW_FHIR_SUMMARY: 'Lihat Ringkasan FHIR',
    DOWNLOAD_RAW_DOCUMENT: 'Unduh Dokumen Pasien',
    APPROVE_APPOINTMENT: 'Setujui Janji Temu',
    REJECT_APPOINTMENT: 'Tolak Janji Temu',
  },
};

const GENDER_MAP_ID = {
  Male: 'Laki-laki',
  Female: 'Perempuan',
  Other: 'Lainnya',
};

const NATIONALITY_MAP_ID = {
  Indonesia: 'Indonesia',
  Australia: 'Australia',
  Malaysia: 'Malaysia',
  India: 'India',
  Poland: 'Polandia',
  Russia: 'Rusia',
  France: 'Prancis',
  Italy: 'Italia',
  Ireland: 'Irlandia',
  Brazil: 'Brasil',
  Netherlands: 'Belanda',
  Spain: 'Spanyol',
  Germany: 'Jerman',
  Norway: 'Norwegia',
  Singapore: 'Singapura',
  'United Kingdom': 'Inggris',
  'United States': 'Amerika Serikat',
  Sweden: 'Swedia',
  Switzerland: 'Swiss',
  Thailand: 'Thailand',
  Canada: 'Kanada',
  Japan: 'Jepang',
  'South Korea': 'Korea Selatan',
  China: 'Tiongkok',
};

const DAY_MAP_ID = {
  Mon: 'Sen',
  Tue: 'Sel',
  Wed: 'Rab',
  Thu: 'Kam',
  Fri: 'Jum',
  Sat: 'Sab',
  Sun: 'Min',
  Daily: 'Setiap Hari',
  only: 'saja',
};

const REVIEW_COMMENT_TRANSLATIONS = [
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

export const COMPLIMENT_KEYS = [
  'attentive',
  'clear_explanation',
  'on_time',
  'empathetic',
  'thorough',
];

export const IMPROVEMENT_KEYS = [
  'communication',
  'wait_time',
  'thoroughness',
  'empathy',
  'clinic_comfort',
];

export const formatCurrency = (amount, lang = 'en') => {
  const numeric = Number(amount || 0);
  if (lang === 'id') {
    return `Rp ${numeric.toLocaleString('id-ID')}`;
  }
  return `IDR ${numeric.toLocaleString('en-US')}`;
};

export const formatExperience = (experience, lang = 'en') => {
  const raw = String(experience || '').trim();
  if (!raw) return '-';
  if (lang === 'id') {
    return raw.replace(/\byears?\b/gi, 'tahun').replace(/\bthn\b/gi, 'tahun');
  }
  return raw.replace(/\btahun\b/gi, 'years');
};

export const localizeSpecialty = (specialty, lang = 'en') => {
  if (!specialty) return '-';
  if (lang === 'id') {
    return SPECIALTY_MAP_ID[specialty] || specialty;
  }
  return specialty;
};

const SHAP_FEATURE_TITLES = {
  en: {
    lead_time_days: 'Booking lead time',
    distance_km: 'Travel distance',
    no_show_history_count: 'Prior missed appointments',
    chronic_conditions_count: 'Chronic condition burden',
    has_caregiver_proxy: 'Caregiver accompaniment',
    is_morning_slot: 'Appointment window',
    has_lab_report: 'Pre-visit lab report',
    estimated_duration_minutes: 'Estimated slot duration',
    age: 'Patient age',
  },
  id: {
    lead_time_days: 'Jeda waktu pemesanan',
    distance_km: 'Jarak tempuh ke klinik',
    no_show_history_count: 'Riwayat ketidakhadiran',
    chronic_conditions_count: 'Beban penyakit kronis',
    has_caregiver_proxy: 'Pendampingan wali',
    is_morning_slot: 'Waktu kunjungan',
    has_lab_report: 'Laporan lab pra-kunjungan',
    estimated_duration_minutes: 'Estimasi durasi konsultasi',
    age: 'Usia pasien',
  },
};

export const localizeShapFeatureTitle = (feature = '', lang = 'en') => {
  const key = String(feature || '').trim();
  const locale = lang === 'id' ? 'id' : 'en';
  return SHAP_FEATURE_TITLES[locale][key] || key.replace(/_/g, ' ');
};

export const localizeShapFactorLabel = (label = '', lang = 'en') => {
  const raw = String(label || '').trim();
  if (!raw || lang !== 'id') return raw;

  let m = raw.match(/^(\d+)-day booking lead time \(fallback heuristic\)$/i);
  if (m) return `Jeda pemesanan ${m[1]} hari (heuristik lokal)`;

  m = raw.match(/^(\d+)-day booking lead time$/i);
  if (m) return `Jeda pemesanan ${m[1]} hari`;

  m = raw.match(/^([\d.]+) km distance to clinic$/i);
  if (m) return `Jarak ${m[1]} km ke klinik`;

  m = raw.match(/^(\d+) prior missed appointment\(s\)$/i);
  if (m) return `${m[1]} riwayat tidak hadir sebelumnya`;

  m = raw.match(/^Patient age (\d+)$/i);
  if (m) return `Usia pasien ${m[1]} tahun`;

  m = raw.match(/^(\d+) chronic condition\(s\)$/i);
  if (m) return `${m[1]} riwayat penyakit kronis`;

  if (/^Caregiver proxy enabled$/i.test(raw)) return 'Pendampingan wali aktif';
  if (/^No caregiver proxy$/i.test(raw)) return 'Tanpa pendampingan wali';
  if (/^Morning slot$/i.test(raw)) return 'Sesi pagi';
  if (/^Afternoon\/evening slot$/i.test(raw)) return 'Sesi siang/sore';
  if (/^Pre-visit lab report attached$/i.test(raw)) return 'Laporan lab pra-kunjungan terlampir';
  if (/^No pre-visit lab report$/i.test(raw)) return 'Tanpa laporan lab pra-kunjungan';

  m = raw.match(/(\d+)\s*min(?:ute)?s?/i);
  if (m) return `Estimasi durasi ${m[1]} menit`;

  return raw;
};

const BIOMARKER_MAP_ID = {
  'fasting glucose': 'Glukosa Puasa',
  'blood glucose': 'Gula Darah',
  'random glucose': 'Gula Darah Sewaktu',
  creatinine: 'Kreatinin',
  hemoglobin: 'Hemoglobin',
  'ldl cholesterol': 'Kolesterol LDL',
  'hdl cholesterol': 'Kolesterol HDL',
  triglycerides: 'Trigliserida',
  'total cholesterol': 'Kolesterol Total',
  'blood pressure': 'Tekanan Darah',
  platelets: 'Trombosit',
  'white blood cells': 'Leukosit (WBC)',
  'c-reactive protein': 'Protein C-Reaktif (CRP)',
};

const INTERPRETATION_MAP_ID = {
  HIGH: 'TINGGI',
  LOW: 'RENDAH',
  NORMAL: 'NORMAL',
  ABNORMAL: 'ABNORMAL',
  ABNORMAL_POSITIVE: 'ABNORMAL / POSITIF',
  POSITIVE: 'POSITIF',
  NEGATIVE: 'NEGATIF',
  INDETERMINATE: 'TIDAK PASTI',
  A: 'ABNORMAL',
  N: 'NORMAL',
};

export const localizeBiomarkerName = (name = '', lang = 'en') => {
  const raw = String(name || '').trim();
  if (!raw || lang !== 'id') return raw;
  return BIOMARKER_MAP_ID[raw.toLowerCase()] || raw;
};

export const localizeInterpretation = (label = '', lang = 'en') => {
  const raw = String(label || '').trim();
  if (!raw || lang !== 'id') return raw;
  return INTERPRETATION_MAP_ID[raw.toUpperCase()] || raw;
};

export const localizeConditionName = (name = '', lang = 'en') => {
  const raw = String(name || '').trim();
  if (!raw || lang !== 'id') return raw;
  const key = raw.toLowerCase();
  if (key === 'dyspnea') return 'Sesak napas';
  if (key === 'palpitations') return 'Jantung berdebar';
  if (key === 'fatigue') return 'Kelelahan';
  if (key === 'dizziness') return 'Pusing';
  if (key === 'nausea') return 'Mual';
  if (key === 'cough') return 'Batuk';
  return KEYWORD_MAP_ID[key] || raw;
};

export const localizeRoutingReason = (reason = '', lang = 'en') => {
  const raw = String(reason || '').trim();
  if (!raw || lang !== 'id') return raw;

  const basedOnMatch = raw.match(/^Clinical routing to (.+?) based on (.+?)\.?$/i);
  if (basedOnMatch) {
    const specId = localizeSpecialty(basedOnMatch[1].trim(), 'id');
    const translatedReasons = basedOnMatch[2]
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const abnMatch = part.match(/^Abnormal\s+(.+?)\s*\(([^)]+)\)$/i);
        if (abnMatch) {
          return `${localizeBiomarkerName(abnMatch[1].trim(), 'id')} abnormal (${abnMatch[2]})`;
        }
        return localizeConditionName(part, 'id');
      });
    return `Rujukan klinis ke ${specId} berdasarkan ${translatedReasons.join(', ')}.`;
  }

  const alignMatch = raw.match(/^Symptom profile aligns with (.+?)\.?$/i);
  if (alignMatch) {
    return `Profil gejala sesuai dengan ${localizeSpecialty(alignMatch[1].trim(), 'id')}.`;
  }
  if (/^Standard primary consultation routing\.?$/i.test(raw)) {
    return 'Rujukan konsultasi primer standar.';
  }
  if (/^Emergency symptom pattern detected via local safety guardrail\.?$/i.test(raw)) {
    return 'Pola gejala gawat darurat terdeteksi melalui pagar pengaman lokal.';
  }
  if (/^Immediate emergency intervention required/i.test(raw)) {
    return 'Intervensi gawat darurat segera diperlukan berdasarkan skrining gejala tanda bahaya.';
  }
  if (/^ML-Service unavailable; assigned standard clinical routing\.?$/i.test(raw)) {
    return 'Layanan ML tidak tersedia; ditetapkan ke rute klinis standar.';
  }

  return raw;
};

export const localizeKeyword = (keyword, lang = 'en') => {
  if (!keyword) return '';
  if (lang === 'id') {
    const key = String(keyword).trim().toLowerCase();
    return KEYWORD_MAP_ID[key] || keyword;
  }
  return keyword;
};

export const localizeGender = (gender, lang = 'en') => {
  if (!gender) return '-';
  if (lang === 'id') return GENDER_MAP_ID[gender] || gender;
  return gender;
};

export const localizeNationality = (nationality, lang = 'en') => {
  if (!nationality) return '';
  const clean = String(nationality).replace(/\s*\([^)]*\)/g, '').trim();
  if (lang === 'id') {
    return NATIONALITY_MAP_ID[clean] || clean;
  }
  return clean;
};

export const formatTime12h = (timeStr = '') => {
  const raw = String(timeStr || '').trim();
  const match = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return raw || '-';
  let hour = Number(match[1]);
  const minute = match[2];
  const suffix = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12;
  if (hour === 0) hour = 12;
  return `${hour}:${minute} ${suffix}`;
};

export const formatShiftRange = (timings, timeFormat = '12h') => {
  const start = timings?.start || '08:00';
  const end = timings?.end || '17:00';
  if (timeFormat === '24h') {
    return `${start} - ${end}`;
  }
  return `${formatTime12h(start)} - ${formatTime12h(end)}`;
};

export const formatDateTimePref = (dateInput, timeFormat = '12h', lang = 'en') => {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const locale = lang === 'id' ? 'id-ID' : 'en-US';
  return d.toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: timeFormat !== '24h',
  });
};

export const formatShiftRange12h = (timings) => formatShiftRange(timings, '12h');

export const localizePracticeDays = (days, lang = 'en') => {
  const raw = String(days || 'Mon-Fri').trim();
  if (lang !== 'id') return raw;
  return raw
    .replace(/\bMon\b/g, DAY_MAP_ID.Mon)
    .replace(/\bTue\b/g, DAY_MAP_ID.Tue)
    .replace(/\bWed\b/g, DAY_MAP_ID.Wed)
    .replace(/\bThu\b/g, DAY_MAP_ID.Thu)
    .replace(/\bFri\b/g, DAY_MAP_ID.Fri)
    .replace(/\bSat\b/g, DAY_MAP_ID.Sat)
    .replace(/\bSun\b/g, DAY_MAP_ID.Sun)
    .replace(/\bDaily\b/gi, DAY_MAP_ID.Daily)
    .replace(/\bonly\b/gi, DAY_MAP_ID.only);
};

export const getReviewCommentTranslation = (comment = '', lang = 'en') => {
  const trimmed = String(comment || '').trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  const found = REVIEW_COMMENT_TRANSLATIONS.find(
    (p) => p.en.toLowerCase() === lower || p.id.toLowerCase() === lower
  );
  if (!found) return null;
  const target = lang === 'id' ? found.id : found.en;
  return target.toLowerCase() !== lower ? target : null;
};

export const localizeStatus = (status, lang = 'en') => {
  const key = String(status || '').toLowerCase();
  if (lang === 'id') {
    return STATUS_MAP_ID[key] || String(status || '').toUpperCase();
  }
  return String(status || '').toUpperCase();
};

export const localizeRiskLevel = (level, lang = 'en') => {
  const key = String(level || 'LOW').toUpperCase();
  if (lang === 'id') {
    return RISK_MAP_ID[key] || key;
  }
  return key;
};

export const localizeAuditAction = (action, lang = 'en') => {
  const table = AUDIT_ACTION_MAP[lang] || AUDIT_ACTION_MAP.en;
  return table[action] || action;
};

export const localizeAuditDetails = (action, details = '', lang = 'en') => {
  const raw = String(details || '').trim();
  if (!raw || lang !== 'id') return raw || '-';

  if (action === 'VIEW_FHIR_SUMMARY') {
    if (raw.includes('Admin inspected clinical FHIR R4')) {
      return 'Admin memeriksa metadata klinis HL7 FHIR R4 & triase.';
    }
    return 'Melihat ringkasan HL7 FHIR R4 dan analisis risiko ketidakdatangan.';
  }
  if (action === 'DOWNLOAD_RAW_DOCUMENT') {
    const match = raw.match(/Downloaded raw patient file:\s*(.+)/i);
    return match
      ? `Mengunduh berkas mentah pasien: ${match[1]}`
      : raw.replace(/Downloaded raw patient file:/i, 'Mengunduh berkas mentah pasien:');
  }
  if (action === 'APPROVE_APPOINTMENT') {
    return raw
      .replace(/\bapproved appointment for\b/i, 'menyetujui janji temu untuk')
      .replace(/\bapproved appointment\b/i, 'menyetujui janji temu')
      .replace(/\|\s*Note:/i, '| Catatan:');
  }
  if (action === 'REJECT_APPOINTMENT') {
    return raw
      .replace(/\brejected appointment\b/i, 'menolak janji temu')
      .replace(/\|\s*Reason:/i, '| Alasan:');
  }
  return raw;
};

export const localizeAuthError = (err, lang = 'en', fallbackEn = 'Request failed') => {
  const data = err?.response?.data || {};
  const code = data.errorCode || '';
  const message = String(data.message || '').trim();

  if (lang === 'id') {
    if (code === 'INVALID_CREDENTIALS' || /invalid email or password/i.test(message)) {
      return 'Email atau kata sandi tidak valid.';
    }
    if (code === 'USER_NOT_FOUND' || /user account not found/i.test(message)) {
      return 'Akun pengguna tidak ditemukan.';
    }
    if (code === 'EMAIL_EXISTS' || /already exists/i.test(message)) {
      return 'Akun dengan email ini sudah terdaftar.';
    }
    if (/email and password are required/i.test(message)) {
      return 'Email dan kata sandi wajib diisi.';
    }
    if (/fullName, email, password, and phone are required/i.test(message)) {
      return 'Nama lengkap, email, kata sandi, dan nomor telepon wajib diisi.';
    }
    if (code === 'EMAIL_NOT_VERIFIED' || /verification is pending/i.test(message)) {
      return 'Verifikasi email masih tertunda. Silakan verifikasi email Anda sebelum masuk.';
    }
    if (code === 'WEAK_PASSWORD' || /at least 8 characters/i.test(message)) {
      return 'Kata sandi harus minimal 8 karakter dan mencakup huruf besar, huruf kecil, angka, serta simbol khusus.';
    }
    if (code === 'PASSWORD_MISMATCH' || /do not match/i.test(message)) {
      return 'Kata sandi dan Konfirmasi Kata Sandi tidak cocok.';
    }
    if (code === 'INVALID_TOKEN' || /invalid or has expired/i.test(message)) {
      return 'Token verifikasi atau reset tidak valid atau sudah kedaluwarsa.';
    }
    if (code === 'INVALID_CURRENT_PASSWORD' || /current password is incorrect/i.test(message)) {
      return 'Kata sandi saat ini salah.';
    }
    if (/credential pdf is required/i.test(message)) {
      return 'Dokumen PDF kredensial medis / STR / SIP wajib diunggah.';
    }
    if (/unable to sign in/i.test(fallbackEn) && !message) {
      return 'Tidak dapat masuk. Periksa kredensial dan koneksi server.';
    }
  }

  return message || fallbackEn;
};

export const maskReviewerName = (fullName = 'Patient') => {
  const cleaned = String(fullName || 'Patient').trim();
  if (!cleaned) return 'P******';
  return cleaned
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? part : `${part[0]}${'*'.repeat(Math.min(part.length - 1, 6))}`))
    .join(' ');
};

export const resolveAssetUrl = (relativeOrFullUrl) => {
  if (!relativeOrFullUrl) return null;
  if (/^https?:\/\//i.test(relativeOrFullUrl) || relativeOrFullUrl.startsWith('data:')) {
    return relativeOrFullUrl;
  }
  const base = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
  return `${base.replace(/\/$/, '')}${relativeOrFullUrl.startsWith('/') ? '' : '/'}${relativeOrFullUrl}`;
};
