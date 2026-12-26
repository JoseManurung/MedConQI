const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const {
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
} = require('../controllers/userC');
const { authMiddleware } = require('../middlewares/authMiddleware');

const router = express.Router();

const uploadDir = path.resolve(__dirname, '..', 'uploads');
const avatarDir = path.resolve(uploadDir, 'avatars');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}

const allowedDocExtensions = new Set([
  '.pdf', '.txt', '.doc', '.docx', '.png', '.jpg', '.jpeg',
]);

const docStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage: docStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!allowedDocExtensions.has(ext)) {
      const err = new Error(
        'Unsupported file type. Allowed formats: PDF, TXT, DOC, DOCX, PNG, JPG, JPEG (max 10MB).'
      );
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

const allowedAvatarExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp']);

const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, avatarDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `avatar-${Date.now()}-${safeName}`);
  },
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!allowedAvatarExtensions.has(ext)) {
      const err = new Error('Profile photo must be PNG, JPG, JPEG, or WEBP (max 5MB).');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

// Public Auth Routes
router.post('/register', upload.single('credentialDocument'), registerController);
router.post('/login', loginController);
router.get('/verify-email/:token', verifyEmailController);
router.post('/verify-email', verifyEmailController);
router.post('/resend-verification', resendVerificationController);
router.post('/forgot-password', forgotPasswordController);
router.post('/reset-password', resetPasswordController);

// Protected User Routes
router.post('/getUserData', authMiddleware, authController);
router.put('/profile', authMiddleware, updateProfileController);
router.put('/preferences', authMiddleware, updatePreferencesController);
router.post('/change-password', authMiddleware, changePasswordController);
router.post('/reminders/dispatch', authMiddleware, dispatchUserRemindersController);
router.get('/reminders/outbox', authMiddleware, getReminderOutboxController);
router.post('/profile-photo', authMiddleware, avatarUpload.single('photo'), uploadAvatarController);
router.delete('/profile-photo', authMiddleware, removeAvatarController);
router.post('/apply-doctor', authMiddleware, upload.single('credentialDocument'), applyDoctorController);
router.get('/getAllDoctors', authMiddleware, getAllDoctorsController);
router.get('/doctor/:doctorId/reviews', authMiddleware, getDoctorReviewsController);
router.post('/appointment/:appointmentId/review', authMiddleware, submitReviewController);
router.post('/triage-precheck', authMiddleware, upload.single('document'), precheckTriageController);
router.post('/book-appointment', authMiddleware, upload.single('document'), bookAppointmentController);
router.get('/user-appointments', authMiddleware, userAppointmentsController);
router.post('/get-all-notification', authMiddleware, markNotificationsReadController);
router.post('/delete-all-notification', authMiddleware, deleteNotificationsController);
router.post('/translate', authMiddleware, translateTextController);

module.exports = router;
