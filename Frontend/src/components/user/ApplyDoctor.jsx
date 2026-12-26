import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';

import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import PhoneInput, { joinPhoneNumber, splitPhoneNumber } from '../common/PhoneInput';

const ApplyDoctor = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const initialPhone = splitPhoneNumber(user?.phone || '');
  const [countryCode, setCountryCode] = useState(initialPhone.countryCode);
  const [localPhone, setLocalPhone] = useState(initialPhone.localNumber);

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    address: '',
    specialization: '',
    experience: '',
    fees: 250000,
    start: '08:00',
    end: '16:00',
    clinicalKeywords: '',
    defaultSlotMinutes: 15,
  });
  const [credentialPdf, setCredentialPdf] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!credentialPdf) {
      setFeedback({ type: 'danger', text: t.user.credentialPdfRequired });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      const formData = new FormData();
      formData.append('fullName', form.fullName);
      formData.append('email', form.email);
      formData.append('phone', joinPhoneNumber(countryCode, localPhone));
      formData.append('address', form.address);
      formData.append('specialization', form.specialization);
      formData.append('experience', form.experience);
      formData.append('fees', String(Number(form.fees)));
      formData.append('timings', JSON.stringify({ start: form.start, end: form.end }));
      formData.append('clinicalKeywords', form.clinicalKeywords);
      formData.append('defaultSlotMinutes', String(Number(form.defaultSlotMinutes)));
      formData.append('credentialDocument', credentialPdf);

      const res = await api.post('/api/user/apply-doctor', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        setTimeout(() => navigate('/user/home'), 1200);
      }
    } catch (err) {
      setFeedback({
        type: 'danger',
        text: err.response?.data?.message || 'Submission failed',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <div className="med-card p-4 p-md-5">
            <div className="d-flex align-items-center gap-2 mb-4">
              <LocalHospitalIcon className="text-info" />
              <h4 className="fw-bold mb-0">{t.user.applyDoctorTitle}</h4>
            </div>

            {feedback.text && (
              <div className={`alert alert-${feedback.type} py-2 small`}>{feedback.text}</div>
            )}

            <form onSubmit={handleSubmit} className="row g-3">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">{t.auth.fullName}</label>
                <input
                  type="text"
                  name="fullName"
                  className="form-control"
                  value={form.fullName}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="col-md-6">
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
                <PhoneInput
                  countryCode={countryCode}
                  localNumber={localPhone}
                  onCountryCodeChange={setCountryCode}
                  onLocalNumberChange={setLocalPhone}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">{t.user.specialization}</label>
                <input
                  type="text"
                  name="specialization"
                  className="form-control"
                  placeholder="Cardiology / Oncology / Endocrinology"
                  value={form.specialization}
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
                <label className="form-label small fw-semibold">{t.user.experience}</label>
                <input
                  type="text"
                  name="experience"
                  className="form-control"
                  placeholder="8 years"
                  value={form.experience}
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
                <label className="form-label small fw-semibold">{t.user.defaultSlotMinutes}</label>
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
              <div className="col-md-6">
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
              <div className="col-md-6">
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
              <div className="col-12">
                <label className="form-label small fw-semibold">{t.user.clinicalKeywords}</label>
                <input
                  type="text"
                  name="clinicalKeywords"
                  className="form-control"
                  placeholder="HbA1c, EGFR, HER2, BRCA1/2, Troponin I"
                  value={form.clinicalKeywords}
                  onChange={handleChange}
                />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">{t.user.credentialPdfLabel}</label>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="form-control"
                  onChange={(e) => setCredentialPdf(e.target.files?.[0] || null)}
                  required
                />
                <div className="form-text med-muted small">{t.user.credentialPdfHint}</div>
              </div>
              <div className="col-12 mt-3">
                <button
                  type="submit"
                  className="btn btn-info text-dark fw-semibold px-4 py-2"
                  disabled={submitting}
                >
                  {submitting ? t.common.loading : t.user.submitApplication}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApplyDoctor;
