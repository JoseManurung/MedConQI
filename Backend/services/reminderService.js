const appointmentModel = require('../schemas/appointmentModel');
const userModel = require('../schemas/userModel');
const reminderOutboxModel = require('../schemas/reminderOutboxModel');
const { formatDoctorDisplayName } = require('../utils/titleGuard');

const computeLeadHours = (reminder = {}) => {
  if (!reminder || reminder.enabled === false || reminder.preset === 'off') {
    return null;
  }
  switch (reminder.preset) {
    case '1h':
      return 1;
    case '24h':
      return 24;
    case '3d':
      return 72;
    case '1w':
      return 168;
    case 'custom': {
      const val = Math.max(1, Number(reminder.customValue || 1));
      if (reminder.customUnit === 'weeks') return val * 168;
      if (reminder.customUnit === 'days') return val * 24;
      return val;
    }
    default:
      return 24;
  }
};

const formatLeadLabel = (reminder = {}) => {
  if (!reminder || reminder.enabled === false || reminder.preset === 'off') return 'off';
  if (reminder.preset !== 'custom') return reminder.preset;
  return `${Math.max(1, Number(reminder.customValue || 1))}-${reminder.customUnit || 'hours'}`;
};

const resolveChannels = (channelMode = 'all') => {
  if (channelMode === 'email') return ['email'];
  if (channelMode === 'phone') return ['phone'];
  return ['in_app', 'email', 'phone'];
};

const dispatchRemindersForUser = async (userId) => {
  const user = await userModel.findById(userId);
  if (!user) return [];

  const reminderCfg = user.preferences?.reminder || {
    enabled: true,
    preset: '24h',
    customValue: 12,
    customUnit: 'hours',
    channel: 'all',
  };

  const leadHours = computeLeadHours(reminderCfg);
  if (!leadHours) return [];

  const leadLabel = formatLeadLabel(reminderCfg);
  const channelMode = reminderCfg.channel || 'all';
  const channels = resolveChannels(channelMode);

  const now = Date.now();
  const windowEnd = now + leadHours * 60 * 60 * 1000;

  const upcomingAppointments = await appointmentModel.find({
    userId: user._id,
    status: { $in: ['pending', 'approved', 'waitlist'] },
  });

  const dispatched = [];
  let userModified = false;

  for (const appt of upcomingAppointments) {
    const apptTime = new Date(appt.date).getTime();
    if (Number.isNaN(apptTime)) continue;
    if (apptTime < now || apptTime > windowEnd) continue;

    const existing = await reminderOutboxModel.findOne({
      userId: user._id,
      appointmentId: appt._id,
      leadTimeLabel: leadLabel,
    });
    if (existing) continue;

    const docName = formatDoctorDisplayName(appt.doctorInfo?.fullName) || 'Specialist';
    const message = `Appointment reminder: You have a consultation with ${docName} scheduled for ${appt.date}.`;

    if (channels.includes('in_app')) {
      user.notification.push({
        type: 'appointment-reminder',
        message,
        data: {
          appointmentId: appt._id,
          onClickPath: '/user/appointments',
        },
        createdAt: new Date(),
      });
      userModified = true;
    }

    const hasLiveSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    const hasLiveSms = Boolean(process.env.SMS_PROVIDER_KEY);
    const deliveryMode =
      (channels.includes('email') && hasLiveSmtp) || (channels.includes('phone') && hasLiveSms)
        ? 'live_provider'
        : 'local_fallback_outbox';

    const record = await reminderOutboxModel.create({
      userId: user._id,
      appointmentId: appt._id,
      channelMode,
      dispatchedVia: channels,
      recipientEmail: channels.includes('email') ? user.email : '',
      recipientPhone: channels.includes('phone') ? user.phone : '',
      leadTimeLabel: leadLabel,
      message,
      deliveryMode,
    });

    console.log(
      `[ReminderOutbox:${deliveryMode}] user=${user.email} via=[${channels.join(',')}] lead=${leadLabel} msg="${message}"`
    );
    dispatched.push(record);
  }

  if (userModified) {
    await user.save();
  }

  return dispatched;
};

const runGlobalReminderSweep = async () => {
  try {
    const users = await userModel.find({
      'preferences.reminder.enabled': { $ne: false },
      'preferences.reminder.preset': { $ne: 'off' },
    }).select('_id');

    for (const u of users) {
      await dispatchRemindersForUser(u._id);
    }
  } catch (err) {
    console.warn('Reminder sweep warning:', err.message);
  }
};

let schedulerHandle = null;

const startReminderScheduler = (intervalMs = 5 * 60 * 1000) => {
  if (schedulerHandle) return schedulerHandle;
  // Run initial sweep safely without crashing if DB isn't ready
  setTimeout(() => {
    runGlobalReminderSweep();
  }, 5000);
  schedulerHandle = setInterval(runGlobalReminderSweep, intervalMs);
  if (typeof schedulerHandle.unref === 'function') {
    schedulerHandle.unref();
  }
  return schedulerHandle;
};

module.exports = {
  computeLeadHours,
  formatLeadLabel,
  resolveChannels,
  dispatchRemindersForUser,
  runGlobalReminderSweep,
  startReminderScheduler,
};
