import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import StarIcon from '@mui/icons-material/Star';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { usePreferences } from '../../context/PreferencesContext';
import {
  formatShiftRange,
  localizeNationality,
  localizePracticeDays,
  localizeSpecialty,
} from '../../utils/formatters';
import Avatar from '../common/Avatar';
import PhoneInput, { joinPhoneNumber, splitPhoneNumber } from '../common/PhoneInput';
import DoctorRatingModal from '../user/DoctorRatingModal';

const DoctorHome = () => {
  const { user, setUser } = useAuth();
  const { lang, t } = useLanguage();
  const { timeFormat } = usePreferences();
  const fileInputRef = useRef(null);

  const [doctor, setDoctor] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [form, setForm] = useState({
    phoneCode: '+62',
    phoneLocal: '',
    address: '',
    fees: 0,
    experience: '',
    start: '08:00',
    end: '16:00',
    practiceDays: 'Mon-Fri',
    clinicalKeywords: '',
    defaultSlotMinutes: 15,
    gender: 'Other',
    nationality: 'Indonesia',
    age: 38,
    distanceKm: 5,
  });
  const [msg, setMsg] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [docRes, appRes] = await Promise.all([
          api.get('/api/doctor/getDoctorInfo'),
          api.get('/api/doctor/doctor-appointments'),
        ]);
        if (docRes.data?.success) {
          const d = docRes.data.data;
          setDoctor(d);
          const parsedPhone = splitPhoneNumber(d.phone || '');
          setForm({
            phoneCode: parsedPhone.countryCode,
            phoneLocal: parsedPhone.localNumber,
            address: d.address || '',
            fees: d.fees || 0,
            experience: d.experience || '',
            start: d.timings?.start || '08:00',
            end: d.timings?.end || '16:00',
            practiceDays: d.practiceDays || 'Mon-Fri',
            clinicalKeywords: (d.clinicalKeywords || []).join(', '),
            defaultSlotMinutes: d.defaultSlotMinutes || 15,
            gender: d.gender || 'Other',
            nationality: d.nationality || 'Indonesia',
            age: d.age ?? 38,
            distanceKm: d.distanceKm ?? 5,
          });
        }
        if (appRes.data?.success) {
          setAppointments(appRes.data.data || []);
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadData();
  }, []);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setMsg('');
    try {
      const formData = new FormData();
      formData.append('photo', file);
      const res = await api.post('/api/user/profile-photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success && res.data?.data) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
        setDoctor((prev) => (prev ? { ...prev, profilePhoto: res.data.profilePhoto } : prev));
        setMsg(t.profile.photoUpdated);
      }
    } catch (err) {
      setMsg(err.response?.data?.message || 'Photo upload failed');
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePhotoRemove = async () => {
    setPhotoBusy(true);
    setMsg('');
    try {
      const res = await api.delete('/api/user/profile-photo');
      if (res.data?.success && res.data?.data) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
        setDoctor((prev) => (prev ? { ...prev, profilePhoto: null } : prev));
        setMsg(t.profile.photoRemoved);
      }
    } catch (err) {
      setMsg(err.response?.data?.message || 'Failed to remove photo');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      const fullPhone = joinPhoneNumber(form.phoneCode, form.phoneLocal);
      const res = await api.post('/api/doctor/updateProfile', {
        phone: fullPhone,
        address: form.address,
        fees: Number(form.fees),
        experience: form.experience,
        timings: { start: form.start, end: form.end },
        practiceDays: form.practiceDays,
        clinicalKeywords: form.clinicalKeywords,
        defaultSlotMinutes: Number(form.defaultSlotMinutes),
        gender: form.gender,
        nationality: form.nationality,
        age: Number(form.age),
        distanceKm: Number(form.distanceKm),
      });
      if (res.data?.success) {
        setDoctor(res.data.data);
        if (user) {
          const updatedUser = {
            ...user,
            phone: fullPhone || user.phone,
            demographicProfile: {
              ...(user.demographicProfile || {}),
              gender: form.gender,
              age: Number(form.age),
              distanceKm: Number(form.distanceKm),
            },
          };
          setUser(updatedUser);
          localStorage.setItem('medconqi_user', JSON.stringify(updatedUser));
        }
        setMsg(t.doctor.profileUpdated);
      }
    } catch (err) {
      setMsg(err.response?.data?.message || 'Update failed');
    }
  };

  const pendingCount = appointments.filter((a) => a.status === 'pending').length;
  const highRiskCount = appointments.filter((a) => a.noShowRisk?.riskLevel === 'HIGH').length;
  const redFlagCount = appointments.filter((a) => a.triageMetadata?.isRedFlag).length;
  const ratingAvg = Number(doctor?.ratingStats?.average || 0).toFixed(1);
  const ratingCnt = Number(doctor?.ratingStats?.count || 0);

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div className="d-flex align-items-center gap-3">
          <Avatar
            photoUrl={doctor?.profilePhoto?.url || user?.profilePhoto?.url}
            gender={form.gender}
            name={doctor?.fullName || user?.fullName}
            size={64}
          />
          <div>
            <h3 className="fw-bold mb-1">{t.doctor.portalTitle}</h3>
            <div className="small med-muted">
              {doctor?.fullName} &mdash; {localizeSpecialty(doctor?.specialization, lang)}
              {doctor?.nationality ? ` • ${localizeNationality(doctor.nationality, lang)}` : ''}
              {doctor ? ` • ${localizePracticeDays(doctor.practiceDays || 'Mon-Fri', lang)} (${formatShiftRange(doctor.timings, timeFormat)})` : ''}
            </div>
          </div>
        </div>
        <Link to="/doctor/appointments" className="btn btn-info text-dark fw-semibold">
          {t.nav.doctorQueue}
        </Link>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-lg-3">
          <div className="med-card p-3 d-flex align-items-center gap-3 h-100">
            <EventAvailableIcon fontSize="large" className="text-info" />
            <div>
              <div className="small med-muted">{t.doctor.pendingCount}</div>
              <div className="fs-4 fw-bold">{pendingCount}</div>
            </div>
          </div>
        </div>
        <div className="col-sm-6 col-lg-3">
          <div className="med-card p-3 d-flex align-items-center gap-3 h-100">
            <TrendingUpIcon fontSize="large" className="text-warning" />
            <div>
              <div className="small med-muted">{t.doctor.highRiskCount}</div>
              <div className="fs-4 fw-bold">{highRiskCount}</div>
            </div>
          </div>
        </div>
        <div className="col-sm-6 col-lg-3">
          <div className="med-card p-3 d-flex align-items-center gap-3 h-100">
            <WarningAmberIcon fontSize="large" className="text-danger" />
            <div>
              <div className="small med-muted">{t.doctor.redFlagCount}</div>
              <div className="fs-4 fw-bold">{redFlagCount}</div>
            </div>
          </div>
        </div>
        <div className="col-sm-6 col-lg-3">
          <button
            type="button"
            className="med-card med-card-interactive p-3 d-flex align-items-center gap-3 w-100 text-start h-100 border-0"
            onClick={() => doctor?._id && setRatingModalOpen(true)}
          >
            <StarIcon fontSize="large" className="text-warning" />
            <div>
              <div className="small med-muted">{t.doctor.myRatingLabel}</div>
              <div className="fs-4 fw-bold text-warning">
                {ratingAvg} <span className="fs-6 med-muted">({ratingCnt})</span>
              </div>
            </div>
          </button>
        </div>
      </div>

      <div className="med-card p-4">
        <h5 className="fw-bold mb-3">{t.doctor.profileSection}</h5>
        {msg && <div className="alert alert-info py-2 small">{msg}</div>}

        {/* Profile Photo Upload Block */}
        <div className="med-surface p-3 mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <Avatar
              photoUrl={doctor?.profilePhoto?.url || user?.profilePhoto?.url}
              gender={form.gender}
              name={doctor?.fullName || user?.fullName}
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
              <span>
                {doctor?.profilePhoto?.url || user?.profilePhoto?.url
                  ? t.profile.changePhoto
                  : t.profile.addPhoto}
              </span>
            </button>
            {(doctor?.profilePhoto?.url || user?.profilePhoto?.url) && (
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

        <form onSubmit={handleSave} className="row g-3">
          <div className="col-md-6">
            <PhoneInput
              countryCode={form.phoneCode}
              localNumber={form.phoneLocal}
              onCountryCodeChange={(code) => setForm((p) => ({ ...p, phoneCode: code }))}
              onLocalNumberChange={(val) => setForm((p) => ({ ...p, phoneLocal: val }))}
              required
            />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">{t.user.address}</label>
            <input
              type="text"
              className="form-control"
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.user.fees}</label>
            <input
              type="number"
              className="form-control"
              value={form.fees}
              onChange={(e) => setForm((p) => ({ ...p, fees: e.target.value }))}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.user.defaultSlotMinutes}</label>
            <input
              type="number"
              className="form-control"
              value={form.defaultSlotMinutes}
              onChange={(e) => setForm((p) => ({ ...p, defaultSlotMinutes: e.target.value }))}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.auth.gender}</label>
            <select
              className="form-select"
              value={form.gender}
              onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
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
              value={form.nationality}
              onChange={(e) => setForm((p) => ({ ...p, nationality: e.target.value }))}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.auth.age}</label>
            <input
              type="number"
              className="form-control"
              value={form.age}
              onChange={(e) => setForm((p) => ({ ...p, age: e.target.value }))}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.auth.distanceKm}</label>
            <input
              type="number"
              step="0.5"
              className="form-control"
              value={form.distanceKm}
              onChange={(e) => setForm((p) => ({ ...p, distanceKm: e.target.value }))}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.user.startTime}</label>
            <input
              type="time"
              className="form-control"
              value={form.start}
              onChange={(e) => setForm((p) => ({ ...p, start: e.target.value }))}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">{t.user.endTime}</label>
            <input
              type="time"
              className="form-control"
              value={form.end}
              onChange={(e) => setForm((p) => ({ ...p, end: e.target.value }))}
            />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">{t.user.practiceDaysLabel}</label>
            <input
              type="text"
              className="form-control"
              placeholder="Mon-Fri / Mon/Wed/Fri / Tue/Thu"
              value={form.practiceDays}
              onChange={(e) => setForm((p) => ({ ...p, practiceDays: e.target.value }))}
            />
            <div className="form-text med-muted" style={{ fontSize: '0.75rem' }}>
              {t.user.practiceDaysHint}
            </div>
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold">{t.user.clinicalKeywords}</label>
            <input
              type="text"
              className="form-control"
              value={form.clinicalKeywords}
              onChange={(e) => setForm((p) => ({ ...p, clinicalKeywords: e.target.value }))}
            />
          </div>
          <div className="col-12">
            <button type="submit" className="btn btn-info text-dark fw-semibold">
              {t.user.updateProfile}
            </button>
          </div>
        </form>
      </div>

      {ratingModalOpen && doctor?._id && (
        <DoctorRatingModal
          doctorId={doctor._id}
          onClose={() => setRatingModalOpen(false)}
        />
      )}
    </div>
  );
};

export default DoctorHome;
