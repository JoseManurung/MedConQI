import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';

import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { usePreferences } from '../../context/PreferencesContext';
import { formatDateTimePref } from '../../utils/formatters';
import { inferCountryFromPhone } from '../../utils/titleGuard';
import Avatar from '../common/Avatar';
import PhoneInput, { joinPhoneNumber, splitPhoneNumber } from '../common/PhoneInput';

const getLeadHoursFromPref = (reminder = {}) => {
  if (!reminder || reminder.enabled === false || reminder.preset === 'off') return 0;
  if (reminder.preset === '1h') return 1;
  if (reminder.preset === '24h') return 24;
  if (reminder.preset === '3d') return 72;
  if (reminder.preset === '1w') return 168;
  const val = Math.max(1, Number(reminder.customValue || 1));
  if (reminder.customUnit === 'weeks') return val * 168;
  if (reminder.customUnit === 'days') return val * 24;
  return val;
};

const UserHome = () => {
  const { user, setUser } = useAuth();
  const { lang, t } = useLanguage();
  const { timeFormat, reminder } = usePreferences();
  const fileInputRef = useRef(null);

  const initialPhone = splitPhoneNumber(user?.phone || '');
  const [countryCode, setCountryCode] = useState(initialPhone.countryCode);
  const [localPhone, setLocalPhone] = useState(initialPhone.localNumber);

  const [appointments, setAppointments] = useState([]);
  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    age: user?.demographicProfile?.age ?? 35,
    gender: user?.demographicProfile?.gender || 'Other',
    nationality:
      user?.demographicProfile?.nationality || inferCountryFromPhone(user?.phone) || '',
    distanceKm: user?.demographicProfile?.distanceKm ?? 5,
    chronicConditions: (user?.demographicProfile?.chronicConditions || []).join(', '),
  });
  const [statusMsg, setStatusMsg] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        const res = await api.get('/api/user/user-appointments');
        if (res.data?.success) {
          setAppointments(res.data.data || []);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchAppointments();
  }, []);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setStatusMsg('');
    try {
      const formData = new FormData();
      formData.append('photo', file);
      const res = await api.post('/api/user/profile-photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success && res.data?.data) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
        setStatusMsg(t.profile.photoUpdated);
      }
    } catch (err) {
      setStatusMsg(err.response?.data?.message || 'Photo upload failed');
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePhotoRemove = async () => {
    setPhotoBusy(true);
    setStatusMsg('');
    try {
      const res = await api.delete('/api/user/profile-photo');
      if (res.data?.success && res.data?.data) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
        setStatusMsg(t.profile.photoRemoved);
      }
    } catch (err) {
      setStatusMsg(err.response?.data?.message || 'Failed to remove photo');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      const fullPhone = joinPhoneNumber(countryCode, localPhone);
      const res = await api.put('/api/user/profile', {
        fullName: profile.fullName,
        phone: fullPhone,
        demographicProfile: {
          age: Number(profile.age),
          gender: profile.gender,
          nationality:
            profile.nationality.trim() || inferCountryFromPhone(fullPhone) || '',
          distanceKm: Number(profile.distanceKm),
          chronicConditions: profile.chronicConditions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      });
      if (res.data?.success) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
        setStatusMsg(t.user.profileUpdated);
      }
    } catch (err) {
      setStatusMsg(err.response?.data?.message || 'Update failed');
    }
  };

  const approvedCount = appointments.filter((a) => a.status === 'approved').length;
  const redFlagCount = appointments.filter((a) => a.triageMetadata?.isRedFlag).length;

  const leadHours = getLeadHoursFromPref(reminder);
  const nowMs = Date.now();
  const upcomingReminders = leadHours
    ? appointments.filter((a) => {
        if (!['pending', 'approved', 'waitlist'].includes(a.status)) return false;
        const ts = new Date(a.date).getTime();
        return !Number.isNaN(ts) && ts >= nowMs && ts <= nowMs + leadHours * 60 * 60 * 1000;
      })
    : [];

  return (
    <div className="container py-4">
      {upcomingReminders.length > 0 && (
        <div className="alert alert-warning d-flex align-items-center justify-content-between gap-2 py-2 small mb-4">
          <div className="d-flex align-items-center gap-2">
            <NotificationsActiveIcon fontSize="small" />
            <span>
              <strong>{t.settings.upcomingReminderBanner}:</strong>{' '}
              {upcomingReminders[0].doctorInfo?.fullName} &mdash;{' '}
              {formatDateTimePref(upcomingReminders[0].date, timeFormat, lang)}
            </span>
          </div>
          <Link to="/user/appointments" className="btn btn-sm btn-outline-dark">
            {t.nav.myAppointments}
          </Link>
        </div>
      )}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div className="d-flex align-items-center gap-3">
          <Avatar
            photoUrl={user?.profilePhoto?.url}
            gender={profile.gender}
            name={user?.fullName}
            size={64}
          />
          <div>
            <h3 className="fw-bold mb-1">{t.user.welcome}</h3>
            <div className="small med-muted">{user?.email}</div>
          </div>
        </div>
        <div className="d-flex gap-2">
          <Link to="/user/doctors" className="btn btn-info text-dark fw-semibold">
            {t.home.ctaBook}
          </Link>
          <Link to="/user/appointments" className="btn btn-outline-info">
            {t.nav.myAppointments}
          </Link>
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="med-card p-3 d-flex align-items-center gap-3">
            <CalendarMonthIcon fontSize="large" className="text-info" />
            <div>
              <div className="small med-muted">{t.user.upcomingCount}</div>
              <div className="fs-4 fw-bold">{appointments.length}</div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="med-card p-3 d-flex align-items-center gap-3">
            <MedicalServicesIcon fontSize="large" className="text-success" />
            <div>
              <div className="small med-muted">{t.user.approvedCount}</div>
              <div className="fs-4 fw-bold">{approvedCount}</div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="med-card p-3 d-flex align-items-center gap-3">
            <WarningAmberIcon fontSize="large" className="text-danger" />
            <div>
              <div className="small med-muted">{t.user.redFlagCount}</div>
              <div className="fs-4 fw-bold">{redFlagCount}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="med-card p-4">
        <h5 className="fw-bold mb-3">{t.user.profileTitle}</h5>
        {statusMsg && <div className="alert alert-info py-2 small">{statusMsg}</div>}

        {/* Profile Photo Upload Block */}
        <div className="med-surface p-3 mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <Avatar
              photoUrl={user?.profilePhoto?.url}
              gender={profile.gender}
              name={profile.fullName}
              size={68}
            />
            <div>
              <div className="fw-semibold small">{t.profile.photoLabel}</div>
              <div className="small med-muted">{t.profile.photoHint}</div>
            </div>
          </div>
          <div className="d-flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              className="d-none"
              onChange={handlePhotoUpload}
            />
            <button
              type="button"
              className="btn btn-sm btn-outline-info d-inline-flex align-items-center gap-1"
              onClick={() => fileInputRef.current?.click()}
              disabled={photoBusy}
            >
              <PhotoCameraIcon fontSize="small" />
              <span>{user?.profilePhoto?.url ? t.profile.changePhoto : t.profile.addPhoto}</span>
            </button>
            {user?.profilePhoto?.url && (
              <button
                type="button"
                className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                onClick={handlePhotoRemove}
                disabled={photoBusy}
              >
                <DeleteOutlineIcon fontSize="small" />
                <span>{t.profile.removePhoto}</span>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="row g-3">
          <div className="col-md-6">
            <label className="form-label small fw-semibold">{t.auth.fullName}</label>
            <input
              type="text"
              className="form-control"
              value={profile.fullName}
              onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))}
              required
            />
          </div>
          <div className="col-md-6">
            <PhoneInput
              countryCode={countryCode}
              localNumber={localPhone}
              onCountryCodeChange={setCountryCode}
              onLocalNumberChange={setLocalPhone}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.auth.age}</label>
            <input
              type="number"
              className="form-control"
              value={profile.age}
              onChange={(e) => setProfile((p) => ({ ...p, age: e.target.value }))}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.auth.gender}</label>
            <select
              className="form-select"
              value={profile.gender}
              onChange={(e) => setProfile((p) => ({ ...p, gender: e.target.value }))}
            >
              <option value="Male">{t.auth.genderMale}</option>
              <option value="Female">{t.auth.genderFemale}</option>
              <option value="Other">{t.auth.genderOther}</option>
            </select>
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.profile.nationality}</label>
            <input
              type="text"
              className="form-control"
              value={profile.nationality}
              onChange={(e) => setProfile((p) => ({ ...p, nationality: e.target.value }))}
              required
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.auth.distanceKm}</label>
            <input
              type="number"
              step="0.5"
              className="form-control"
              value={profile.distanceKm}
              onChange={(e) => setProfile((p) => ({ ...p, distanceKm: e.target.value }))}
            />
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold">{t.auth.chronicConditions}</label>
            <input
              type="text"
              className="form-control"
              value={profile.chronicConditions}
              onChange={(e) => setProfile((p) => ({ ...p, chronicConditions: e.target.value }))}
            />
          </div>
          <div className="col-12">
            <button type="submit" className="btn btn-info text-dark fw-semibold">
              {t.user.updateProfile}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserHome;
