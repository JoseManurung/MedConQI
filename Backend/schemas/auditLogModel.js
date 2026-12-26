const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'users',
      required: true,
    },
    targetAppointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'appointment',
      required: true,
    },
    action: {
      type: String,
      enum: [
        'VIEW_FHIR_SUMMARY',
        'DOWNLOAD_RAW_DOCUMENT',
        'APPROVE_APPOINTMENT',
        'REJECT_APPOINTMENT',
      ],
      required: true,
    },
    details: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

const auditLogModel = mongoose.model('auditlogs', auditLogSchema);
module.exports = auditLogModel;
