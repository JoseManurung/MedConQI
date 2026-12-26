import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import PersonAddAltIcon from '@mui/icons-material/PersonAddAlt';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';

import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import { localizeAuthError } from '../../utils/formatters';
import { evaluatePasswordPolicy } from '../../utils/passwordPolicy';
import PhoneInput, { joinPhoneNumber } from './PhoneInput';
import PasswordInput from './PasswordInput';
import { inferCountryFromPhone } from '../../utils/titleGuard';

const Register = () => {
  const { lang, t } = useLanguage();

  const [role, setRole] = useState('patient');
  const [countryCode, setCountryCode] = useState('+62');
  const [localPhone, setLocalPhone] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    age: 35,
    gender: 'Other',
    nationality: 'Indonesia',
    distanceKm: 5,
    chronicConditions: '',
    // Doctor-specific registration fields
    address: '',
    specialization: '',
    experience: '',
    fees: 300000,
    start: '08:00',
    end: '16:00',
    practiceDays: 'Mon-Fri',
    clinicalKeywords: '',
    defaultSlotMinutes: 15,
  });
  const [credentialPdf, setCredentialPdf] = useState(null);
  const [error, setError] = useState('');
  const [regResult, setRegResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setRegResult(null);

    const fullPhone = joinPhoneNumber(countryCode, localPhone);
    const inferredNat = inferCountryFromPhone(fullPhone);
    const resolvedNat = form.nationality.trim() || inferredNat || '';
    if (!localPhone.trim()) {
      setError('Phone number is required');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError(t.auth.passwordMismatch);
      return;
    }

    const policy = evaluatePasswordPolicy(form.password);
    if (!policy.valid) {
      setError(t.passwordPolicy.weakError);
      return;
    }

    if (role === 'doctor' && !credentialPdf) {
      setError(t.user.credentialPdfRequired);
      return;
    }

    setSubmitting(true);
    try {
      let res;
      if (role === 'doctor') {
        const formData = new FormData();
        formData.append('role', 'doctor');
        formData.append('fullName', form.fullName);
        formData.append('email', form.email);
        formData.append('password', form.password);
        formData.append('confirmPassword', form.confirmPassword);
        formData.append('phone', fullPhone);
        formData.append('address', form.address);
        formData.append('specialization', form.specialization);
        formData.append('experience', form.experience);
        formData.append('fees', String(Number(form.fees)));
        formData.append('timings', JSON.stringify({ start: form.start, end: form.end }));
        formData.append('practiceDays', form.practiceDays);
        formData.append('clinicalKeywords', form.clinicalKeywords);
        formData.append('defaultSlotMinutes', String(Number(form.defaultSlotMinutes)));
        formData.append('age', String(Number(form.age)));
        formData.append('gender', form.gender);
        formData.append('nationality', resolvedNat);
        formData.append('distanceToClinic', String(Number(form.distanceKm)));
        formData.append('distanceKm', String(Number(form.distanceKm)));
        formData.append('credentialDocument', credentialPdf);

        res = await api.post('/api/user/register', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        const payload = {
          role: 'patient',
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          confirmPassword: form.confirmPassword,
          phone: fullPhone,
          demographicProfile: {
            age: Number(form.age),
            gender: form.gender,
            nationality: resolvedNat,
            distanceKm: Number(form.distanceKm),
            chronicConditions: form.chronicConditions
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          },
        };
        res = await api.post('/api/user/register', payload);
      }

      if (res.data?.success) {
        setRegResult(res.data);
      }
    } catch (err) {
      setError(localizeAuthError(err, lang, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-9 col-lg-7">
          <div className="med-card p-4 p-md-5">
            <div className="d-flex align-items-center gap-2 mb-2">
              {role === 'doctor' ? (
                <LocalHospitalIcon className="text-info" />
              ) : role === 'admin' ? (
                <AdminPanelSettingsIcon className="text-warning" />
              ) : (
                <PersonAddAltIcon className="text-info" />
              )}
              <h3 className="fw-bold mb-0">{t.auth.registerTitle}</h3>
            </div>
            <p className="small med-muted mb-3">{t.auth.registerSubtitle}</p>

            {/* Role Path Selector */}
            <div className="mb-4">
              <div className="small fw-semibold mb-2">{t.auth.selectRole}</div>
              <div className="btn-group w-100" role="group" aria-label={t.auth.selectRole}>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    role === 'patient' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  onClick={() => {
                    setRole('patient');
                    setError('');
                  }}
                >
                  {t.auth.rolePatient}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    role === 'doctor' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  onClick={() => {
                    setRole('doctor');
                    setError('');
                  }}
                >
                  {t.auth.roleDoctor}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    role === 'admin' ? 'btn-warning text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  onClick={() => {
                    setRole('admin');
                    setError('');
                  }}
                >
                  {t.auth.roleAdmin}
                </button>
              </div>
            </div>

            {role === 'admin' ? (
              <div className="med-surface p-4 text-center d-grid gap-3">
                <p className="small mb-0">{t.auth.adminRegisterNotice}</p>
                <div>
                  <Link to="/login" className="btn btn-warning text-dark fw-semibold">
                    {t.auth.goToAdminLogin}
                  </Link>
                </div>
              </div>
            ) : regResult ? (
              <div className="med-surface p-4 d-grid gap-3 border border-info border-opacity-50">
                <h5 className="fw-bold text-info mb-0">{t.auth.verifyEmailPendingTitle}</h5>
                <p className="small mb-0">{regResult.message || t.auth.verifyEmailPendingDesc}</p>
                {regResult.verificationToken && (
                  <div className="p-3 rounded bg-info bg-opacity-10 border border-info border-opacity-25 small">
                    <div className="fw-semibold mb-2">{t.auth.devPreviewNotice}</div>
                    <Link
                      to={`/verify-email?token=${regResult.verificationToken}`}
                      className="btn btn-sm btn-info text-dark fw-semibold"
                    >
                      {t.auth.verifyNowBtn}
                    </Link>
                  </div>
                )}
                <div>
                  <Link to="/login" className="btn btn-sm btn-outline-info">
                    {t.auth.backToLogin}
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {error && <div className="alert alert-danger py-2 small">{error}</div>}

                <form onSubmit={handleSubmit} className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">
                      {role === 'doctor' ? t.auth.fullNameDoctor : t.auth.fullName}
                    </label>
                    <input
                      type="text"
                      name="fullName"
                      className="form-control"
                      placeholder={
                        role === 'doctor' ? 'dr. Anisa Wijaya, Sp.JP' : 'Budi Santoso'
                      }
                      value={form.fullName}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <PhoneInput
                      countryCode={countryCode}
                      localNumber={localPhone}
                      onCountryCodeChange={(nextCode) => {
                        setCountryCode(nextCode);
                        const mapped = inferCountryFromPhone(nextCode);
                        if (mapped) {
                          setForm((prev) => ({
                            ...prev,
                            nationality:
                              !prev.nationality.trim() || prev.nationality === inferCountryFromPhone(countryCode)
                                ? mapped
                                : prev.nationality,
                          }));
                        }
                      }}
                      onLocalNumberChange={setLocalPhone}
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">{t.auth.email}</label>
                    <input
                      type="email"
                      name="email"
                      className="form-control"
                      value={form.email}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <PasswordInput
                      label={t.auth.password}
                      name="password"
                      value={form.password}
                      onChange={handleChange}
                      autoComplete="new-password"
                      showChecklist
                    />
                  </div>
                  <div className="col-md-6">
                    <PasswordInput
                      label={t.auth.confirmPassword}
                      name="confirmPassword"
                      value={form.confirmPassword}
                      onChange={handleChange}
                      autoComplete="new-password"
                    />
                    {form.confirmPassword && form.password !== form.confirmPassword && (
                      <div className="text-danger small mt-1">{t.auth.passwordMismatch}</div>
                    )}
                  </div>

                  {role === 'patient' && (
                    <>
                      <div className="col-6 col-md-2 d-flex flex-column justify-content-end">
                        <label className="form-label small fw-semibold mb-1">{t.auth.age}</label>
                        <input
                          type="number"
                          name="age"
                          min={0}
                          max={120}
                          className="form-control"
                          value={form.age}
                          onChange={handleChange}
                        />
                      </div>
                      <div className="col-6 col-md-3 d-flex flex-column justify-content-end">
                        <label className="form-label small fw-semibold mb-1">{t.auth.gender}</label>
                        <select
                          name="gender"
                          className="form-select"
                          value={form.gender}
                          onChange={handleChange}
                        >
                          <option value="Male">{t.auth.genderMale}</option>
                          <option value="Female">{t.auth.genderFemale}</option>
                          <option value="Other">{t.auth.genderOther}</option>
                        </select>
                      </div>
                      <div className="col-6 col-md-3 d-flex flex-column justify-content-end">
                        <label className="form-label small fw-semibold mb-1">
                          {t.profile.nationality}
                        </label>
                        <input
                          type="text"
                          name="nationality"
                          className="form-control"
                          placeholder="Indonesia"
                          value={form.nationality}
                          onChange={handleChange}
                          required
                        />
                      </div>
                      <div className="col-6 col-md-4 d-flex flex-column justify-content-end">
                        <label className="form-label small fw-semibold mb-1 text-nowrap">
                          {t.auth.distanceKm}
                        </label>
                        <input
                          type="number"
                          name="distanceKm"
                          min={0}
                          step="0.5"
                          className="form-control"
                          value={form.distanceKm}
                          onChange={handleChange}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label small fw-semibold">
                          {t.auth.chronicConditions}
                        </label>
                        <input
                          type="text"
                          name="chronicConditions"
                          className="form-control"
                          placeholder="Hypertension, Diabetes"
                          value={form.chronicConditions}
                          onChange={handleChange}
                        />
                      </div>
                    </>
                  )}

                  {role === 'doctor' && (
                    <>
                      <div className="col-6 col-md-2 d-flex flex-column justify-content-end">
                        <label className="form-label small fw-semibold mb-1">{t.auth.age}</label>
                        <input
                          type="number"
                          name="age"
                          min={22}
                          max={95}
                          className="form-control"
                          value={form.age}
                          onChange={handleChange}
                          required
                        />
                      </div>
                      <div className="col-6 col-md-3 d-flex flex-column justify-content-end">
                        <label className="form-label small fw-semibold mb-1">{t.auth.gender}</label>
                        <select
                          name="gender"
                          className="form-select"
                          value={form.gender}
                          onChange={handleChange}
                          required
                        >
                          <option value="Male">{t.auth.genderMale}</option>
                          <option value="Female">{t.auth.genderFemale}</option>
                          <option value="Other">{t.auth.genderOther}</option>
                        </select>
                      </div>
                      <div className="col-6 col-md-3 d-flex flex-column justify-content-end">
                        <label className="form-label small fw-semibold mb-1">
                          {t.profile.nationality}
                        </label>
                        <input
                          type="text"
                          name="nationality"
                          className="form-control"
                          placeholder="Indonesia"
                          value={form.nationality}
                          onChange={handleChange}
                          required
                        />
                      </div>
                      <div className="col-6 col-md-4 d-flex flex-column justify-content-end">
                        <label className="form-label small fw-semibold mb-1 text-nowrap">
                          {t.auth.distanceKm}
                        </label>
                        <input
                          type="number"
                          name="distanceKm"
                          min={0}
                          step="0.5"
                          className="form-control"
                          value={form.distanceKm}
                          onChange={handleChange}
                          required
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label small fw-semibold">{t.user.address}</label>
                        <input
                          type="text"
                          name="address"
                          className="form-control"
                          value={form.address}
                          onChange={handleChange}
                          required
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold">{t.user.fees}</label>
                        <input
                          type="number"
                          name="fees"
                          className="form-control"
                          value={form.fees}
                          onChange={handleChange}
                          required
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold">{t.user.startTime}</label>
                        <input
                          type="time"
                          name="start"
                          className="form-control"
                          value={form.start}
                          onChange={handleChange}
                          required
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold">{t.user.endTime}</label>
                        <input
                          type="time"
                          name="end"
                          className="form-control"
                          value={form.end}
                          onChange={handleChange}
                          required
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">
                          {t.user.practiceDaysLabel}
                        </label>
                        <input
                          type="text"
                          name="practiceDays"
                          className="form-control"
                          placeholder="Mon-Fri / Mon/Wed/Fri / Tue/Thu"
                          value={form.practiceDays}
                          onChange={handleChange}
                          required
                        />
                        <div className="form-text med-muted" style={{ fontSize: '0.75rem' }}>
                          {t.user.practiceDaysHint}
                        </div>
                      </div>
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">
                          {t.user.defaultSlotMinutes}
                        </label>
                        <input
                          type="number"
                          name="defaultSlotMinutes"
                          min={10}
                          max={60}
                          className="form-control"
                          value={form.defaultSlotMinutes}
                          onChange={handleChange}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label small fw-semibold">
                          {t.user.clinicalKeywords}
                        </label>
                        <input
                          type="text"
                          name="clinicalKeywords"
                          className="form-control"
                          placeholder="HbA1c, EGFR, HER2, Troponin I"
                          value={form.clinicalKeywords}
                          onChange={handleChange}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label small fw-semibold">
                          {t.user.credentialPdfLabel}
                        </label>
                        <input
                          type="file"
                          accept=".pdf,application/pdf"
                          className="form-control"
                          onChange={(e) => setCredentialPdf(e.target.files?.[0] || null)}
                          required
                        />
                        <div className="form-text med-muted small">
                          {t.user.credentialPdfHint}
                        </div>
                      </div>
                    </>
                  )}

                  <div className="col-12 mt-3">
                    <button
                      type="submit"
                      className="btn btn-info text-dark fw-semibold w-100 py-2"
                      disabled={submitting}
                    >
                      {submitting ? t.common.loading : t.auth.registerBtn}
                    </button>
                  </div>
                </form>
              </>
            )}

            <div className="text-center small med-muted mt-4">
              {t.auth.haveAccount}{' '}
              <Link to="/login" className="text-info fw-semibold">
                {t.nav.login}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
