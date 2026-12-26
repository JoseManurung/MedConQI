import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SearchIcon from '@mui/icons-material/Search';
import VerifiedIcon from '@mui/icons-material/Verified';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import ShieldIcon from '@mui/icons-material/Shield';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import StarIcon from '@mui/icons-material/Star';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';

import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { usePreferences } from '../../context/PreferencesContext';
import {
  formatCurrency,
  formatExperience,
  formatShiftRange,
  localizeKeyword,
  localizeNationality,
  localizePracticeDays,
  localizeSpecialty,
} from '../../utils/formatters';
import Avatar from '../common/Avatar';
import RedFlagAlert from './RedFlagAlert';
import DoctorRatingModal from './DoctorRatingModal';

const DoctorList = () => {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { timeFormat } = usePreferences();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Rating Breakdown Modal State
  const [ratingDoctorId, setRatingDoctorId] = useState(null);

  // Booking Modal State (Caregiver Proxy Mode intentionally omitted for clean intake)
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [date, setDate] = useState('');
  const [patientComplaint, setPatientComplaint] = useState('');
  const [labText, setLabText] = useState('');
  const [documentFile, setDocumentFile] = useState(null);
  const [pdpConsented, setPdpConsented] = useState(false);
  const [bookingMode, setBookingMode] = useState('pending');

  const [triagePreview, setTriagePreview] = useState(null);
  const [triageMlUsed, setTriageMlUsed] = useState(null);
  const [triageError, setTriageError] = useState('');
  const [triageLoading, setTriageLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    const loadDoctors = async () => {
      try {
        const res = await api.get('/api/user/getAllDoctors');
        if (res.data?.success) {
          setDoctors(res.data.data || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadDoctors();
  }, []);

  const openBooking = (doc) => {
    setSelectedDoctor(doc);
    setDate('');
    setPatientComplaint('');
    setLabText('');
    setDocumentFile(null);
    setPdpConsented(false);
    setBookingMode('pending');
    setTriagePreview(null);
    setTriageMlUsed(null);
    setTriageError('');
    setFeedback({ type: '', text: '' });
  };

  // Automatic clinical safety triage
  const runAutoTriage = async () => {
    if (!patientComplaint.trim() && !labText.trim() && !documentFile) {
      setTriagePreview(null);
      setTriageError('');
      return;
    }

    setTriageError('');
    setTriageLoading(true);
    try {
      const formData = new FormData();
      formData.append('patientComplaint', patientComplaint);
      formData.append('labText', labText);
      formData.append('requestedSpecialty', selectedDoctor?.specialization || '');
      if (documentFile) {
        formData.append('document', documentFile);
      }
      const res = await api.post('/api/user/triage-precheck', formData);
      if (res.data?.success && res.data?.triageMetadata) {
        setTriagePreview(res.data.triageMetadata);
        setTriageMlUsed(Boolean(res.data.mlServiceUsed));
      } else {
        setTriageError(t.user.triageErrorMsg);
      }
    } catch (err) {
      setTriageError(err.response?.data?.message || t.user.triageErrorMsg);
    } finally {
      setTriageLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedDoctor) return undefined;
    if (!patientComplaint.trim() && !labText.trim() && !documentFile) {
      setTriagePreview(null);
      setTriageError('');
      return undefined;
    }
    const timer = setTimeout(() => {
      runAutoTriage();
    }, 650);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientComplaint, labText, documentFile, selectedDoctor?._id]);

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    if (!pdpConsented) {
      setFeedback({ type: 'danger', text: t.user.pdpRequiredError });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', text: '' });

    try {
      const formData = new FormData();
      formData.append('doctorId', selectedDoctor._id);
      formData.append('date', date);
      formData.append('status', bookingMode);
      formData.append('patientComplaint', patientComplaint);
      formData.append('labText', labText);
      formData.append(
        'caregiverProxy',
        JSON.stringify({ isProxy: false, caregiverName: '', relationship: '' })
      );
      formData.append(
        'pdpConsent',
        JSON.stringify({
          consented: pdpConsented,
          purpose: 'Clinical triage, HL7 FHIR R4 structuring, and queue intelligence (UU PDP 2022)',
        })
      );
      formData.append(
        'userInfo',
        JSON.stringify({
          _id: user._id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          gender: user.demographicProfile?.gender || 'Other',
        })
      );
      formData.append(
        'doctorInfo',
        JSON.stringify({
          _id: selectedDoctor._id,
          userId: selectedDoctor.userId,
          fullName: selectedDoctor.fullName,
          specialization: selectedDoctor.specialization,
          fees: selectedDoctor.fees,
          address: selectedDoctor.address,
          gender: selectedDoctor.gender,
        })
      );
      if (documentFile) {
        formData.append('document', documentFile);
      }

      const res = await api.post('/api/user/book-appointment', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        setTimeout(() => {
          setSelectedDoctor(null);
          navigate('/user/appointments');
        }, 900);
      }
    } catch (err) {
      setFeedback({
        type: 'danger',
        text: err.response?.data?.message || 'Booking failed',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredDoctors = doctors.filter((doc) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    const kwRaw = (doc.clinicalKeywords || []).join(' ').toLowerCase();
    const kwLoc = (doc.clinicalKeywords || [])
      .map((k) => localizeKeyword(k, lang))
      .join(' ')
      .toLowerCase();
    const localizedSpec = localizeSpecialty(doc.specialization, lang).toLowerCase();
    const localizedNat = localizeNationality(doc.nationality, lang).toLowerCase();
    return (
      doc.fullName?.toLowerCase().includes(q) ||
      doc.specialization?.toLowerCase().includes(q) ||
      localizedSpec.includes(q) ||
      doc.nationality?.toLowerCase().includes(q) ||
      localizedNat.includes(q) ||
      doc.address?.toLowerCase().includes(q) ||
      kwRaw.includes(q) ||
      kwLoc.includes(q)
    );
  });

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-2">
        <h3 className="fw-bold mb-0">{t.home.ctaBook}</h3>
        <div className="input-group" style={{ maxWidth: 460 }}>
          <span className="input-group-text bg-transparent border-secondary">
            <SearchIcon fontSize="small" />
          </span>
          <input
            type="text"
            className="form-control"
            placeholder={t.user.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <div className="small med-muted mb-4">{t.user.inPersonPaymentNote}</div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" />
        </div>
      ) : filteredDoctors.length === 0 ? (
        <div className="med-card p-5 text-center med-muted">{t.common.noData}</div>
      ) : (
        <div className="row g-4">
          {filteredDoctors.map((doc) => {
            const avg = Number(doc.ratingStats?.average || 0).toFixed(1);
            const cnt = Number(doc.ratingStats?.count || 0);
            const natLabel = localizeNationality(doc.nationality, lang);
            const daysLabel = localizePracticeDays(doc.practiceDays || 'Mon-Fri', lang);
            const shiftLabel = formatShiftRange(doc.timings, timeFormat);
            return (
              <div className="col-md-6 col-lg-4" key={doc._id}>
                <div className="med-card med-card-interactive h-100 p-4 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start mb-3">
                      <span className="badge text-bg-info text-dark fw-semibold">
                        {localizeSpecialty(doc.specialization, lang)}
                      </span>
                      <span className="small text-success d-inline-flex align-items-center gap-1">
                        <VerifiedIcon fontSize="inherit" /> {t.user.verifiedBadge}
                      </span>
                    </div>

                    <div className="d-flex align-items-center gap-3 mb-2">
                      <Avatar
                        photoUrl={doc.profilePhoto?.url}
                        gender={doc.gender}
                        name={doc.fullName}
                        size={52}
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          className="btn btn-link p-0 text-start fw-bold text-decoration-none text-reset"
                          style={{ fontSize: '1.03rem' }}
                          onClick={() => setRatingDoctorId(doc._id)}
                          title={t.rating.modalTitle}
                        >
                          {doc.fullName}
                        </button>
                        <div className="d-flex align-items-center gap-2 mt-1">
                          <button
                            type="button"
                            className="btn btn-sm py-0 px-2 rounded-pill border border-warning text-warning d-inline-flex align-items-center gap-1"
                            onClick={() => setRatingDoctorId(doc._id)}
                          >
                            <StarIcon style={{ fontSize: 14 }} />
                            <span className="small fw-semibold">
                              {avg} ({cnt})
                            </span>
                          </button>
                          {natLabel && (
                            <span className="small med-muted text-truncate">{natLabel}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="small med-muted mb-2">{doc.address}</div>
                    <div className="small mb-2">
                      <strong>{t.user.expLabel}:</strong> {formatExperience(doc.experience, lang)} &bull;{' '}
                      <strong>{t.common.fees}:</strong> {formatCurrency(doc.fees, lang)}
                    </div>
                    <div className="small med-muted d-flex align-items-center gap-1 mb-3">
                      <AccessTimeIcon fontSize="inherit" />
                      <span>
                        <strong>{daysLabel}</strong> &bull; {shiftLabel} (
                        {doc.defaultSlotMinutes || 15} {t.common.mins})
                      </span>
                    </div>

                    {Array.isArray(doc.clinicalKeywords) && doc.clinicalKeywords.length > 0 && (
                      <div className="d-flex flex-wrap gap-1 mb-3">
                        {doc.clinicalKeywords.map((kw, i) => (
                          <span
                            key={i}
                            className="badge rounded-pill border border-info text-info bg-transparent"
                          >
                            {localizeKeyword(kw, lang)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn btn-info text-dark fw-semibold w-100"
                    onClick={() => openBooking(doc)}
                  >
                    {t.user.bookNow}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Shopee-style Doctor Rating Breakdown Popup */}
      <DoctorRatingModal
        doctorId={ratingDoctorId}
        onClose={() => setRatingDoctorId(null)}
      />

      {/* Smart Clinical Booking Modal */}
      {selectedDoctor && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(2, 6, 23, 0.78)', overflowY: 'auto' }}
        >
          <div className="modal-dialog modal-lg modal-dialog-scrollable my-3">
            <div
              className="modal-content p-2"
              style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
            >
              <div className="modal-header border-secondary border-opacity-25 flex-shrink-0">
                <div className="d-flex align-items-center gap-3">
                  <Avatar
                    photoUrl={selectedDoctor.profilePhoto?.url}
                    gender={selectedDoctor.gender}
                    name={selectedDoctor.fullName}
                    size={44}
                  />
                  <div>
                    <h5 className="modal-title fw-bold mb-0">{t.user.bookingTitle}</h5>
                    <div className="small med-muted">
                      {selectedDoctor.fullName} &mdash;{' '}
                      {localizeSpecialty(selectedDoctor.specialization, lang)} &bull;{' '}
                      <span className="text-warning">
                        ★ {Number(selectedDoctor.ratingStats?.average || 0).toFixed(1)} (
                        {selectedDoctor.ratingStats?.count || 0})
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setSelectedDoctor(null)}
                />
              </div>

              <form
                onSubmit={handleBookAppointment}
                style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}
              >
                <div
                  className="modal-body d-grid gap-3"
                  style={{ overflowY: 'auto', flex: '1 1 auto' }}
                >
                  {feedback.text && (
                    <div className={`alert alert-${feedback.type} py-2 small mb-0`}>
                      {feedback.text}
                    </div>
                  )}

                  {/* Auto-Triage Status Banner */}
                  {triageLoading && (
                    <div className="alert alert-info py-2 small mb-0 d-flex align-items-center gap-2">
                      <span className="spinner-border spinner-border-sm" />
                      <span>{t.user.triageAutoChecking}</span>
                    </div>
                  )}

                  {triageError && !triageLoading && (
                    <div className="alert alert-warning py-2 small mb-0 d-flex justify-content-between align-items-center gap-2">
                      <span>{triageError}</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-dark"
                        onClick={runAutoTriage}
                      >
                        {t.user.triageRetry}
                      </button>
                    </div>
                  )}

                  <RedFlagAlert triageMetadata={triagePreview} />

                  {triagePreview && !triagePreview.isRedFlag && !triageLoading && (
                    <div className="alert alert-success border border-success py-2 px-3 mb-0 small">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                        <span className="fw-bold d-inline-flex align-items-center gap-1">
                          <CheckCircleOutlineIcon fontSize="small" />
                          <span>{t.user.triageSafeTitle}</span>
                        </span>
                        <span className="badge text-bg-secondary">
                          {triageMlUsed ? t.user.triageStatusAutomated : t.user.triageStatusStandard}
                        </span>
                      </div>
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                        <span>
                          <strong>{t.user.triageSpecialtyLabel}</strong>{' '}
                          {localizeSpecialty(triagePreview.recommendedSpecialty, lang)}
                        </span>
                        <span className="badge text-bg-info text-dark">
                          {t.user.triageSlotLabel} {triagePreview.estimatedDurationMinutes}{' '}
                          {t.common.mins}
                        </span>
                      </div>
                      {triagePreview.routingReason && (
                        <div className="mt-1 opacity-75">{triagePreview.routingReason}</div>
                      )}
                    </div>
                  )}

                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">
                        {t.user.appointmentDate}
                      </label>
                      <input
                        type="datetime-local"
                        className="form-control"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold d-inline-flex align-items-center gap-1">
                        <span>{t.user.queueType}</span>
                        <InfoOutlinedIcon
                          fontSize="inherit"
                          className="text-info"
                          titleAccess={t.user.waitlistHelp}
                        />
                      </label>
                      <select
                        className="form-select"
                        value={bookingMode}
                        onChange={(e) => setBookingMode(e.target.value)}
                      >
                        <option value="pending">{t.user.bookNow}</option>
                        <option value="waitlist">{t.user.joinWaitlist}</option>
                      </select>
                      <div className="form-text med-muted" style={{ fontSize: '0.75rem' }}>
                        {t.user.waitlistHelp}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="form-label small fw-semibold">
                      {t.user.complaintLabel}
                    </label>
                    <textarea
                      rows={3}
                      className="form-control"
                      placeholder={t.user.complaintPlaceholder}
                      value={patientComplaint}
                      onChange={(e) => setPatientComplaint(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label small fw-semibold">
                      {t.user.labTextLabel}
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder={t.user.labTextPlaceholder}
                      value={labText}
                      onChange={(e) => setLabText(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="form-label small fw-semibold">
                      {t.user.uploadDocLabel}
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.txt,.doc,.docx,.png,.jpg,.jpeg"
                      className="form-control"
                      onChange={(e) => setDocumentFile(e.target.files?.[0] || null)}
                    />
                    <div className="form-text med-muted" style={{ fontSize: '0.75rem' }}>
                      {t.user.uploadDocHint}
                    </div>
                  </div>

                  {/* Mandatory UU PDP 2022 Consent Checkbox */}
                  <div className="med-surface p-3 border border-info border-opacity-50">
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="pdpConsentCheckbox"
                        checked={pdpConsented}
                        onChange={(e) => setPdpConsented(e.target.checked)}
                        required
                      />
                      <label className="form-check-label small" htmlFor="pdpConsentCheckbox">
                        <ShieldIcon fontSize="inherit" className="text-info me-1" />
                        {t.user.pdpConsentLabel}
                      </label>
                    </div>
                  </div>
                </div>

                <div className="modal-footer border-secondary border-opacity-25 flex-shrink-0">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setSelectedDoctor(null)}
                  >
                    {t.common.close}
                  </button>
                  <button
                    type="submit"
                    className="btn btn-info text-dark fw-semibold"
                    disabled={submitting || !pdpConsented}
                  >
                    {submitting ? t.common.loading : t.user.confirmBookingBtn}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorList;
