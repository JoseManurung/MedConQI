const mongoose = require('mongoose');

const reminderOutboxSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'users',
      required: true,
      index: true,
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'appointment',
      required: true,
    },
    channelMode: {
      type: String,
      enum: ['all', 'email', 'phone'],
      default: 'all',
    },
    dispatchedVia: {
      type: [String],
      default: [],
    },
    recipientEmail: {
      type: String,
      default: '',
    },
    recipientPhone: {
      type: String,
      default: '',
    },
    leadTimeLabel: {
      type: String,
      default: '',
    },
    message: {
      type: String,
      required: true,
    },
    deliveryMode: {
      type: String,
      enum: ['live_provider', 'local_fallback_outbox'],
      default: 'local_fallback_outbox',
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

reminderOutboxSchema.index({ userId: 1, appointmentId: 1, leadTimeLabel: 1 }, { unique: true });

const reminderOutboxModel = mongoose.model('reminderoutbox', reminderOutboxSchema);
module.exports = reminderOutboxModel;
