const mongoose = require('mongoose');

const docSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'users',
      required: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Clinic/Hospital address is required'],
      trim: true,
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
    },
    experience: {
      type: String,
      required: [true, 'Years of experience is required'],
    },
    fees: {
      type: Number,
      required: [true, 'Consultation fee is required'],
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    timings: {
      type: Object,
      required: [true, 'Working timings are required'],
    },
    practiceDays: {
      type: String,
      default: 'Mon-Fri',
      trim: true,
    },
    // MedConQI Clinical Competency & Profile Extensions
    clinicalKeywords: {
      type: [String],
      default: [],
    },
    defaultSlotMinutes: {
      type: Number,
      default: 15,
      min: 10,
      max: 120,
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other'],
      default: 'Other',
    },
    nationality: {
      type: String,
      default: 'Indonesia',
      trim: true,
    },
    age: {
      type: Number,
      default: 38,
      min: 22,
      max: 95,
    },
    distanceKm: {
      type: Number,
      default: 5,
      min: 0,
    },
    profilePhoto: {
      type: Object,
      default: null,
    },
    // Medical degree / STR / SIP / Credential proof PDF
    credentialDocument: {
      type: Object,
      default: null,
    },
    // Real-time Shopee-style Rating Summary (NO tipping / NO in-app payments)
    ratingStats: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0, min: 0 },
      starCounts: {
        1: { type: Number, default: 0 },
        2: { type: Number, default: 0 },
        3: { type: Number, default: 0 },
        4: { type: Number, default: 0 },
        5: { type: Number, default: 0 },
      },
      complimentCounts: {
        attentive: { type: Number, default: 0 },
        clear_explanation: { type: Number, default: 0 },
        on_time: { type: Number, default: 0 },
        empathetic: { type: Number, default: 0 },
        thorough: { type: Number, default: 0 },
      },
      improvementCounts: {
        communication: { type: Number, default: 0 },
        wait_time: { type: Number, default: 0 },
        thoroughness: { type: Number, default: 0 },
        empathy: { type: Number, default: 0 },
        clinic_comfort: { type: Number, default: 0 },
      },
    },
  },
  { timestamps: true }
);

const docModel = mongoose.model('doctor', docSchema);
module.exports = docModel;
