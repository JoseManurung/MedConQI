const express = require('express');
const {
  getDoctorInfoController,
  updateDoctorProfileController,
  getDoctorAppointmentsController,
  updateAppointmentStatusController,
  viewFhirSummaryController,
  downloadDocumentController,
} = require('../controllers/doctorC');
const { authMiddleware, requireDoctorOrAdmin } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/getDoctorInfo', authMiddleware, requireDoctorOrAdmin, getDoctorInfoController);
router.post('/updateProfile', authMiddleware, requireDoctorOrAdmin, updateDoctorProfileController);
router.get('/doctor-appointments', authMiddleware, requireDoctorOrAdmin, getDoctorAppointmentsController);
router.post('/update-status', authMiddleware, requireDoctorOrAdmin, updateAppointmentStatusController);
router.get('/appointment/:appointmentId/fhir', authMiddleware, requireDoctorOrAdmin, viewFhirSummaryController);
router.get('/appointment/:appointmentId/document', authMiddleware, downloadDocumentController);

module.exports = router;
