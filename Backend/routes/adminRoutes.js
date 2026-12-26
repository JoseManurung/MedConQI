const express = require('express');
const {
  getAllUsersController,
  getAllDoctorsController,
  changeDoctorStatusController,
  getAllAppointmentsController,
  getAuditLogsController,
  viewAdminFhirController,
  downloadDoctorCredentialController,
} = require('../controllers/adminC');
const { authMiddleware, requireAdmin } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/getAllUsers', authMiddleware, requireAdmin, getAllUsersController);
router.get('/getAllDoctors', authMiddleware, requireAdmin, getAllDoctorsController);
router.get('/doctor/:doctorId/credential', authMiddleware, requireAdmin, downloadDoctorCredentialController);
router.post('/changeAccountStatus', authMiddleware, requireAdmin, changeDoctorStatusController);
router.get('/getAllAppointments', authMiddleware, requireAdmin, getAllAppointmentsController);
router.get('/audit-logs', authMiddleware, requireAdmin, getAuditLogsController);
router.get('/appointment/:appointmentId/fhir', authMiddleware, requireAdmin, viewAdminFhirController);

module.exports = router;
