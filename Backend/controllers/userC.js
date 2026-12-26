const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const axios = require('axios');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userModel = require('../schemas/userModel');
const docModel = require('../schemas/docModel');
const appointmentModel = require('../schemas/appointmentModel');
const reviewModel = require('../schemas/reviewModel');
const reminderOutboxModel = require('../schemas/reminderOutboxModel');
const { evaluatePasswordPolicy } = require('../utils/passwordPolicy');
const { dispatchRemindersForUser } = require('../services/reminderService');
const {
  COMPLIMENT_KEYS,
  IMPROVEMENT_KEYS,
  maskReviewerName,
  recalculateDoctorRatingStats,
  detectAndTranslateComplaint,
} = require('../utils/clinicalHelpers');
const { normalizeTargetLang, translateText } = require('../utils/translator');
const { inferCountryFromPhone } = require('../utils/titleGuard');

const ML_SERVICE_URL = () => process.env.ML_SERVICE_URL || 'http://127.0.0.1:8001';

// Deterministic local fallback when ML-Service is offline or times out
const buildFallbackIntelligence = ({
  patientComplaint = '',
  requestedSpecialty = 'General Practice',
  defaultSlotMinutes = 15,
  leadTimeDays = 3,
  noShowHistoryCount = 0,
}) => {
  const lower = String(patientComplaint || '').toLowerCase();
  const redFlagKeywords = [
    'crushing chest pain',
    'severe chest pain',
    'cannot breathe',
    'severe shortness of breath',
    'loss of consciousness',
    'unconscious',
    'facial droop',
    'slurred speech',
    'severe bleeding',
    'nyeri dada hebat',
    'sesak napas berat',
    'pingsan',
    'pendarahan hebat',
  ];
  const matchedFlags = redFlagKeywords.filter((kw) => lower.includes(kw));
  const isRedFlag = matchedFlags.length > 0;

  let prob = 0.14 + Math.min(leadTimeDays * 0.012, 0.24) + Math.min(noShowHistoryCount * 0.15, 0.45);
  prob = Number(Math.min(Math.max(prob, 0.05), 0.95).toFixed(2));
  const riskLevel = prob >= 0.55 ? 'HIGH' : prob >= 0.28 ? 'MEDIUM' : 'LOW';

  return {
    mlServiceUsed: false,
    triageMetadata: {
      isRedFlag,
      redFlagReasons: isRedFlag
        ? [`Fallback Red-Flag keyword match: ${matchedFlags.join(', ')}`]
        : [],
      recommendedSpecialty: isRedFlag ? 'Emergency Medicine' : requestedSpecialty,
      routingReason: isRedFlag
        ? 'Emergency symptom pattern detected via local safety guardrail.'
        : 'ML-Service unavailable; assigned standard clinical routing.',
      estimatedDurationMinutes: isRedFlag ? 30 : defaultSlotMinutes || 15,
    },
    fhirBundle: {
      resourceType: 'Bundle',
      type: 'collection',
      entries: [],
    },
    noShowRisk: {
      probability: prob,
      riskLevel,
      shapTopFactors: [
        {
          feature: 'lead_time_days',
          impact: `+${(Math.min(leadTimeDays * 0.012, 0.24)).toFixed(2)}`,
          label: `${leadTimeDays}-day booking lead time (fallback heuristic)`,
        },
      ],
    },
  };
};

const safeJsonParse = (value, fallback) => {
  if (!value) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const computeLeadTimeDays = (dateString) => {
  if (!dateString) return 3;
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return 3;
  const diffMs = parsed.getTime() - Date.now();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
};

const isMorningDateTime = (dateString) => {
  if (!dateString) return true;
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return true;
  return parsed.getHours() < 12;
};

// POST /api/user/register
const registerController = async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      confirmPassword,
      phone,
      type,
      role,
      address,
      specialization,
      experience,
      fees,
      timings,
      practiceDays,
      clinicalKeywords,
      defaultSlotMinutes,
      age,
      gender,
      nationality,
      distanceKm,
      distanceToClinic,
    } = req.body;

    const demographicProfile = safeJsonParse(req.body.demographicProfile, {});

    if (!fullName || !email || !password || !phone) {
      if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        success: false,
        message: 'fullName, email, password, and phone are required',
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        success: false,
        errorCode: 'PASSWORD_MISMATCH',
        message: 'Password and Confirm Password do not match',
      });
    }

    const policy = evaluatePasswordPolicy(password);
    if (!policy.valid) {
      if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        success: false,
        errorCode: 'WEAK_PASSWORD',
        message:
          'Password must be at least 8 characters and include uppercase, lowercase, a digit, and a special symbol.',
      });
    }

    const existingUser = await userModel.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
      return res.status(409).json({
        success: false,
        errorCode: 'EMAIL_EXISTS',
        message: 'An account with this email already exists',
      });
    }

    const isDoctorSignup = role === 'doctor';
    const rawGender = demographicProfile?.gender || gender || 'Other';
    const resolvedGender = ['Male', 'Female', 'Other'].includes(rawGender) ? rawGender : 'Other';
    const resolvedNationality = String(
      demographicProfile?.nationality || nationality || inferCountryFromPhone(phone) || ''
    ).trim();
    const rawAge = demographicProfile?.age ?? age ?? (isDoctorSignup ? 38 : 35);
    const resolvedAge = Number(rawAge);
    const rawDistance =
      demographicProfile?.distanceKm ?? distanceToClinic ?? distanceKm ?? 5;
    const resolvedDistance = Number(rawDistance);

    if (isDoctorSignup) {
      if (!address || !specialization || !experience || fees === undefined || fees === '') {
        if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
        return res.status(400).json({
          success: false,
          message: 'Address, specialization, experience, and fees are required for doctor applications',
        });
      }
      if (
        !resolvedNationality ||
        !Number.isFinite(resolvedAge) ||
        resolvedAge < 22 ||
        resolvedAge > 95 ||
        !Number.isFinite(resolvedDistance) ||
        resolvedDistance < 0
      ) {
        if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
        return res.status(400).json({
          success: false,
          message:
            'Valid age (22-95), gender, nationality, and distance to clinic are required for doctor registration',
        });
      }
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Medical degree / STR / SIP credential PDF is required for doctor registration',
        });
      }
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const verificationToken = crypto.randomBytes(24).toString('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const safeAge = Number.isFinite(resolvedAge) ? Math.min(120, Math.max(0, resolvedAge)) : 35;
    const safeDistance = Number.isFinite(resolvedDistance) ? Math.max(0, resolvedDistance) : 5;
    const safeNationality = resolvedNationality || inferCountryFromPhone(phone) || '';

    const newUser = new userModel({
      fullName,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      phone,
      type: type === 'admin' ? 'admin' : 'user',
      isEmailVerified: false,
      emailVerificationToken: verificationToken,
      emailVerificationExpires: verificationExpires,
      demographicProfile: {
        age: safeAge,
        gender: resolvedGender,
        nationality: safeNationality,
        distanceKm: safeDistance,
        chronicConditions: Array.isArray(demographicProfile?.chronicConditions)
          ? demographicProfile.chronicConditions
          : [],
      },
    });

    await newUser.save();

    if (isDoctorSignup) {
      const parsedTimings = safeJsonParse(timings, { start: '08:00', end: '16:00' });
      const keywordsArray = Array.isArray(clinicalKeywords)
        ? clinicalKeywords
        : String(clinicalKeywords || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

      const newDoctor = new docModel({
        userId: newUser._id,
        fullName,
        email: email.toLowerCase().trim(),
        phone,
        address,
        specialization,
        experience,
        fees: Number(fees),
        timings: parsedTimings,
        practiceDays: String(practiceDays || 'Mon-Fri').trim() || 'Mon-Fri',
        clinicalKeywords: keywordsArray,
        defaultSlotMinutes: Number(defaultSlotMinutes || 15),
        gender: resolvedGender,
        nationality: safeNationality,
        age: resolvedAge,
        distanceKm: safeDistance,
        status: 'pending',
        credentialDocument: req.file
          ? {
              filename: req.file.filename,
              originalName: req.file.originalname,
              mimetype: req.file.mimetype,
              path: path.resolve(req.file.path),
              size: req.file.size,
            }
          : null,
      });

      await newDoctor.save();

      const admins = await userModel.find({ type: 'admin' });
      await Promise.all(
        admins.map((admin) => {
          admin.notification.push({
            type: 'apply-doctor-request',
            message: `${newDoctor.fullName} (${newDoctor.specialization}) applied for verification.`,
            data: {
              doctorId: newDoctor._id,
              name: newDoctor.fullName,
              onClickPath: '/admin/doctors',
            },
            createdAt: new Date(),
          });
          return admin.save();
        })
      );
    }

    const frontendOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
    const verificationPreviewUrl = `${frontendOrigin}/verify-email?token=${verificationToken}`;
    const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    if (!hasSmtp) {
      console.log(`[EmailVerification:DevPreview] ${newUser.email} -> ${verificationPreviewUrl}`);
    }

    return res.status(201).json({
      success: true,
      pendingVerification: true,
      message: isDoctorSignup
        ? 'Doctor account registered & submitted for Admin verification. Please verify your email before signing in.'
        : 'Registration successful! Please verify your email before signing in.',
      ...(!hasSmtp
        ? {
            verificationToken,
            verificationPreviewUrl,
          }
        : {}),
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({
      success: false,
      message: `Registration error: ${error.message}`,
    });
  }
};

// POST /api/user/login
const loginController = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const user = await userModel.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({
        success: false,
        errorCode: 'USER_NOT_FOUND',
        message: 'User account not found',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    if (user.isEmailVerified === false) {
      return res.status(403).json({
        success: false,
        errorCode: 'EMAIL_NOT_VERIFIED',
        message: 'Email verification is pending. Please verify your email before signing in.',
      });
    }

    // Trigger reminder check safely on login
    dispatchRemindersForUser(user._id).catch(() => {});

    const refreshedUser = await userModel.findById(user._id).select('-password');

    const token = jwt.sign(
      { id: user._id, type: user.type, isdoctor: user.isdoctor },
      process.env.JWT_KEY || 'medconqi_secret_key',
      { expiresIn: '2d' }
    );

    const userSafe = refreshedUser ? refreshedUser.toObject() : user.toObject();
    delete userSafe.password;

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: userSafe,
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: `Login error: ${error.message}`,
    });
  }
};

// GET /api/user/verify-email/:token or POST /api/user/verify-email
const verifyEmailController = async (req, res) => {
  try {
    const token = String(req.params?.token || req.body?.token || '').trim();
    if (!token) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_TOKEN',
        message: 'Verification token is required',
      });
    }

    const user = await userModel.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_TOKEN',
        message: 'Verification link is invalid or has expired',
      });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully! You can now sign in.',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Email verification failed: ${error.message}`,
    });
  }
};

// POST /api/user/resend-verification
const resendVerificationController = async (req, res) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }
    const user = await userModel.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        errorCode: 'USER_NOT_FOUND',
        message: 'User account not found',
      });
    }
    if (user.isEmailVerified) {
      return res.status(200).json({
        success: true,
        alreadyVerified: true,
        message: 'This email is already verified.',
      });
    }

    const verificationToken = crypto.randomBytes(24).toString('hex');
    user.emailVerificationToken = verificationToken;
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    const frontendOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
    const verificationPreviewUrl = `${frontendOrigin}/verify-email?token=${verificationToken}`;
    const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    if (!hasSmtp) {
      console.log(`[EmailVerification:Resend] ${user.email} -> ${verificationPreviewUrl}`);
    }

    return res.status(200).json({
      success: true,
      message: 'Verification link generated.',
      ...(!hasSmtp ? { verificationToken, verificationPreviewUrl } : {}),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Failed to resend verification: ${error.message}`,
    });
  }
};

// POST /api/user/forgot-password
const forgotPasswordController = async (req, res) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await userModel.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        errorCode: 'USER_NOT_FOUND',
        message: 'User account not found',
      });
    }

    const resetToken = crypto.randomBytes(24).toString('hex');
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    const frontendOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetPreviewUrl = `${frontendOrigin}/reset-password?token=${resetToken}`;
    const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    if (!hasSmtp) {
      console.log(`[PasswordReset:DevPreview] ${user.email} -> ${resetPreviewUrl}`);
    }

    return res.status(200).json({
      success: true,
      message: 'Password reset link generated (valid for 1 hour).',
      ...(!hasSmtp ? { resetToken, resetPreviewUrl } : {}),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Forgot password error: ${error.message}`,
    });
  }
};

// POST /api/user/reset-password
const resetPasswordController = async (req, res) => {
  try {
    const { token, newPassword, confirmPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Reset token and new password are required',
      });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        errorCode: 'PASSWORD_MISMATCH',
        message: 'Password and Confirm Password do not match',
      });
    }

    const policy = evaluatePasswordPolicy(newPassword);
    if (!policy.valid) {
      return res.status(400).json({
        success: false,
        errorCode: 'WEAK_PASSWORD',
        message:
          'Password must be at least 8 characters and include uppercase, lowercase, a digit, and a special symbol.',
      });
    }

    const user = await userModel.findOne({
      resetPasswordToken: String(token).trim(),
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_TOKEN',
        message: 'Password reset token is invalid or has expired',
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.isEmailVerified = true; // Confirm email ownership upon password reset
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successful! You can now sign in with your new password.',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Password reset error: ${error.message}`,
    });
  }
};

// POST /api/user/change-password
const changePasswordController = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required',
      });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        errorCode: 'PASSWORD_MISMATCH',
        message: 'Password and Confirm Password do not match',
      });
    }

    const policy = evaluatePasswordPolicy(newPassword);
    if (!policy.valid) {
      return res.status(400).json({
        success: false,
        errorCode: 'WEAK_PASSWORD',
        message:
          'Password must be at least 8 characters and include uppercase, lowercase, a digit, and a special symbol.',
      });
    }

    const user = await userModel.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_CURRENT_PASSWORD',
        message: 'Current password is incorrect',
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully!',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error changing password: ${error.message}`,
    });
  }
};

// PUT /api/user/preferences
const updatePreferencesController = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const incoming = req.body || {};
    const currentPrefs = user.preferences || {};

    const nextLanguage = ['en', 'id'].includes(incoming.language)
      ? incoming.language
      : currentPrefs.language || 'en';
    const nextTheme = ['dark', 'light'].includes(incoming.theme)
      ? incoming.theme
      : currentPrefs.theme || 'dark';
    const nextTimeFormat = ['12h', '24h'].includes(incoming.timeFormat)
      ? incoming.timeFormat
      : currentPrefs.timeFormat || '12h';

    const rIn = incoming.reminder || {};
    const rCur = currentPrefs.reminder || {};
    const nextPreset = ['off', '1h', '24h', '3d', '1w', 'custom'].includes(rIn.preset)
      ? rIn.preset
      : rCur.preset || '24h';
    const nextEnabled =
      nextPreset === 'off'
        ? false
        : rIn.enabled !== undefined
        ? Boolean(rIn.enabled)
        : rCur.enabled !== false;

    user.preferences = {
      language: nextLanguage,
      theme: nextTheme,
      timeFormat: nextTimeFormat,
      reminder: {
        enabled: nextEnabled,
        preset: nextPreset,
        customValue: Math.max(1, Math.min(365, Number(rIn.customValue ?? rCur.customValue ?? 12))),
        customUnit: ['hours', 'days', 'weeks'].includes(rIn.customUnit)
          ? rIn.customUnit
          : rCur.customUnit || 'hours',
        channel: ['all', 'email', 'phone'].includes(rIn.channel)
          ? rIn.channel
          : rCur.channel || 'all',
      },
    };

    await user.save();

    // Immediately evaluate reminders after preference update
    await dispatchRemindersForUser(user._id);

    const refreshed = await userModel.findById(user._id).select('-password');
    return res.status(200).json({
      success: true,
      message: 'Preferences saved',
      data: refreshed,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error updating preferences: ${error.message}`,
    });
  }
};

// POST /api/user/reminders/dispatch
const dispatchUserRemindersController = async (req, res) => {
  try {
    const dispatched = await dispatchRemindersForUser(req.userId);
    const refreshed = await userModel.findById(req.userId).select('-password');
    return res.status(200).json({
      success: true,
      dispatchedCount: dispatched.length,
      dispatched,
      data: refreshed,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error dispatching reminders: ${error.message}`,
    });
  }
};

// GET /api/user/reminders/outbox
const getReminderOutboxController = async (req, res) => {
  try {
    const entries = await reminderOutboxModel
      .find({ userId: req.userId })
      .sort({ sentAt: -1 })
      .limit(30);
    return res.status(200).json({
      success: true,
      data: entries,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching reminder outbox: ${error.message}`,
    });
  }
};

// POST /api/user/getUserData
const authController = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }
    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('Auth fetch error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve user session',
    });
  }
};

// PUT /api/user/profile
const updateProfileController = async (req, res) => {
  try {
    const { fullName, phone, demographicProfile } = req.body;
    const updates = {};
    if (fullName) updates.fullName = fullName;
    if (phone) updates.phone = phone;
    if (demographicProfile && typeof demographicProfile === 'object') {
      const existingUser = await userModel.findById(req.userId).select('phone demographicProfile');
      const incomingNat =
        demographicProfile.nationality !== undefined
          ? String(demographicProfile.nationality || '').trim()
          : '';
      const preservedNat =
        existingUser?.demographicProfile?.nationality
          ? String(existingUser.demographicProfile.nationality).trim()
          : '';
      const phoneForLookup = phone || existingUser?.phone || '';
      const resolvedNat = incomingNat || preservedNat || inferCountryFromPhone(phoneForLookup) || '';

      updates.demographicProfile = {
        age: Number(demographicProfile.age ?? existingUser?.demographicProfile?.age ?? 35),
        gender: demographicProfile.gender || existingUser?.demographicProfile?.gender || 'Other',
        nationality: resolvedNat,
        distanceKm: Number(demographicProfile.distanceKm ?? existingUser?.demographicProfile?.distanceKm ?? 5),
        chronicConditions: Array.isArray(demographicProfile.chronicConditions)
          ? demographicProfile.chronicConditions
          : existingUser?.demographicProfile?.chronicConditions || [],
      };
    }

    const updated = await userModel
      .findByIdAndUpdate(req.userId, updates, { new: true })
      .select('-password');

    // Sync basic fields to doctor record if user is a doctor
    if (updated && updated.isdoctor) {
      const docUpdates = {};
      if (fullName) docUpdates.fullName = fullName;
      if (phone) docUpdates.phone = phone;
      if (demographicProfile?.gender) docUpdates.gender = demographicProfile.gender;
      if (demographicProfile?.nationality) docUpdates.nationality = String(demographicProfile.nationality).trim();
      if (demographicProfile?.age !== undefined) docUpdates.age = Number(demographicProfile.age);
      if (demographicProfile?.distanceKm !== undefined) docUpdates.distanceKm = Number(demographicProfile.distanceKm);
      if (Object.keys(docUpdates).length > 0) {
        await docModel.findOneAndUpdate({ userId: req.userId }, docUpdates);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: updated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Profile update failed: ${error.message}`,
    });
  }
};

// POST /api/user/profile-photo
const uploadAvatarController = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please attach an image file (PNG, JPG, JPEG, or WEBP).',
      });
    }

    const user = await userModel.findById(req.userId);
    if (!user) {
      fs.unlink(req.file.path, () => {});
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Delete old avatar file cleanly if present
    if (user.profilePhoto?.filename) {
      const oldPath = path.resolve(__dirname, '..', 'uploads', 'avatars', user.profilePhoto.filename);
      if (fs.existsSync(oldPath)) fs.unlink(oldPath, () => {});
    }

    const photoMeta = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      url: `/uploads/avatars/${req.file.filename}`,
    };

    user.profilePhoto = photoMeta;
    await user.save();

    if (user.isdoctor) {
      await docModel.findOneAndUpdate({ userId: req.userId }, { profilePhoto: photoMeta });
    }

    const userSafe = user.toObject();
    delete userSafe.password;

    return res.status(200).json({
      success: true,
      message: 'Profile photo updated successfully',
      data: userSafe,
      profilePhoto: photoMeta,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Profile photo upload failed: ${error.message}`,
    });
  }
};

// DELETE /api/user/profile-photo
const removeAvatarController = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.profilePhoto?.filename) {
      const oldPath = path.resolve(__dirname, '..', 'uploads', 'avatars', user.profilePhoto.filename);
      if (fs.existsSync(oldPath)) fs.unlink(oldPath, () => {});
    }

    user.profilePhoto = null;
    await user.save();

    if (user.isdoctor) {
      await docModel.findOneAndUpdate({ userId: req.userId }, { profilePhoto: null });
    }

    const userSafe = user.toObject();
    delete userSafe.password;

    return res.status(200).json({
      success: true,
      message: 'Profile photo removed',
      data: userSafe,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Failed to remove profile photo: ${error.message}`,
    });
  }
};

// GET /api/user/doctor/:doctorId/reviews
const getDoctorReviewsController = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const starFilter = Number(req.query.star);

    const doctor = await docModel.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found',
      });
    }

    const query = { doctorId };
    if (starFilter >= 1 && starFilter <= 5) {
      query.rating = starFilter;
    }

    const targetLang = normalizeTargetLang(req.query.lang);
    const doctorGender = req.query.doctorGender || doctor.gender || 'Other';
    const reviews = await reviewModel.find(query).sort({ createdAt: -1 }).limit(100);

    const enrichedReviews = await Promise.all(
      reviews.map(async (rev) => {
        const obj = rev.toObject();
        obj.translatedComment =
          targetLang && obj.comment
            ? await translateText(obj.comment, targetLang, { doctorGender })
            : obj.comment;
        return obj;
      })
    );

    return res.status(200).json({
      success: true,
      data: {
        doctor: {
          _id: doctor._id,
          fullName: doctor.fullName,
          specialization: doctor.specialization,
          gender: doctor.gender,
          nationality: doctor.nationality,
          profilePhoto: doctor.profilePhoto,
          ratingStats: doctor.ratingStats,
        },
        reviews: enrichedReviews,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching doctor reviews: ${error.message}`,
    });
  }
};

// POST /api/user/appointment/:appointmentId/review
const submitReviewController = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const {
      rating,
      compliments = [],
      improvements = [],
      comment = '',
      isAnonymous = false,
    } = req.body;

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be an integer between 1 and 5',
      });
    }

    const appointment = await appointmentModel.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    if (String(appointment.userId) !== String(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'You can only review your own completed consultations',
      });
    }

    if (appointment.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Only completed appointments can be reviewed',
      });
    }

    if (appointment.isReviewed) {
      return res.status(409).json({
        success: false,
        message: 'This consultation has already been reviewed',
      });
    }

    const patientUser = await userModel.findById(req.userId).select('-password');
    const doctor = await docModel.findById(appointment.doctorId);
    if (!patientUser || !doctor) {
      return res.status(404).json({
        success: false,
        message: 'Patient or doctor record not found',
      });
    }

    const cleanCompliments =
      numericRating === 5 && Array.isArray(compliments)
        ? compliments.filter((c) => COMPLIMENT_KEYS.includes(c))
        : [];
    const cleanImprovements =
      numericRating <= 4 && Array.isArray(improvements)
        ? improvements.filter((i) => IMPROVEMENT_KEYS.includes(i))
        : [];

    const anonymousFlag = Boolean(isAnonymous);
    const displayName = anonymousFlag
      ? maskReviewerName(patientUser.fullName)
      : patientUser.fullName;

    const review = await reviewModel.create({
      doctorId: doctor._id,
      appointmentId: appointment._id,
      patientId: patientUser._id,
      patientGender: patientUser.demographicProfile?.gender || 'Other',
      reviewerDisplayName: displayName,
      reviewerPhotoUrl: anonymousFlag ? null : patientUser.profilePhoto?.url || null,
      isAnonymous: anonymousFlag,
      rating: numericRating,
      compliments: cleanCompliments,
      improvements: cleanImprovements,
      comment: String(comment || '').trim().slice(0, 1000),
    });

    appointment.isReviewed = true;
    appointment.reviewId = review._id;
    await appointment.save();

    const updatedStats = await recalculateDoctorRatingStats(doctor._id);

    // Notify doctor
    const doctorUser = await userModel.findById(doctor.userId);
    if (doctorUser) {
      doctorUser.notification.push({
        type: 'new-doctor-review',
        message: `New ${numericRating}-star review from ${displayName}. Average rating is now ${updatedStats.average} (${updatedStats.count}).`,
        data: {
          doctorId: doctor._id,
          reviewId: review._id,
          onClickPath: '/doctor/home',
        },
        createdAt: new Date(),
      });
      await doctorUser.save();
    }

    return res.status(201).json({
      success: true,
      message: 'Thank you for rating your consultation!',
      data: { review, ratingStats: updatedStats },
    });
  } catch (error) {
    console.error('Submit review error:', error);
    return res.status(500).json({
      success: false,
      message: `Error submitting review: ${error.message}`,
    });
  }
};

// POST /api/user/apply-doctor
const applyDoctorController = async (req, res) => {
  try {
    const {
      fullName,
      email,
      phone,
      address,
      specialization,
      experience,
      fees,
      practiceDays,
      clinicalKeywords,
      defaultSlotMinutes,
    } = req.body;
    const timings = safeJsonParse(req.body.timings, { start: '08:00', end: '16:00' });

    const existingDoc = await docModel.findOne({ userId: req.userId });
    if (existingDoc) {
      if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
      return res.status(409).json({
        success: false,
        message: `You already have a doctor application (${existingDoc.status})`,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Medical degree / STR / SIP credential PDF is required',
      });
    }

    const keywordsArray = Array.isArray(clinicalKeywords)
      ? clinicalKeywords
      : String(clinicalKeywords || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const newDoctor = new docModel({
      userId: req.userId,
      fullName,
      email,
      phone,
      address,
      specialization,
      experience,
      fees: Number(fees),
      timings,
      practiceDays: String(practiceDays || 'Mon-Fri').trim() || 'Mon-Fri',
      clinicalKeywords: keywordsArray,
      defaultSlotMinutes: Number(defaultSlotMinutes || 15),
      status: 'pending',
      credentialDocument: req.file
        ? {
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimetype: req.file.mimetype,
            path: path.resolve(req.file.path),
            size: req.file.size,
          }
        : null,
    });

    await newDoctor.save();

    // Notify all admin users
    const admins = await userModel.find({ type: 'admin' });
    await Promise.all(
      admins.map((admin) => {
        admin.notification.push({
          type: 'apply-doctor-request',
          message: `${newDoctor.fullName} (${newDoctor.specialization}) applied for verification.`,
          data: {
            doctorId: newDoctor._id,
            name: newDoctor.fullName,
            onClickPath: '/admin/doctors',
          },
          createdAt: new Date(),
        });
        return admin.save();
      })
    );

    return res.status(201).json({
      success: true,
      message: 'Doctor application submitted for Admin approval',
      data: newDoctor,
    });
  } catch (error) {
    console.error('Apply doctor error:', error);
    return res.status(500).json({
      success: false,
      message: `Error submitting doctor application: ${error.message}`,
    });
  }
};

// GET /api/user/getAllDoctors
const getAllDoctorsController = async (req, res) => {
  try {
    const doctors = await docModel.find({ status: 'approved' }).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      message: 'Approved doctors fetched successfully',
      data: doctors,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching doctors: ${error.message}`,
    });
  }
};

// POST /api/user/triage-precheck
const precheckTriageController = async (req, res) => {
  try {
    const { patientComplaint = '', labText = '', requestedSpecialty = '' } = req.body;
    let fileBase64 = null;
    let documentName = null;

    if (req.file && req.file.path && fs.existsSync(req.file.path)) {
      fileBase64 = fs.readFileSync(req.file.path).toString('base64');
      documentName = req.file.originalname;
      // Clean temporary precheck file
      fs.unlink(req.file.path, () => {});
    }

    try {
      const response = await axios.post(
        `${ML_SERVICE_URL()}/triage`,
        {
          patient_complaint: patientComplaint,
          lab_text: labText,
          file_base64: fileBase64,
          document_name: documentName,
          requested_specialty: requestedSpecialty || null,
        },
        { timeout: 3500 }
      );
      return res.status(200).json({
        success: true,
        mlServiceUsed: true,
        triageMetadata: response.data.triageMetadata,
        clinicalSummary: response.data.clinicalSummary,
      });
    } catch (mlErr) {
      const fallback = buildFallbackIntelligence({
        patientComplaint,
        requestedSpecialty: requestedSpecialty || 'General Practice',
      });
      return res.status(200).json({
        success: true,
        mlServiceUsed: false,
        triageMetadata: fallback.triageMetadata,
        clinicalSummary: { conditions: [], observations: [] },
      });
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Triage precheck error: ${error.message}`,
    });
  }
};

// POST /api/user/book-appointment
const bookAppointmentController = async (req, res) => {
  try {
    const {
      doctorId,
      date,
      patientComplaint = '',
      labText = '',
      status = 'pending',
    } = req.body;

    const caregiverProxy = safeJsonParse(req.body.caregiverProxy, {
      isProxy: false,
      caregiverName: '',
      relationship: '',
    });
    const pdpConsent = safeJsonParse(req.body.pdpConsent, {
      consented: false,
      purpose: '',
    });

    const isConsented = pdpConsent.consented === true || pdpConsent.consented === 'true';
    if (!isConsented) {
      if (req.file && req.file.path) {
        fs.unlink(req.file.path, () => {});
      }
      return res.status(400).json({
        success: false,
        message: 'UU PDP 2022 data privacy consent is required before booking an appointment.',
      });
    }

    if (!doctorId || !date) {
      return res.status(400).json({
        success: false,
        message: 'doctorId and date are required',
      });
    }

    const [patientUser, doctor] = await Promise.all([
      userModel.findById(req.userId).select('-password'),
      docModel.findById(doctorId),
    ]);

    if (!patientUser || !doctor) {
      return res.status(404).json({
        success: false,
        message: 'Patient or Doctor record not found',
      });
    }

    const userInfoPayload = safeJsonParse(req.body.userInfo, null) || {
      _id: patientUser._id,
      fullName: patientUser.fullName,
      email: patientUser.email,
      phone: patientUser.phone,
      demographicProfile: patientUser.demographicProfile,
    };

    const doctorInfoPayload = safeJsonParse(req.body.doctorInfo, null) || {
      _id: doctor._id,
      userId: doctor.userId,
      fullName: doctor.fullName,
      specialization: doctor.specialization,
      fees: doctor.fees,
      address: doctor.address,
      timings: doctor.timings,
    };

    let documentMeta = null;
    let fileBase64 = null;
    if (req.file) {
      documentMeta = {
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimetype: req.file.mimetype,
        path: path.resolve(req.file.path),
        size: req.file.size,
      };
      try {
        fileBase64 = fs.readFileSync(req.file.path).toString('base64');
      } catch {
        fileBase64 = null;
      }
    }

    const leadTimeDays = computeLeadTimeDays(date);
    const demo = patientUser.demographicProfile || {};

    let mlResult = null;
    let mlServiceUsed = false;

    // Call Python ML-Service with mandatory graceful fallback
    try {
      const mlResponse = await axios.post(
        `${ML_SERVICE_URL()}/analyze-intake`,
        {
          patient_complaint: patientComplaint,
          lab_text: labText,
          file_path: documentMeta ? documentMeta.path : null,
          file_base64: fileBase64,
          document_name: documentMeta ? documentMeta.originalName : null,
          requested_specialty: doctor.specialization,
          age: Number(demo.age ?? 35),
          lead_time_days: leadTimeDays,
          distance_km: Number(demo.distanceKm ?? 5),
          no_show_history_count: Number(patientUser.noShowHistoryCount ?? 0),
          chronic_conditions: Array.isArray(demo.chronicConditions) ? demo.chronicConditions : [],
          has_caregiver_proxy: Boolean(caregiverProxy?.isProxy),
          is_morning_slot: isMorningDateTime(date),
        },
        { timeout: 5000 }
      );
      mlResult = mlResponse.data;
      mlServiceUsed = true;
    } catch (mlError) {
      console.warn('ML-Service unavailable, using graceful fallback:', mlError.message);
      mlResult = buildFallbackIntelligence({
        patientComplaint,
        requestedSpecialty: doctor.specialization,
        defaultSlotMinutes: doctor.defaultSlotMinutes,
        leadTimeDays,
        noShowHistoryCount: Number(patientUser.noShowHistoryCount ?? 0),
      });
    }

    const translationMeta = detectAndTranslateComplaint(patientComplaint);

    const appointment = new appointmentModel({
      userId: patientUser._id,
      doctorId: doctor._id,
      userInfo: userInfoPayload,
      doctorInfo: doctorInfoPayload,
      date,
      document: documentMeta,
      status: ['pending', 'waitlist'].includes(status) ? status : 'pending',
      patientComplaint,
      complaintLanguage: translationMeta.complaintLanguage,
      complaintTranslatedEn: translationMeta.complaintTranslatedEn,
      complaintTranslatedId: translationMeta.complaintTranslatedId,
      caregiverProxy: {
        isProxy: Boolean(caregiverProxy?.isProxy),
        caregiverName: caregiverProxy?.caregiverName || '',
        relationship: caregiverProxy?.relationship || '',
      },
      pdpConsent: {
        consented: true,
        consentedAt: new Date(),
        purpose:
          pdpConsent.purpose ||
          'Clinical triage, scheduling intelligence, and HL7 FHIR R4 structuring under UU PDP No. 27/2022',
      },
      triageMetadata: mlResult.triageMetadata,
      fhirBundle: mlResult.fhirBundle,
      noShowRisk: mlResult.noShowRisk,
    });

    await appointment.save();

    // Notify doctor user
    const doctorUser = await userModel.findById(doctor.userId);
    if (doctorUser) {
      const riskBadge = mlResult.noShowRisk?.riskLevel || 'LOW';
      doctorUser.notification.push({
        type: 'new-appointment-request',
        message: `New booking from ${patientUser.fullName} (No-Show Risk: ${riskBadge}, Est. ${mlResult.triageMetadata?.estimatedDurationMinutes || 15} mins)`,
        data: {
          appointmentId: appointment._id,
          onClickPath: '/doctor/appointments',
        },
        createdAt: new Date(),
      });
      await doctorUser.save();
    }

    return res.status(201).json({
      success: true,
      message: mlServiceUsed
        ? 'Appointment booked with Clinical NLP & Queue Intelligence'
        : 'Appointment booked successfully (standard fallback mode)',
      mlServiceUsed,
      data: appointment,
    });
  } catch (error) {
    console.error('Book appointment error:', error);
    return res.status(500).json({
      success: false,
      message: `Error booking appointment: ${error.message}`,
    });
  }
};

// GET /api/user/user-appointments
const userAppointmentsController = async (req, res) => {
  try {
    const appointments = await appointmentModel
      .find({ userId: req.userId })
      .sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      message: 'User appointments fetched successfully',
      data: appointments,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching user appointments: ${error.message}`,
    });
  }
};

// POST /api/user/get-all-notification
const markNotificationsReadController = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    user.seennotification.push(...user.notification);
    user.notification = [];
    const updatedUser = await user.save();
    const userSafe = updatedUser.toObject();
    delete userSafe.password;

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
      data: userSafe,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error updating notifications: ${error.message}`,
    });
  }
};

// POST /api/user/delete-all-notification
const deleteNotificationsController = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    user.notification = [];
    user.seennotification = [];
    const updatedUser = await user.save();
    const userSafe = updatedUser.toObject();
    delete userSafe.password;

    return res.status(200).json({
      success: true,
      message: 'Notifications cleared',
      data: userSafe,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error clearing notifications: ${error.message}`,
    });
  }
};

// POST /api/user/translate
const translateTextController = async (req, res) => {
  try {
    const targetLang = normalizeTargetLang(req.body?.targetLang) || 'en';
    const singleText = req.body?.text;
    const doctorGender = req.body?.doctorGender;
    const textList = Array.isArray(req.body?.texts) ? req.body.texts : null;

    if (textList) {
      const translations = await Promise.all(
        textList
          .slice(0, 100)
          .map((item) => translateText(String(item || ''), targetLang, { doctorGender }))
      );
      return res.status(200).json({
        success: true,
        targetLang,
        translations,
      });
    }

    const translatedText = await translateText(String(singleText || ''), targetLang, {
      doctorGender,
    });
    return res.status(200).json({
      success: true,
      targetLang,
      translatedText,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error translating text: ${error.message}`,
    });
  }
};

module.exports = {
  registerController,
  loginController,
  verifyEmailController,
  resendVerificationController,
  forgotPasswordController,
  resetPasswordController,
  changePasswordController,
  updatePreferencesController,
  dispatchUserRemindersController,
  getReminderOutboxController,
  authController,
  updateProfileController,
  uploadAvatarController,
  removeAvatarController,
  applyDoctorController,
  getAllDoctorsController,
  getDoctorReviewsController,
  submitReviewController,
  precheckTriageController,
  bookAppointmentController,
  userAppointmentsController,
  markNotificationsReadController,
  deleteNotificationsController,
  translateTextController,
};
