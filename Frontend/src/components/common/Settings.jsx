import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SettingsIcon from '@mui/icons-material/Settings';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import LockResetIcon from '@mui/icons-material/LockReset';
import LogoutIcon from '@mui/icons-material/Logout';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';

import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useThemeMode } from '../../context/ThemeContext';
import { usePreferences } from '../../context/PreferencesContext';
import { formatDateTimePref, localizeAuthError } from '../../utils/formatters';
import { evaluatePasswordPolicy } from '../../utils/passwordPolicy';
import Avatar from './Avatar';
import PasswordInput from './PasswordInput';

const UsUkFlagIcon = () => (
  <svg width="18" height="13" viewBox="0 0 24 16" aria-hidden="true" style={{ borderRadius: 2 }}>
    <rect width="24" height="16" fill="#B22234" />
    <path d="M0 2h24M0 5h24M0 8h24M0 11h24M0 14h24" stroke="#fff" strokeWidth="1.2" />
    <rect width="10" height="8.5" fill="#3C3B6E" />
    <circle cx="2.5" cy="2.3" r="0.6" fill="#fff" />
    <circle cx="5" cy="2.3" r="0.6" fill="#fff" />
    <circle cx="7.5" cy="2.3" r="0.6" fill="#fff" />
    <circle cx="3.8" cy="4.3" r="0.6" fill="#fff" />
    <circle cx="6.3" cy="4.3" r="0.6" fill="#fff" />
    <circle cx="2.5" cy="6.3" r="0.6" fill="#fff" />
    <circle cx="5" cy="6.3" r="0.6" fill="#fff" />
    <circle cx="7.5" cy="6.3" r="0.6" fill="#fff" />
  </svg>
);

const IndonesiaFlagIcon = () => (
  <svg
    width="18"
    height="13"
    viewBox="0 0 24 16"
    aria-hidden="true"
    style={{ borderRadius: 2, border: '1px solid rgba(148,163,184,0.35)' }}
  >
    <rect width="24" height="8" fill="#CE1126" />
    <rect y="8" width="24" height="8" fill="#FFFFFF" />
  </svg>
);

const Settings = () => {
  const { user, setUser, logoutSession } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { theme, setTheme } = useThemeMode();
  const { timeFormat, setTimeFormat, reminder, setReminder } = usePreferences();
  const navigate = useNavigate();

  const [prefMsg, setPrefMsg] = useState({ type: '', text: '' });
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [outbox, setOutbox] = useState([]);
  const [dispatching, setDispatching] = useState(false);

  // Change Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });
  const [changingPwd, setChangingPwd] = useState(false);

  const fetchOutbox = async () => {
    if (!user) return;
    try {
      const res = await api.get('/api/user/reminders/outbox');
      if (res.data?.success) {
        setOutbox(res.data.data || []);
      }
    } catch {
      // ignore if unauthenticated
    }
  };

  useEffect(() => {
    fetchOutbox();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  const persistPreferences = async (nextLang = lang, nextTheme = theme, nextTime = timeFormat, nextRem = reminder) => {
    if (!user) return;
    setSavingPrefs(true);
    setPrefMsg({ type: '', text: '' });
    try {
      const res = await api.put('/api/user/preferences', {
        language: nextLang,
        theme: nextTheme,
        timeFormat: nextTime,
        reminder: {
          ...nextRem,
          enabled: nextRem.preset !== 'off',
        },
      });
      if (res.data?.success && res.data?.data) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
        setPrefMsg({ type: 'success', text: t.settings.prefsSaved });
        fetchOutbox();
      }
    } catch (err) {
      setPrefMsg({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to save preferences',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleDispatchNow = async () => {
    if (!user) return;
    setDispatching(true);
    try {
      const res = await api.post('/api/user/reminders/dispatch');
      if (res.data?.success && res.data?.data) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
        fetchOutbox();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDispatching(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });

    if (newPassword !== confirmPassword) {
      setPwdMsg({ type: 'danger', text: t.auth.passwordMismatch });
      return;
    }

    const policy = evaluatePasswordPolicy(newPassword);
    if (!policy.valid) {
      setPwdMsg({ type: 'danger', text: t.passwordPolicy.weakError });
      return;
    }

    setChangingPwd(true);
    try {
      const res = await api.post('/api/user/change-password', {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (res.data?.success) {
        setPwdMsg({ type: 'success', text: res.data.message });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      setPwdMsg({
        type: 'danger',
        text: localizeAuthError(err, lang, 'Password update failed'),
      });
    } finally {
      setChangingPwd(false);
    }
  };

  const roleText = user
    ? user.type === 'admin'
      ? t.auth.roleAdmin
      : user.isdoctor
      ? t.auth.roleDoctor
      : t.auth.rolePatient
    : '';

  return (
    <div className="container py-4">
      <div className="d-flex align-items-center gap-2 mb-1">
        <SettingsIcon className="text-info" />
        <h3 className="fw-bold mb-0">{t.settings.title}</h3>
      </div>
      <p className="small med-muted mb-4">{t.settings.subtitle}</p>

      {prefMsg.text && (
        <div className={`alert alert-${prefMsg.type} py-2 small mb-4`}>{prefMsg.text}</div>
      )}

      <div className="row g-4">
        {/* 1. Account Profile Summary (Signed In) */}
        {user ? (
          <div className="col-lg-6">
            <div className="med-card p-4 h-100">
              <h5 className="fw-bold mb-3">{t.settings.profileSummaryTitle}</h5>
              <div className="d-flex align-items-center gap-3 mb-3">
                <Avatar
                  photoUrl={user.profilePhoto?.url}
                  gender={user.demographicProfile?.gender}
                  name={user.fullName}
                  size={64}
                />
                <div>
                  <div className="fw-bold fs-5">{user.fullName}</div>
                  <div className="small med-muted">{user.email}</div>
                  <div className="small med-muted">{user.phone}</div>
                </div>
              </div>
              <div className="d-flex flex-wrap gap-2">
                <span className="badge text-bg-info text-dark">
                  {t.settings.roleLabel}: {roleText}
                </span>
                <span
                  className={`badge d-inline-flex align-items-center gap-1 ${
                    user.isEmailVerified !== false ? 'text-bg-success' : 'text-bg-warning'
                  }`}
                >
                  <VerifiedUserIcon fontSize="inherit" />
                  {user.isEmailVerified !== false
                    ? t.settings.verifiedStatus
                    : t.settings.pendingStatus}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="col-12">
            <div className="alert alert-info py-2 small mb-0">{t.settings.guestPrefsNote}</div>
          </div>
        )}

        {/* 2. Language & Theme Preferences */}
        <div className={user ? 'col-lg-6' : 'col-md-6'}>
          <div className="med-card p-4 h-100">
            <h5 className="fw-bold mb-3">{t.settings.displayPrefsTitle}</h5>

            <div className="mb-3">
              <label className="form-label small fw-semibold d-block">
                {t.settings.languageLabel}
              </label>
              <div className="btn-group" role="group">
                <button
                  type="button"
                  className={`btn btn-sm d-inline-flex align-items-center gap-2 ${
                    lang === 'en' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  onClick={() => {
                    setLang('en');
                    persistPreferences('en', theme, timeFormat, reminder);
                  }}
                >
                  <UsUkFlagIcon />
                  <span>{t.nav.langEnTooltip}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm d-inline-flex align-items-center gap-2 ${
                    lang === 'id' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  onClick={() => {
                    setLang('id');
                    persistPreferences('id', theme, timeFormat, reminder);
                  }}
                >
                  <IndonesiaFlagIcon />
                  <span>{t.nav.langIdTooltip}</span>
                </button>
              </div>
            </div>

            <div>
              <label className="form-label small fw-semibold d-block">
                {t.settings.themeLabel}
              </label>
              <div className="btn-group" role="group">
                <button
                  type="button"
                  className={`btn btn-sm d-inline-flex align-items-center gap-1 ${
                    theme === 'dark' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  onClick={() => {
                    setTheme('dark');
                    persistPreferences(lang, 'dark', timeFormat, reminder);
                  }}
                >
                  <DarkModeIcon fontSize="small" />
                  <span>{t.nav.darkMode}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm d-inline-flex align-items-center gap-1 ${
                    theme === 'light' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  onClick={() => {
                    setTheme('light');
                    persistPreferences(lang, 'light', timeFormat, reminder);
                  }}
                >
                  <LightModeIcon fontSize="small" className="text-warning" />
                  <span>{t.nav.lightMode}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Separate Section: Time-Format Preference */}
        <div className="col-md-6">
          <div className="med-card p-4 h-100">
            <div className="d-flex align-items-center gap-2 mb-2">
              <AccessTimeIcon className="text-info" />
              <h5 className="fw-bold mb-0">{t.settings.timeFormatSectionTitle}</h5>
            </div>
            <p className="small med-muted mb-3">{t.settings.timeFormatDesc}</p>

            <div className="btn-group" role="group" aria-label={t.settings.timeFormatSectionTitle}>
              <button
                type="button"
                className={`btn btn-sm ${
                  timeFormat === '12h' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                }`}
                onClick={() => {
                  setTimeFormat('12h');
                  persistPreferences(lang, theme, '12h', reminder);
                }}
              >
                {t.settings.time12h}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  timeFormat === '24h' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                }`}
                onClick={() => {
                  setTimeFormat('24h');
                  persistPreferences(lang, theme, '24h', reminder);
                }}
              >
                {t.settings.time24h}
              </button>
            </div>
          </div>
        </div>

        {/* 4. Separate Section: Appointment Reminder (Signed In) */}
        {user && (
          <div className="col-lg-6">
            <div className="med-card p-4 h-100">
              <div className="d-flex align-items-center gap-2 mb-2">
                <NotificationsActiveIcon className="text-warning" />
                <h5 className="fw-bold mb-0">{t.settings.reminderSectionTitle}</h5>
              </div>
              <p className="small med-muted mb-3">{t.settings.reminderDesc}</p>

              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">
                    {t.settings.reminderPresetLabel}
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={reminder.preset}
                    onChange={(e) => {
                      const preset = e.target.value;
                      setReminder((prev) => ({
                        ...prev,
                        preset,
                        enabled: preset !== 'off',
                      }));
                    }}
                  >
                    <option value="off">{t.settings.presetOff}</option>
                    <option value="1h">{t.settings.preset1h}</option>
                    <option value="24h">{t.settings.preset24h}</option>
                    <option value="3d">{t.settings.preset3d}</option>
                    <option value="1w">{t.settings.preset1w}</option>
                    <option value="custom">{t.settings.presetCustom}</option>
                  </select>
                </div>

                {/* Delivery Channel Preferences: Strictly 3 Options Total */}
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">
                    {t.settings.channelLabel}
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={reminder.channel || 'all'}
                    onChange={(e) =>
                      setReminder((prev) => ({ ...prev, channel: e.target.value }))
                    }
                    disabled={reminder.preset === 'off'}
                  >
                    <option value="all">
                      {t.settings.channelAll} ({t.settings.channelAllDesc})
                    </option>
                    <option value="email">{t.settings.channelEmail}</option>
                    <option value="phone">{t.settings.channelPhone}</option>
                  </select>
                </div>

                {reminder.preset === 'custom' && (
                  <>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">
                        {t.settings.customValueLabel}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        className="form-control form-control-sm"
                        value={reminder.customValue}
                        onChange={(e) =>
                          setReminder((prev) => ({
                            ...prev,
                            customValue: Math.max(1, Number(e.target.value || 1)),
                          }))
                        }
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">
                        {t.settings.customUnitLabel}
                      </label>
                      <select
                        className="form-select form-select-sm"
                        value={reminder.customUnit}
                        onChange={(e) =>
                          setReminder((prev) => ({ ...prev, customUnit: e.target.value }))
                        }
                      >
                        <option value="hours">{t.settings.unitHours}</option>
                        <option value="days">{t.settings.unitDays}</option>
                        <option value="weeks">{t.settings.unitWeeks}</option>
                      </select>
                    </div>
                  </>
                )}

                <div className="col-12 d-flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="btn btn-sm btn-info text-dark fw-semibold"
                    disabled={savingPrefs}
                    onClick={() => persistPreferences(lang, theme, timeFormat, reminder)}
                  >
                    {savingPrefs ? t.common.loading : t.settings.savePreferencesBtn}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-warning"
                    disabled={dispatching || reminder.preset === 'off'}
                    onClick={handleDispatchNow}
                  >
                    {dispatching ? t.common.loading : t.settings.dispatchNowBtn}
                  </button>
                </div>
              </div>

              {outbox.length > 0 && (
                <div className="mt-3 pt-3 border-top border-secondary border-opacity-25">
                  <div className="small fw-semibold mb-2">{t.settings.outboxTitle}</div>
                  <div className="d-grid gap-1" style={{ maxHeight: 140, overflowY: 'auto' }}>
                    {outbox.slice(0, 5).map((item) => (
                      <div key={item._id} className="med-surface p-2 small">
                        <div className="d-flex justify-content-between gap-2">
                          <span className="fw-semibold">
                            {(item.dispatchedVia || []).join(' + ')}
                          </span>
                          <span className="med-muted">
                            {formatDateTimePref(item.sentAt, timeFormat, lang)}
                          </span>
                        </div>
                        <div className="med-muted text-truncate">{item.message}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. Change Password (Signed In) */}
        {user && (
          <div className="col-lg-6">
            <div className="med-card p-4 h-100">
              <div className="d-flex align-items-center gap-2 mb-3">
                <LockResetIcon className="text-info" />
                <h5 className="fw-bold mb-0">{t.settings.securityTitle}</h5>
              </div>

              {pwdMsg.text && (
                <div className={`alert alert-${pwdMsg.type} py-2 small`}>{pwdMsg.text}</div>
              )}

              <form onSubmit={handleChangePassword} className="d-grid gap-3">
                <PasswordInput
                  label={t.settings.currentPassword}
                  name="currentPassword"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <PasswordInput
                  label={t.auth.newPassword}
                  name="newPassword"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  showChecklist
                />
                <PasswordInput
                  label={t.auth.confirmPassword}
                  name="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <button
                  type="submit"
                  className="btn btn-info text-dark fw-semibold"
                  disabled={changingPwd}
                >
                  {changingPwd ? t.common.loading : t.settings.changePasswordBtn}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* 6. Session Controls (Signed In) */}
        {user && (
          <div className="col-lg-6">
            <div className="med-card p-4 h-100 d-flex flex-column justify-content-between">
              <div>
                <h5 className="fw-bold mb-2">{t.settings.sessionTitle}</h5>
                <p className="small med-muted">{t.settings.sessionDesc}</p>
              </div>
              <div>
                <button
                  type="button"
                  className="btn btn-outline-danger d-inline-flex align-items-center gap-2"
                  onClick={() => {
                    logoutSession();
                    navigate('/login');
                  }}
                >
                  <LogoutIcon fontSize="small" />
                  <span>{t.nav.logout}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Settings;
