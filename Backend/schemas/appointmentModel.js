const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'users',
      required: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'doctor',
      required: true,
    },
    userInfo: {
      type: Object,
      required: true,
    },
    doctorInfo: {
      type: Object,
      required: true,
    },
    date: {
      type: String,
      required: [true, 'Appointment date/time is required'],
    },
    document: {
      type: Object,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'completed', 'waitlist'],
      default: 'pending',
    },
    // Doctor two-step decision notes
    doctorNote: {
      type: String,
      default: '',
      trim: true,
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true,
    },
    // MedConQI Clinical Extensions
    patientComplaint: {
      type: String,
      default: '',
      trim: true,
    },
    complaintLanguage: {
      type: String,
      enum: ['en', 'id'],
      default: 'en',
    },
    complaintTranslatedEn: {
      type: String,
      default: '',
    },
    complaintTranslatedId: {
      type: String,
      default: '',
    },
    // Real-time review linkage
    isReviewed: {
      type: Boolean,
      default: false,
    },
    reviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'reviews',
      default: null,
    },
    caregiverProxy: {
      isProxy: { type: Boolean, default: false },
      caregiverName: { type: String, default: '' },
      relationship: { type: String, default: '' },
    },
    pdpConsent: {
      consented: { type: Boolean, required: true, default: false },
      consentedAt: { type: Date, default: null },
      purpose: {
        type: String,
        default: 'Clinical triage, scheduling intelligence, and HL7 FHIR R4 structuring under UU PDP No. 27/2022',
      },
    },
    triageMetadata: {
      isRedFlag: { type: Boolean, default: false },
      redFlagReasons: { type: [String], default: [] },
      recommendedSpecialty: { type: String, default: '' },
      routingReason: { type: String, default: '' },
      estimatedDurationMinutes: { type: Number, default: 15 },
    },
    fhirBundle: {
      type: Object,
      default: {
        resourceType: 'Bundle',
        type: 'collection',
        entries: [],
      },
    },
    noShowRisk: {
      probability: { type: Number, default: 0.15, min: 0, max: 1 },
      riskLevel: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH'],
        default: 'LOW',
      },
      shapTopFactors: {
        type: [
          {
            feature: String,
            impact: String,
            label: String,
          },
        ],
        default: [],
      },
    },
  },
  { timestamps: true }
);

const appointmentModel = mongoose.model('appointment', appointmentSchema);
module.exports = appointmentModel;
