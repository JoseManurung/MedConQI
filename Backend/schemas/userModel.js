const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    isdoctor: {
      type: Boolean,
      default: false,
    },
    notification: {
      type: Array,
      default: [],
    },
    seennotification: {
      type: Array,
      default: [],
    },
    // Email Verification & Password Reset Flows
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationToken: {
      type: String,
      default: null,
    },
    emailVerificationExpires: {
      type: Date,
      default: null,
    },
    resetPasswordToken: {
      type: String,
      default: null,
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
    },
    // Consolidated User Preferences (Language, Theme, Time Format, Reminders)
    preferences: {
      language: { type: String, enum: ['en', 'id'], default: 'en' },
      theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
      timeFormat: { type: String, enum: ['12h', '24h'], default: '12h' },
      reminder: {
        enabled: { type: Boolean, default: true },
        preset: {
          type: String,
          enum: ['off', '1h', '24h', '3d', '1w', 'custom'],
          default: '24h',
        },
        customValue: { type: Number, default: 12, min: 1, max: 365 },
        customUnit: {
          type: String,
          enum: ['hours', 'days', 'weeks'],
          default: 'hours',
        },
        channel: {
          type: String,
          enum: ['all', 'email', 'phone'],
          default: 'all',
        },
      },
    },
    // Profile Photo (optional; UI falls back to gender-aware silhouette avatar)
    profilePhoto: {
      type: Object,
      default: null,
    },
    // MedConQI Clinical Extensions (Additive Enhancement)
    demographicProfile: {
      age: { type: Number, default: 35, min: 0, max: 120 },
      gender: { type: String, enum: ['Male', 'Female', 'Other'], default: 'Other' },
      nationality: { type: String, default: '', trim: true },
      distanceKm: { type: Number, default: 5, min: 0 },
      chronicConditions: { type: [String], default: [] },
    },
    noShowHistoryCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

const userModel = mongoose.model('users', userSchema);
module.exports = userModel;
