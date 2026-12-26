const fs = require('fs');
const path = require('path');

const docModel = require('../schemas/docModel');
const userModel = require('../schemas/userModel');
const appointmentModel = require('../schemas/appointmentModel');
const auditLogModel = require('../schemas/auditLogModel');
const {
  normalizeTargetLang,
  isMixedLanguageText,
  translateText,
} = require('../utils/translator');
const { formatDoctorDisplayName } = require('../utils/titleGuard');

const resolveAppointmentComplaint = async (appt, targetLang) => {
  const original = appt?.patientComplaint || '';
  if (!targetLang || !original) return original;
  if (
    targetLang === 'id' &&
    appt.complaintTranslatedId &&
    !isMixedLanguageText(appt.complaintTranslatedId)
  ) {
    return appt.complaintTranslatedId;
  }
  if (
    targetLang === 'en' &&
    appt.complaintTranslatedEn &&
    !isMixedLanguageText(appt.complaintTranslatedEn)
  ) {
    return appt.complaintTranslatedEn;
  }
  return translateText(original, targetLang);
};

// GET /api/doctor/getDoctorInfo
const getDoctorInfoController = async (req, res) => {
  try {
    const doctor = await docModel.findOne({ userId: req.userId });
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found',
      });
    }
    return res.status(200).json({
      success: true,
      data: doctor,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching doctor info: ${error.message}`,
    });
  }
};

// POST /api/doctor/updateProfile
const updateDoctorProfileController = async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates.userId;
    delete updates.status;
    delete updates.ratingStats;
    delete updates.profilePhoto;

    const rawPhone = updates.phone !== undefined ? updates.phone : updates.phoneNumber;
    delete updates.phoneNumber;
    if (rawPhone !== undefined) {
      const normalizedPhone = String(rawPhone || '').trim();
      if (normalizedPhone) {
        updates.phone = normalizedPhone;
      } else {
        delete updates.phone;
      }
    }

    if (typeof updates.clinicalKeywords === 'string') {
      updates.clinicalKeywords = updates.clinicalKeywords
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }

    if (updates.age !== undefined) updates.age = Number(updates.age);
    if (updates.distanceKm !== undefined) updates.distanceKm = Number(updates.distanceKm);

    const doctor = await docModel.findOneAndUpdate(
      { userId: req.userId },
      updates,
      { new: true }
    );

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found',
      });
    }

    // Sync phone and gender/age/distance back to users profile
    const userPatch = {};
    if (updates.phone) userPatch.phone = updates.phone;
    if (updates.gender) userPatch['demographicProfile.gender'] = updates.gender;
    if (updates.age !== undefined) userPatch['demographicProfile.age'] = updates.age;
    if (updates.distanceKm !== undefined) userPatch['demographicProfile.distanceKm'] = updates.distanceKm;
    if (Object.keys(userPatch).length > 0) {
      await userModel.findByIdAndUpdate(req.userId, { $set: userPatch });
    }

    return res.status(200).json({
      success: true,
      message: 'Doctor profile updated successfully',
      data: doctor,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error updating doctor profile: ${error.message}`,
    });
  }
};

// GET /api/doctor/doctor-appointments
const getDoctorAppointmentsController = async (req, res) => {
  try {
    const doctor = await docModel.findOne({ userId: req.userId });
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Verified doctor profile not found',
      });
    }

    const targetLang = normalizeTargetLang(req.query.lang);
    const appointments = await appointmentModel
      .find({ doctorId: doctor._id })
      .sort({ createdAt: -1 });

    const enrichedAppointments = await Promise.all(
      appointments.map(async (appt) => {
        const obj = appt.toObject();
        obj.translatedComplaint = targetLang
          ? await resolveAppointmentComplaint(obj, targetLang)
          : obj.patientComplaint;
        return obj;
      })
    );

    return res.status(200).json({
      success: true,
      message: 'Doctor appointments fetched successfully',
      data: enrichedAppointments,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching doctor appointments: ${error.message}`,
    });
  }
};

// POST /api/doctor/update-status
const updateAppointmentStatusController = async (req, res) => {
  try {
    const { appointmentId, status, doctorNote = '', rejectionReason = '' } = req.body;
    const allowed = ['pending', 'approved', 'rejected', 'completed', 'waitlist'];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment status value',
      });
    }

    // Two-step validation: Reject strictly requires a non-empty reason
    const cleanReason = String(rejectionReason || '').trim();
    const cleanNote = String(doctorNote || '').trim();
    if (status === 'rejected' && !cleanReason) {
      return res.status(400).json({
        success: false,
        errorCode: 'REJECTION_REASON_REQUIRED',
        message: 'A rejection reason is required when rejecting an appointment.',
      });
    }

    const doctor = await docModel.findOne({ userId: req.userId });
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found',
      });
    }

    const appointment = await appointmentModel.findOne({
      _id: appointmentId,
      doctorId: doctor._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found for this doctor',
      });
    }

    appointment.status = status;
    if (status === 'approved') {
      appointment.doctorNote = cleanNote;
      appointment.rejectionReason = '';
    } else if (status === 'rejected') {
      appointment.rejectionReason = cleanReason;
      appointment.doctorNote = '';
    }
    await appointment.save();

    const safeDoctorName = formatDoctorDisplayName(doctor.fullName);

    if (status === 'approved') {
      await auditLogModel.create({
        actorUserId: req.userId,
        targetAppointmentId: appointment._id,
        action: 'APPROVE_APPOINTMENT',
        details: cleanNote
          ? `${safeDoctorName} approved appointment (${appointment.date}) | Note: ${cleanNote}`
          : `${safeDoctorName} approved appointment for ${appointment.date}`,
      });
    } else if (status === 'rejected') {
      await auditLogModel.create({
        actorUserId: req.userId,
        targetAppointmentId: appointment._id,
        action: 'REJECT_APPOINTMENT',
        details: `${safeDoctorName} rejected appointment (${appointment.date}) | Reason: ${cleanReason}`,
      });
    }

    const patientUser = await userModel.findById(appointment.userId);
    if (patientUser) {
      const noteSuffix =
        status === 'approved' && cleanNote
          ? ` Note: ${cleanNote}`
          : status === 'rejected' && cleanReason
          ? ` Reason: ${cleanReason}`
          : '';
      patientUser.notification.push({
        type: 'appointment-status-updated',
        message: `Your appointment with ${safeDoctorName} on ${appointment.date} is now ${status.toUpperCase()}.${noteSuffix}`,
        data: {
          appointmentId: appointment._id,
          onClickPath: '/user/appointments',
        },
        createdAt: new Date(),
      });
      await patientUser.save();
    }

    return res.status(200).json({
      success: true,
      message: `Appointment status updated to ${status}`,
      data: appointment,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error updating appointment status: ${error.message}`,
    });
  }
};

// GET /api/doctor/appointment/:appointmentId/fhir
const viewFhirSummaryController = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const doctor = await docModel.findOne({ userId: req.userId });

    const appointment = await appointmentModel.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    if (
      req.userType !== 'admin' &&
      (!doctor || String(appointment.doctorId) !== String(doctor._id))
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this appointment FHIR record',
      });
    }

    await auditLogModel.create({
      actorUserId: req.userId,
      targetAppointmentId: appointment._id,
      action: 'VIEW_FHIR_SUMMARY',
      details: `Viewed HL7 FHIR R4 summary and SHAP risk breakdown`,
    });

    const targetLang = normalizeTargetLang(req.query.lang);
    const translatedComplaint = targetLang
      ? await resolveAppointmentComplaint(appointment, targetLang)
      : appointment.patientComplaint;

    return res.status(200).json({
      success: true,
      data: {
        appointmentId: appointment._id,
        fhirBundle: appointment.fhirBundle,
        triageMetadata: appointment.triageMetadata,
        noShowRisk: appointment.noShowRisk,
        patientComplaint: appointment.patientComplaint,
        translatedComplaint,
        caregiverProxy: appointment.caregiverProxy,
        pdpConsent: appointment.pdpConsent,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error viewing FHIR summary: ${error.message}`,
    });
  }
};

// GET /api/doctor/appointment/:appointmentId/document
const downloadDocumentController = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const doctor = await docModel.findOne({ userId: req.userId });
    const appointment = await appointmentModel.findById(appointmentId);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    const isOwnerPatient = String(appointment.userId) === String(req.userId);
    const isAssignedDoctor = doctor && String(appointment.doctorId) === String(doctor._id);
    const isAdmin = req.userType === 'admin';

    if (!isOwnerPatient && !isAssignedDoctor && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this clinical document',
      });
    }

    if (!appointment.document || !appointment.document.filename) {
      return res.status(404).json({
        success: false,
        message: 'No uploaded document attached to this appointment',
      });
    }

    const filePath = path.resolve(__dirname, '..', 'uploads', appointment.document.filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Uploaded document file no longer exists on server',
      });
    }

    if (isAssignedDoctor || isAdmin) {
      await auditLogModel.create({
        actorUserId: req.userId,
        targetAppointmentId: appointment._id,
        action: 'DOWNLOAD_RAW_DOCUMENT',
        details: `Downloaded raw patient file: ${appointment.document.originalName || appointment.document.filename}`,
      });
    }

    return res.download(filePath, appointment.document.originalName || appointment.document.filename);
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error downloading document: ${error.message}`,
    });
  }
};

module.exports = {
  getDoctorInfoController,
  updateDoctorProfileController,
  getDoctorAppointmentsController,
  updateAppointmentStatusController,
  viewFhirSummaryController,
  downloadDocumentController,
};
