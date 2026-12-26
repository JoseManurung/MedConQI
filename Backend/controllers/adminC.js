const fs = require('fs');
const path = require('path');
const userModel = require('../schemas/userModel');
const docModel = require('../schemas/docModel');
const appointmentModel = require('../schemas/appointmentModel');
const auditLogModel = require('../schemas/auditLogModel');
const { normalizeLegacyText } = require('../utils/titleGuard');

const normalizeSnapshotPair = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  return {
    ...obj,
    ...(obj.fullName ? { fullName: normalizeLegacyText(obj.fullName) } : {}),
    ...(obj.email ? { email: normalizeLegacyText(obj.email) } : {}),
  };
};

// GET /api/admin/getAllUsers
const getAllUsersController = async (req, res) => {
  try {
    const users = await userModel.find({}).select('-password').sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      message: 'Users list fetched successfully',
      data: users,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching users: ${error.message}`,
    });
  }
};

// GET /api/admin/getAllDoctors
const getAllDoctorsController = async (req, res) => {
  try {
    const doctors = await docModel.find({}).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      message: 'Doctors list fetched successfully',
      data: doctors,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching doctors: ${error.message}`,
    });
  }
};

// POST /api/admin/changeAccountStatus
const changeDoctorStatusController = async (req, res) => {
  try {
    const { doctorId, status } = req.body;
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status value',
      });
    }

    const doctor = await docModel.findByIdAndUpdate(
      doctorId,
      { status },
      { new: true }
    );

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor record not found',
      });
    }

    const user = await userModel.findById(doctor.userId);
    if (user) {
      user.isdoctor = status === 'approved';
      user.notification.push({
        type: 'doctor-account-request-updated',
        message: `Your Doctor account application has been ${status.toUpperCase()}.`,
        data: {
          onClickPath: status === 'approved' ? '/doctor/home' : '/user/home',
        },
        createdAt: new Date(),
      });
      await user.save();
    }

    return res.status(200).json({
      success: true,
      message: `Doctor status updated to ${status}`,
      data: doctor,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error updating doctor account status: ${error.message}`,
    });
  }
};

// GET /api/admin/getAllAppointments
const getAllAppointmentsController = async (req, res) => {
  try {
    const appointments = await appointmentModel.find({}).sort({ createdAt: -1 });
    const normalized = appointments.map((appt) => {
      const obj = appt.toObject();
      obj.userInfo = normalizeSnapshotPair(obj.userInfo);
      obj.doctorInfo = normalizeSnapshotPair(obj.doctorInfo);
      return obj;
    });
    return res.status(200).json({
      success: true,
      message: 'All appointments fetched successfully',
      data: normalized,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching appointments: ${error.message}`,
    });
  }
};

// GET /api/admin/audit-logs
const getAuditLogsController = async (req, res) => {
  try {
    const logs = await auditLogModel
      .find({})
      .populate('actorUserId', 'fullName email type isdoctor')
      .populate('targetAppointmentId', 'date status userInfo doctorInfo')
      .sort({ timestamp: -1 })
      .limit(200);

    const normalized = logs.map((log) => {
      const obj = log.toObject();
      if (obj.actorUserId) {
        obj.actorUserId = normalizeSnapshotPair(obj.actorUserId);
      }
      if (obj.targetAppointmentId) {
        obj.targetAppointmentId = {
          ...obj.targetAppointmentId,
          userInfo: normalizeSnapshotPair(obj.targetAppointmentId.userInfo),
          doctorInfo: normalizeSnapshotPair(obj.targetAppointmentId.doctorInfo),
        };
      }
      if (typeof obj.details === 'string') {
        obj.details = normalizeLegacyText(obj.details);
      }
      return obj;
    });

    return res.status(200).json({
      success: true,
      message: 'UU PDP 2022 audit logs fetched successfully',
      data: normalized,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error fetching audit logs: ${error.message}`,
    });
  }
};

// GET /api/admin/appointment/:appointmentId/fhir
const viewAdminFhirController = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const appointment = await appointmentModel.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    await auditLogModel.create({
      actorUserId: req.userId,
      targetAppointmentId: appointment._id,
      action: 'VIEW_FHIR_SUMMARY',
      details: 'Admin inspected clinical FHIR R4 & triage metadata',
    });

    return res.status(200).json({
      success: true,
      data: {
        appointmentId: appointment._id,
        fhirBundle: appointment.fhirBundle,
        triageMetadata: appointment.triageMetadata,
        noShowRisk: appointment.noShowRisk,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error inspecting FHIR record: ${error.message}`,
    });
  }
};

// GET /api/admin/doctor/:doctorId/credential
const downloadDoctorCredentialController = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const doctor = await docModel.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor record not found',
      });
    }

    if (!doctor.credentialDocument || !doctor.credentialDocument.filename) {
      return res.status(404).json({
        success: false,
        message: 'No credential PDF uploaded for this doctor',
      });
    }

    const filePath = path.resolve(__dirname, '..', 'uploads', doctor.credentialDocument.filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Credential PDF file not found on server',
      });
    }

    return res.download(
      filePath,
      doctor.credentialDocument.originalName || doctor.credentialDocument.filename
    );
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error downloading doctor credential: ${error.message}`,
    });
  }
};

module.exports = {
  getAllUsersController,
  getAllDoctorsController,
  changeDoctorStatusController,
  getAllAppointmentsController,
  getAuditLogsController,
  viewAdminFhirController,
  downloadDoctorCredentialController,
};
