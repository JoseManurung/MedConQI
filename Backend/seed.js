const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config();

const connectToDB = require('./config/connectToDB');
const userModel = require('./schemas/userModel');
const docModel = require('./schemas/docModel');
const appointmentModel = require('./schemas/appointmentModel');
const auditLogModel = require('./schemas/auditLogModel');
const {
  emptyRatingStats,
  recalculateDoctorRatingStats,
  detectAndTranslateComplaint,
} = require('./utils/clinicalHelpers');
const { normalizeLegacyText } = require('./utils/titleGuard');

const normalizeLegacySnapshots = async () => {
  const appointments = await appointmentModel.find({}, 'userInfo doctorInfo').lean();
  for (const appt of appointments) {
    const patch = {};
    if (appt.userInfo?.email) {
      const nextEmail = normalizeLegacyText(appt.userInfo.email);
      if (nextEmail !== appt.userInfo.email) patch['userInfo.email'] = nextEmail;
    }
    if (appt.userInfo?.fullName) {
      const nextName = normalizeLegacyText(appt.userInfo.fullName);
      if (nextName !== appt.userInfo.fullName) patch['userInfo.fullName'] = nextName;
    }
    if (appt.doctorInfo?.email) {
      const nextEmail = normalizeLegacyText(appt.doctorInfo.email);
      if (nextEmail !== appt.doctorInfo.email) patch['doctorInfo.email'] = nextEmail;
    }
    if (appt.doctorInfo?.fullName) {
      const nextName = normalizeLegacyText(appt.doctorInfo.fullName);
      if (nextName !== appt.doctorInfo.fullName) patch['doctorInfo.fullName'] = nextName;
    }
    if (Object.keys(patch).length > 0) {
      await appointmentModel.updateOne({ _id: appt._id }, { $set: patch });
    }
  }

  const auditLogs = await auditLogModel.find({}, 'details').lean();
  for (const log of auditLogs) {
    if (typeof log.details === 'string' && log.details) {
      const nextDetails = normalizeLegacyText(log.details);
      if (nextDetails !== log.details) {
        await auditLogModel.updateOne({ _id: log._id }, { $set: { details: nextDetails } });
      }
    }
  }

  // Clean stored legacy double-titles (e.g., "Dr. Dr. Anisa Wijaya, Sp.JP") inside notifications
  const users = await userModel.find({}, 'notification seennotification').lean();
  for (const u of users) {
    let changed = false;
    const cleanList = (arr) =>
      Array.isArray(arr)
        ? arr.map((item) => {
            if (item && typeof item.message === 'string') {
              const nextMsg = normalizeLegacyText(item.message);
              if (nextMsg !== item.message) {
                changed = true;
                return { ...item, message: nextMsg };
              }
            }
            return item;
          })
        : arr;

    const nextNotif = cleanList(u.notification);
    const nextSeen = cleanList(u.seennotification);
    if (changed) {
      await userModel.updateOne(
        { _id: u._id },
        { $set: { notification: nextNotif, seennotification: nextSeen } }
      );
    }
  }
};

const upsertUser = async ({
  email,
  legacyEmails = [],
  fullName,
  passwordHash,
  phone,
  type,
  isdoctor,
  demographicProfile,
  noShowHistoryCount = 0,
}) => {
  let user = await userModel.findOne({ email });
  if (!user && Array.isArray(legacyEmails)) {
    for (const legacyEmail of legacyEmails) {
      if (!legacyEmail) continue;
      user = await userModel.findOne({ email: legacyEmail });
      if (user) break;
    }
  }

  if (user) {
    user.email = email;
    user.fullName = fullName;
    user.password = passwordHash; // Always sync demo password to fix stale/mismatched hashes
    user.phone = phone;
    user.type = type;
    user.isdoctor = isdoctor;
    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;
    if (demographicProfile) {
      user.demographicProfile = demographicProfile;
    }
    if (noShowHistoryCount !== undefined) {
      user.noShowHistoryCount = noShowHistoryCount;
    }
    await user.save();
    return user;
  }

  return userModel.create({
    fullName,
    email,
    password: passwordHash,
    phone,
    type,
    isdoctor,
    isEmailVerified: true,
    demographicProfile: demographicProfile || {
      age: 38,
      gender: 'Other',
      distanceKm: 4.5,
      chronicConditions: [],
    },
    noShowHistoryCount,
  });
};

const upsertSeedAppointment = async ({
  patientUser,
  doctorDoc,
  date,
  status,
  patientComplaint,
  caregiverProxy = { isProxy: false, caregiverName: '', relationship: '' },
  triageMetadata,
  noShowRisk,
  doctorNote = '',
}) => {
  const existing = await appointmentModel.findOne({
    userId: patientUser._id,
    doctorId: doctorDoc._id,
    patientComplaint,
  });

    if (existing) {
      const trans = detectAndTranslateComplaint(patientComplaint);
      existing.complaintLanguage = trans.complaintLanguage;
      existing.complaintTranslatedEn = trans.complaintTranslatedEn;
      existing.complaintTranslatedId = trans.complaintTranslatedId;
      await existing.save();
      return existing;
    }

  const trans = detectAndTranslateComplaint(patientComplaint);

  return appointmentModel.create({
    userId: patientUser._id,
    doctorId: doctorDoc._id,
    userInfo: {
      _id: patientUser._id,
      fullName: patientUser.fullName,
      email: patientUser.email,
      phone: patientUser.phone,
      gender: patientUser.demographicProfile?.gender || 'Other',
      demographicProfile: patientUser.demographicProfile,
    },
    doctorInfo: {
      _id: doctorDoc._id,
      userId: doctorDoc.userId,
      fullName: doctorDoc.fullName,
      specialization: doctorDoc.specialization,
      fees: doctorDoc.fees,
      address: doctorDoc.address,
      timings: doctorDoc.timings,
      gender: doctorDoc.gender,
    },
    date,
    document: null,
    status,
    doctorNote,
    patientComplaint,
    complaintLanguage: trans.complaintLanguage,
    complaintTranslatedEn: trans.complaintTranslatedEn,
    complaintTranslatedId: trans.complaintTranslatedId,
    caregiverProxy,
    pdpConsent: {
      consented: true,
      consentedAt: new Date(),
      purpose:
        'Clinical triage, scheduling intelligence, and HL7 FHIR R4 structuring under UU PDP No. 27/2022',
    },
    triageMetadata,
    fhirBundle: {
      resourceType: 'Bundle',
      type: 'collection',
      entries: [],
    },
    noShowRisk,
  });
};

const seedDatabase = async () => {
  await connectToDB();

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('MedConQI@2026', salt);

  // 1. Admin Account
  await upsertUser({
    email: 'admin@medconqi.com',
    legacyEmails: ['admin@medconqi.org'],
    fullName: 'MedConQI Chief Administrator',
    passwordHash: hashedPassword,
    phone: '+628110000001',
    type: 'admin',
    isdoctor: false,
    demographicProfile: {
      age: 44,
      gender: 'Other',
      nationality: 'Indonesia',
      distanceKm: 2.5,
      chronicConditions: [],
    },
  });

  // 2. Three Diverse Demo Patients (all @medconqi.com, password MedConQI@2026)
  const patient1 = await upsertUser({
    email: 'patient1@medconqi.com',
    legacyEmails: ['patient@medconqi.org', 'patient@medconqi.com'],
    fullName: 'Budi Santoso',
    passwordHash: hashedPassword,
    phone: '+6281234567890',
    type: 'user',
    isdoctor: false,
    demographicProfile: {
      age: 52,
      gender: 'Male',
      nationality: 'Indonesia',
      distanceKm: 7.5,
      chronicConditions: ['Type 2 Diabetes', 'Hypertension'],
    },
    noShowHistoryCount: 0,
  });

  const patient2 = await upsertUser({
    email: 'patient2@medconqi.com',
    fullName: 'Ingrid Solberg',
    passwordHash: hashedPassword,
    phone: '+4791234567',
    type: 'user',
    isdoctor: false,
    demographicProfile: {
      age: 29,
      gender: 'Female',
      nationality: 'Norway',
      distanceKm: 4.2,
      chronicConditions: ['Mild Anemia'],
    },
    noShowHistoryCount: 0,
  });

  const patient3 = await upsertUser({
    email: 'patient3@medconqi.com',
    fullName: 'Hannah Weber',
    passwordHash: hashedPassword,
    phone: '+4915123456789',
    type: 'user',
    isdoctor: false,
    demographicProfile: {
      age: 13,
      gender: 'Female',
      nationality: 'Germany',
      distanceKm: 6.8,
      chronicConditions: ['Allergic Rhinitis'],
    },
    noShowHistoryCount: 0,
  });

  // 3. Comprehensive General Hospital + International Specialist Roster (20 doctors)
  // Indonesian doctors use lowercase `dr.` where applicable.
  // Australian Prof. Liam Henderson (age 61) is the oldest physician.
  // Each foreign physician uses their respective country calling code.
  const sampleDoctors = [
    // --- Core Specialties (Indonesian + Initial International) ---
    {
      email: 'cardio@medconqi.com',
      legacyEmails: ['cardio@medconqi.org'],
      fullName: 'dr. Anisa Wijaya, Sp.JP',
      phone: '+6281311112222',
      gender: 'Female',
      nationality: 'Indonesia',
      age: 39,
      distanceKm: 5.4,
      address: 'RSUP Nasional Heart Center, Lt. 3, Jakarta',
      specialization: 'Cardiology',
      experience: '11 years',
      fees: 350000,
      timings: { start: '08:00', end: '16:00' },
      practiceDays: 'Mon-Fri',
      clinicalKeywords: ['Troponin I', 'Chest pain', 'Hypertension', 'LDL Cholesterol'],
      defaultSlotMinutes: 20,
    },
    {
      email: 'onco@medconqi.com',
      legacyEmails: ['onco@medconqi.org'],
      fullName: 'dr. Hendra Pratama, Sp.PD-KHOM',
      phone: '+6281333334444',
      gender: 'Male',
      nationality: 'Indonesia',
      age: 48,
      distanceKm: 8.1,
      address: 'National Oncology & Biomarker Clinic, Lt. 5, Jakarta',
      specialization: 'Oncology',
      experience: '14 years',
      fees: 450000,
      timings: { start: '09:00', end: '17:00' },
      practiceDays: 'Mon/Wed/Fri',
      clinicalKeywords: ['EGFR', 'HER2', 'BRCA1/2', 'Breast lump', 'Oncology'],
      defaultSlotMinutes: 25,
    },
    {
      email: 'endo@medconqi.com',
      legacyEmails: ['endo@medconqi.org'],
      fullName: 'dr. Siti Rahmawati, Sp.PD-KEMD',
      phone: '+6281355556666',
      gender: 'Female',
      nationality: 'Indonesia',
      age: 36,
      distanceKm: 4.6,
      address: 'MedConQI Metabolic & Endocrine Pavilion, Lt. 2, Jakarta',
      specialization: 'Endocrinology',
      experience: '9 years',
      fees: 300000,
      timings: { start: '08:30', end: '15:30' },
      practiceDays: 'Mon-Fri',
      clinicalKeywords: ['HbA1c', 'Fasting Glucose', 'TSH', 'Diabetes mellitus', 'Polyuria'],
      defaultSlotMinutes: 15,
    },
    {
      email: 'neuro@medconqi.com',
      fullName: 'Prof. Liam Henderson, MD, PhD',
      phone: '+61412345678',
      gender: 'Male',
      nationality: 'Australia',
      age: 61, // Oldest physician on roster
      distanceKm: 11.2,
      address: 'Jakarta International Neuroscience Wing, Kemang, Jakarta Selatan',
      specialization: 'Neurology',
      experience: '28 years',
      fees: 550000,
      timings: { start: '09:00', end: '16:00' },
      practiceDays: 'Tue/Thu',
      clinicalKeywords: ['Migraine', 'Headache', 'Stroke', 'Seizure', 'Neuropathy'],
      defaultSlotMinutes: 25,
    },
    {
      email: 'pulmo@medconqi.com',
      fullName: 'Nurul Izzah Binti Azman, MD, MMSc',
      phone: '+60123456789',
      gender: 'Female',
      nationality: 'Malaysia',
      age: 37,
      distanceKm: 6.3,
      address: 'MedConQI Respiratory & Thoracic Care, Pondok Indah, Jakarta',
      specialization: 'Pulmonology',
      experience: '10 years',
      fees: 375000,
      timings: { start: '08:30', end: '16:30' },
      practiceDays: 'Mon/Tue/Thu',
      clinicalKeywords: ['Asthma', 'COPD', 'Dyspnea', 'Chronic cough', 'Spirometry'],
      defaultSlotMinutes: 20,
    },
    {
      email: 'internal@medconqi.com',
      fullName: 'Dr. rer. medic. Arjun Deshmukh, MD, MSc',
      phone: '+919876543210',
      gender: 'Male',
      nationality: 'India',
      age: 45,
      distanceKm: 9.5,
      address: 'Nusantara Precision Internal Medicine Center, Menteng, Jakarta',
      specialization: 'Internal Medicine',
      experience: '12 years',
      fees: 400000,
      timings: { start: '08:00', end: '15:30' },
      practiceDays: 'Mon/Wed/Fri',
      clinicalKeywords: ['Creatinine', 'CRP', 'Hemoglobin', 'Hypertension', 'Autoimmune'],
      defaultSlotMinutes: 20,
    },
    // --- Requested GP & Pediatrician ---
    {
      email: 'gp@medconqi.com',
      fullName: 'Dr. Katarzyna Nowak, MD, MSc',
      phone: '+48501234567',
      gender: 'Female',
      nationality: 'Poland',
      age: 38,
      distanceKm: 3.4,
      address: 'MedConQI Primary & Family Care Clinic, Kuningan, Jakarta',
      specialization: 'General Practice',
      experience: '11 years',
      fees: 225000,
      timings: { start: '08:00', end: '17:00' },
      practiceDays: 'Mon-Fri',
      clinicalKeywords: ['Preventive care', 'Fever', 'Fatigue', 'Hypertension', 'Health screening'],
      defaultSlotMinutes: 15,
    },
    {
      email: 'peds@medconqi.com',
      fullName: 'Aleena Volkov, MBBS, FRCPCH, DPhil',
      phone: '+79161234567',
      gender: 'Female',
      nationality: 'Russia',
      age: 42,
      distanceKm: 5.9,
      address: 'MedConQI Children & Adolescent Pavilion, Senayan, Jakarta',
      specialization: 'Pediatrics',
      experience: '15 years',
      fees: 360000,
      timings: { start: '08:30', end: '16:00' },
      practiceDays: 'Mon-Thu',
      clinicalKeywords: ['Pediatric allergy', 'Immunization', 'Growth monitoring', 'Asthma', 'Fever'],
      defaultSlotMinutes: 20,
    },
    // --- Expanded Requested Specialties ---
    {
      email: 'obgyn@medconqi.com',
      fullName: 'dr. Ratnasari Kusumawardani, Sp.OG',
      phone: '+6281222334455',
      gender: 'Female',
      nationality: 'Indonesia',
      age: 41,
      distanceKm: 3.8,
      address: 'RSIA MedConQI Women & Maternal Health, Bandung-Jakarta Wing',
      specialization: 'Obstetrics & Gynecology',
      experience: '13 years',
      fees: 380000,
      timings: { start: '08:00', end: '15:00' },
      practiceDays: 'Mon/Wed/Sat',
      clinicalKeywords: ['Prenatal care', 'Ultrasound', 'PCOS', 'Menstrual health', 'Fertility'],
      defaultSlotMinutes: 20,
    },
    {
      email: 'urogyn@medconqi.com',
      fullName: 'Claire Moreau, MD, MSc',
      phone: '+33612345678',
      gender: 'Female',
      nationality: 'France',
      age: 46,
      distanceKm: 7.2,
      address: 'MedConQI Pelvic Floor & Urogynecology Suite, SCBD, Jakarta',
      specialization: 'Urogynecology',
      experience: '17 years',
      fees: 480000,
      timings: { start: '09:00', end: '16:00' },
      practiceDays: 'Tue/Thu',
      clinicalKeywords: ['Pelvic floor', 'Female reproductive health', 'Urodynamics', 'Incontinence'],
      defaultSlotMinutes: 25,
    },
    {
      email: 'andro@medconqi.com',
      fullName: 'Prof. dr. Raja Parlindungan Manurung, Sp.And, MMSc, PhD',
      phone: '+628119876543',
      gender: 'Male',
      nationality: 'Indonesia',
      age: 54,
      distanceKm: 6.7,
      address: 'MedConQI Men’s Health & Andrology Institute, Menteng, Jakarta',
      specialization: 'Andrology',
      experience: '22 years',
      fees: 520000,
      timings: { start: '09:00', end: '15:30' },
      practiceDays: 'Wed only',
      clinicalKeywords: ['Male fertility', 'Testosterone', 'Reproductive health', 'Hormonal profile'],
      defaultSlotMinutes: 25,
    },
    {
      email: 'ent.f@medconqi.com',
      fullName: 'dr. Maya Kartika Sari, Sp.THT-KL',
      phone: '+6281377889900',
      gender: 'Female',
      nationality: 'Indonesia',
      age: 35,
      distanceKm: 4.1,
      address: 'MedConQI ENT & Allergy Center, Lt. 4, Jakarta',
      specialization: 'ENT',
      experience: '8 years',
      fees: 310000,
      timings: { start: '08:00', end: '15:00' },
      practiceDays: 'Mon/Tue/Fri',
      clinicalKeywords: ['Sinusitis', 'Allergic rhinitis', 'Audiometry', 'Tonsillitis', 'Vertigo'],
      defaultSlotMinutes: 15,
    },
    {
      email: 'ent.m@medconqi.com',
      fullName: 'Luca Bellini, MD, MSc',
      phone: '+393471234567',
      gender: 'Male',
      nationality: 'Italy',
      age: 44,
      distanceKm: 8.6,
      address: 'MedConQI Head, Neck & ENT Surgery Unit, Pondok Indah, Jakarta',
      specialization: 'ENT',
      experience: '16 years',
      fees: 420000,
      timings: { start: '10:00', end: '17:30' },
      practiceDays: 'Tue/Thu/Sat',
      clinicalKeywords: ['Sleep apnea', 'Voice disorders', 'Endoscopy', 'Chronic sinusitis'],
      defaultSlotMinutes: 20,
    },
    {
      email: 'ophth@medconqi.com',
      fullName: 'Aoife Gallagher, MB BCh BAO, FRCOphth',
      phone: '+353871234567',
      gender: 'Female',
      nationality: 'Ireland',
      age: 40,
      distanceKm: 5.0,
      address: 'MedConQI Vision & Ophthalmology Pavilion, Kebayoran Baru, Jakarta',
      specialization: 'Ophthalmology',
      experience: '13 years',
      fees: 390000,
      timings: { start: '08:30', end: '16:30' },
      practiceDays: 'Mon/Wed/Fri',
      clinicalKeywords: ['Blurred vision', 'Glaucoma', 'Cataract', 'Diabetic retinopathy'],
      defaultSlotMinutes: 20,
    },
    {
      email: 'derm@medconqi.com',
      fullName: 'dr. Nadia Puspitasari, Sp.DV',
      phone: '+6281344556677',
      gender: 'Female',
      nationality: 'Indonesia',
      age: 34,
      distanceKm: 3.2,
      address: 'MedConQI Dermatology & Skin Clinic, Sudirman, Jakarta',
      specialization: 'Dermatology',
      experience: '7 years',
      fees: 320000,
      timings: { start: '09:00', end: '16:30' },
      practiceDays: 'Mon-Fri',
      clinicalKeywords: ['Eczema', 'Acne', 'Skin rash', 'Allergy testing', 'Psoriasis'],
      defaultSlotMinutes: 15,
    },
    {
      email: 'aesthetic@medconqi.com',
      fullName: 'Camila Mendes, MD, MSc',
      phone: '+5511987654321',
      gender: 'Female',
      nationality: 'Brazil',
      age: 33,
      distanceKm: 4.9,
      address: 'MedConQI Aesthetic & Cosmetic Medicine Studio, Senopati, Jakarta',
      specialization: 'Aesthetic Medicine',
      experience: '6 years',
      fees: 450000,
      timings: { start: '10:00', end: '18:00' },
      practiceDays: 'Wed/Fri/Sat',
      clinicalKeywords: ['Laser therapy', 'Skin rejuvenation', 'Hyper-pigmentation', 'Anti-aging'],
      defaultSlotMinutes: 25,
    },
    // --- Additional General Hospital Specialties ---
    {
      email: 'ortho@medconqi.com',
      fullName: 'Pieter van der Berg, MD, PhD',
      phone: '+31612345678',
      gender: 'Male',
      nationality: 'Netherlands',
      age: 50,
      distanceKm: 10.4,
      address: 'MedConQI Orthopedics & Sports Injury Wing, TB Simatupang, Jakarta',
      specialization: 'Orthopedics',
      experience: '20 years',
      fees: 470000,
      timings: { start: '08:30', end: '16:00' },
      practiceDays: 'Mon only',
      clinicalKeywords: ['Joint pain', 'Fracture care', 'Sports injury', 'Spine health'],
      defaultSlotMinutes: 20,
    },
    {
      email: 'psych@medconqi.com',
      fullName: 'Sofia Navarro, MD, MMSc',
      phone: '+34612345678',
      gender: 'Female',
      nationality: 'Spain',
      age: 39,
      distanceKm: 6.1,
      address: 'MedConQI Behavioral Health & Psychiatry Suite, Kemang, Jakarta',
      specialization: 'Psychiatry',
      experience: '12 years',
      fees: 410000,
      timings: { start: '09:30', end: '17:30' },
      practiceDays: 'Tue/Thu',
      clinicalKeywords: ['Anxiety', 'Depression', 'Insomnia', 'Stress management'],
      defaultSlotMinutes: 30,
    },
    {
      email: 'pulmo2@medconqi.com',
      fullName: 'dr. Dimas Mahendra, Sp.P',
      phone: '+6281299001122',
      gender: 'Male',
      nationality: 'Indonesia',
      age: 43,
      distanceKm: 7.8,
      address: 'MedConQI Pulmonary & Sleep Diagnostic Center, Kelapa Gading, Jakarta',
      specialization: 'Pulmonology',
      experience: '14 years',
      fees: 340000,
      timings: { start: '08:00', end: '16:00' },
      practiceDays: 'Mon/Wed/Fri',
      clinicalKeywords: ['Tuberculosis', 'Chronic cough', 'Pneumonia', 'Shortness of breath'],
      defaultSlotMinutes: 20,
    },
    {
      email: 'emergency@medconqi.com',
      fullName: 'dr. Raka Wibowo, Sp.EM',
      phone: '+6281122334455',
      gender: 'Male',
      nationality: 'Indonesia',
      age: 37,
      distanceKm: 2.1,
      address: 'MedConQI Acute Care & Emergency Department, Lt. 1, Jakarta',
      specialization: 'Emergency Medicine',
      experience: '10 years',
      fees: 300000,
      timings: { start: '00:00', end: '23:59' },
      practiceDays: 'Daily (24/7)',
      clinicalKeywords: ['Red-flag triage', 'Chest pain', 'Trauma', 'Acute care'],
      defaultSlotMinutes: 15,
    },
    {
      email: 'genomics@medconqi.com',
      fullName: 'Prof. Emma Johnson, MD, MMed, PhD',
      phone: '+16175550192',
      gender: 'Female',
      nationality: 'United States',
      age: 48,
      distanceKm: 4.6,
      address: 'MedConQI Precision Genomics & Nutrigenomics Center, Lt. 4, Jakarta',
      specialization: 'Clinical Genetics & Nutrigenomics',
      experience: '19 years',
      fees: 620000,
      timings: { start: '09:00', end: '16:00' },
      practiceDays: 'Mon/Wed/Fri',
      clinicalKeywords: ['BRCA1/2', 'Pharmacogenomics', 'Hereditary screening', 'Nutrigenomics', 'Genetic counseling'],
      defaultSlotMinutes: 45,
    },
    {
      email: 'infectious@medconqi.com',
      fullName: 'Prof. Clara Whitaker, MBBS, FRCP, FRCPath',
      phone: '+442079460821',
      gender: 'Female',
      nationality: 'United Kingdom',
      age: 52,
      distanceKm: 5.9,
      address: 'MedConQI Infectious Diseases & Clinical Microbiology Unit, Jakarta',
      specialization: 'Infectious Diseases & Clinical Microbiology',
      experience: '22 years',
      fees: 560000,
      timings: { start: '08:30', end: '15:30' },
      practiceDays: 'Mon-Thu',
      clinicalKeywords: ['Antimicrobial stewardship', 'Sepsis', 'Viral hepatitis', 'Fungal infection', 'Culture sensitivity'],
      defaultSlotMinutes: 30,
    },
    {
      email: 'travel@medconqi.com',
      fullName: 'dr. Adinda Lestarina Rahayu, Sp.PD-KPTI',
      phone: '+6281377889900',
      gender: 'Female',
      nationality: 'Indonesia',
      age: 44,
      distanceKm: 3.7,
      address: 'MedConQI Tropical & Travel Medicine Clinic, Menteng, Jakarta',
      specialization: 'Infectious Diseases & Travel Medicine',
      experience: '15 years',
      fees: 380000,
      timings: { start: '10:00', end: '17:00' },
      practiceDays: 'Tue/Thu/Sat',
      clinicalKeywords: ['Travel vaccination', 'Dengue', 'Typhoid', 'Malaria prophylaxis', 'Post-travel fever'],
      defaultSlotMinutes: 25,
    },
    {
      email: 'rheuma@medconqi.com',
      fullName: 'Henrik Lindqvist, MD, PhD',
      phone: '+46701234567',
      gender: 'Male',
      nationality: 'Sweden',
      age: 49,
      distanceKm: 6.8,
      address: 'MedConQI Autoimmune & Rheumatology Institute, Sudirman, Jakarta',
      specialization: 'Rheumatology / Immunology',
      experience: '18 years',
      fees: 520000,
      timings: { start: '08:00', end: '14:30' },
      practiceDays: 'Mon/Tue/Thu',
      clinicalKeywords: ['Rheumatoid arthritis', 'Lupus (SLE)', 'ANA profile', 'Joint inflammation', 'Biologic therapy'],
      defaultSlotMinutes: 30,
    },
    {
      email: 'geriatrics@medconqi.com',
      fullName: 'Dr. Mei-Ling Chen, MBBS, MMed',
      phone: '+6591234567',
      gender: 'Female',
      nationality: 'Singapore',
      age: 53,
      distanceKm: 5.2,
      address: 'MedConQI Healthy Aging & Geriatric Wing, Pondok Indah, Jakarta',
      specialization: 'Geriatrics / Preventive Medicine',
      experience: '21 years',
      fees: 470000,
      timings: { start: '07:30', end: '14:00' },
      practiceDays: 'Mon/Wed/Thu/Fri',
      clinicalKeywords: ['Frailty screening', 'Memory care', 'Polypharmacy review', 'Fall prevention', 'Healthy aging'],
      defaultSlotMinutes: 30,
    },
    {
      email: 'tropical@medconqi.com',
      fullName: 'dr. Bagus Aji Santoso, Sp.PD-KPTI',
      phone: '+6281588990011',
      gender: 'Male',
      nationality: 'Indonesia',
      age: 46,
      distanceKm: 8.4,
      address: 'MedConQI Tropical Disease Center, Cempaka Putih, Jakarta',
      specialization: 'Tropical Medicine',
      experience: '16 years',
      fees: 360000,
      timings: { start: '11:00', end: '18:30' },
      practiceDays: 'Wed-Sat',
      clinicalKeywords: ['Dengue fever', 'Leptospirosis', 'Tropical malaria', 'Parasitic infection', 'Vector-borne fever'],
      defaultSlotMinutes: 20,
    },
    {
      email: 'dentist@medconqi.com',
      fullName: 'drg. Clarissa Putri, Sp.PM',
      phone: '+6281233445599',
      gender: 'Female',
      nationality: 'Indonesia',
      age: 41,
      distanceKm: 3.1,
      address: 'MedConQI Oral Medicine & Dental Pavilion, Senopati, Jakarta',
      specialization: 'Dentistry / Oral Medicine',
      experience: '13 years',
      fees: 340000,
      timings: { start: '09:30', end: '17:30' },
      practiceDays: 'Mon-Fri',
      clinicalKeywords: ['Oral lesions', 'Periodontal care', 'TMJ pain', 'Dry mouth', 'Oral cancer screening'],
      defaultSlotMinutes: 25,
    },
    {
      email: 'nutrition@medconqi.com',
      fullName: 'Dr. med. Hannah Weber, MMSc',
      phone: '+41791234567',
      gender: 'Female',
      nationality: 'Switzerland',
      age: 47,
      distanceKm: 6.1,
      address: 'MedConQI Clinical Nutrition & Metabolic Unit, Kuningan, Jakarta',
      specialization: 'Clinical Nutrition',
      experience: '17 years',
      fees: 460000,
      timings: { start: '12:00', end: '19:30' },
      practiceDays: 'Tue/Thu',
      clinicalKeywords: ['Metabolic nutrition', 'Medical dietetics', 'Malnutrition', 'Bariatric nutrition', 'Micronutrient panel'],
      defaultSlotMinutes: 45,
    },
    {
      email: 'pharma@medconqi.com',
      fullName: 'Siriporn Wattanachai, MD, PhD, FCP',
      phone: '+66812345678',
      gender: 'Female',
      nationality: 'Thailand',
      age: 46,
      distanceKm: 7.5,
      address: 'MedConQI Clinical Pharmacology & Medication Safety Clinic, Jakarta',
      specialization: 'Clinical Pharmacology & Pharmacogenomics',
      experience: '16 years',
      fees: 480000,
      timings: { start: '10:30', end: '17:30' },
      practiceDays: 'Mon/Tue/Wed/Fri',
      clinicalKeywords: ['Drug interactions', 'CYP450 testing', 'Dose optimization', 'Adverse drug reaction', 'Polypharmacy'],
      defaultSlotMinutes: 30,
    },
    {
      email: 'nephro@medconqi.com',
      fullName: 'Dr. Jennifer MacDonald, MD, MSc, FRCPC',
      phone: '+14165550148',
      gender: 'Female',
      nationality: 'Canada',
      age: 50,
      distanceKm: 4.3,
      address: 'MedConQI Kidney & Renal Hypertension Clinic, SCBD, Jakarta',
      specialization: 'Nephrology & Renal Medicine',
      experience: '20 years',
      fees: 510000,
      timings: { start: '07:00', end: '15:00' },
      practiceDays: 'Mon/Wed/Sat',
      clinicalKeywords: ['eGFR decline', 'Chronic kidney disease', 'Proteinuria', 'Electrolyte balance', 'Renal hypertension'],
      defaultSlotMinutes: 25,
    },
  ];

  const doctorMap = {};

  for (const docData of sampleDoctors) {
    const docUser = await upsertUser({
      email: docData.email,
      legacyEmails: docData.legacyEmails || [],
      fullName: docData.fullName,
      passwordHash: hashedPassword,
      phone: docData.phone,
      type: 'user',
      isdoctor: true,
      demographicProfile: {
        age: docData.age,
        gender: docData.gender,
        distanceKm: docData.distanceKm,
        chronicConditions: [],
      },
    });

    let existingDoc = await docModel.findOne({ userId: docUser._id });
    if (!existingDoc && Array.isArray(docData.legacyEmails)) {
      for (const leg of docData.legacyEmails) {
        existingDoc = await docModel.findOne({ email: leg });
        if (existingDoc) break;
      }
    }

    if (existingDoc) {
      existingDoc.userId = docUser._id;
      existingDoc.fullName = docData.fullName;
      existingDoc.email = docData.email;
      existingDoc.phone = docData.phone;
      existingDoc.address = docData.address;
      existingDoc.specialization = docData.specialization;
      existingDoc.experience = docData.experience;
      existingDoc.fees = docData.fees;
      existingDoc.status = 'approved';
      existingDoc.timings = docData.timings;
      existingDoc.practiceDays = docData.practiceDays;
      existingDoc.clinicalKeywords = docData.clinicalKeywords;
      existingDoc.defaultSlotMinutes = docData.defaultSlotMinutes;
      existingDoc.gender = docData.gender;
      existingDoc.nationality = docData.nationality;
      existingDoc.age = docData.age;
      existingDoc.distanceKm = docData.distanceKm;
      await existingDoc.save();
      await recalculateDoctorRatingStats(existingDoc._id);
      doctorMap[docData.email] = existingDoc;
    } else {
      const created = await docModel.create({
        userId: docUser._id,
        fullName: docData.fullName,
        email: docData.email,
        phone: docData.phone,
        address: docData.address,
        specialization: docData.specialization,
        experience: docData.experience,
        fees: docData.fees,
        status: 'approved',
        timings: docData.timings,
        practiceDays: docData.practiceDays,
        clinicalKeywords: docData.clinicalKeywords,
        defaultSlotMinutes: docData.defaultSlotMinutes,
        gender: docData.gender,
        nationality: docData.nationality,
        age: docData.age,
        distanceKm: docData.distanceKm,
        ratingStats: emptyRatingStats(),
      });
      doctorMap[docData.email] = created;
    }
  }

  // 4. Seed Demo Appointments (idempotent)
  // 4a. Budi Santoso (patient1) -> COMPLETED consultation with Endocrinology (ready to test Rate Doctor!)
  await upsertSeedAppointment({
    patientUser: patient1,
    doctorDoc: doctorMap['endo@medconqi.com'],
    date: '2026-12-10T09:30',
    status: 'completed',
    doctorNote: 'HbA1c improved to 7.1%. Continue metformin and schedule follow-up in 3 months.',
    patientComplaint: 'Follow-up for Type 2 Diabetes, mild fatigue, denies chest pain or blurred vision.',
    triageMetadata: {
      isRedFlag: false,
      redFlagReasons: [],
      recommendedSpecialty: 'Endocrinology',
      routingReason: 'Routine metabolic & HbA1c review.',
      estimatedDurationMinutes: 25,
    },
    noShowRisk: {
      probability: 0.12,
      riskLevel: 'LOW',
      shapTopFactors: [
        { feature: 'has_lab_report', impact: '-0.18', label: 'Pre-visit HbA1c history available' },
      ],
    },
  });

  // 4b. Ingrid Solberg (patient2) -> PENDING booking with Polish GP Dr. Katarzyna Nowak
  await upsertSeedAppointment({
    patientUser: patient2,
    doctorDoc: doctorMap['gp@medconqi.com'],
    date: '2026-12-23T10:00',
    status: 'pending',
    patientComplaint: 'Persistent fatigue and mild headache for 5 days, mild dizziness when standing, denies chest pain.',
    triageMetadata: {
      isRedFlag: false,
      redFlagReasons: [],
      recommendedSpecialty: 'General Practice',
      routingReason: 'Primary care evaluation for subacute fatigue and orthostatic symptoms.',
      estimatedDurationMinutes: 25,
    },
    noShowRisk: {
      probability: 0.19,
      riskLevel: 'LOW',
      shapTopFactors: [
        { feature: 'lead_time_days', impact: '+0.04', label: '2-day booking lead time' },
      ],
    },
  });

  // 4c. Hannah Weber (patient3) -> PENDING booking with Russian Pediatrician Aleena Volkov
  await upsertSeedAppointment({
    patientUser: patient3,
    doctorDoc: doctorMap['peds@medconqi.com'],
    date: '2026-12-24T11:00',
    status: 'pending',
    caregiverProxy: {
      isProxy: true,
      caregiverName: 'Stefan Weber',
      relationship: 'Father',
    },
    patientComplaint: 'Runny nose, sore throat, and mild fever for 3 days, denies shortness of breath.',
    triageMetadata: {
      isRedFlag: false,
      redFlagReasons: [],
      recommendedSpecialty: 'Pediatrics',
      routingReason: 'Adolescent upper respiratory symptoms; pediatric evaluation recommended.',
      estimatedDurationMinutes: 20,
    },
    noShowRisk: {
      probability: 0.14,
      riskLevel: 'LOW',
      shapTopFactors: [
        { feature: 'has_caregiver_proxy', impact: '-0.22', label: 'Parent/caregiver proxy enabled' },
      ],
    },
  });

  await normalizeLegacySnapshots();

  console.log('Seed complete.');
  await mongoose.disconnect();
};

seedDatabase().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
