import React, { useEffect, useState } from 'react';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import FamilyRestroomIcon from '@mui/icons-material/FamilyRestroom';
import StarIcon from '@mui/icons-material/Star';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import { usePreferences } from '../../context/PreferencesContext';
import {
  formatDateTimePref,
  localizeRiskLevel,
  localizeSpecialty,
  localizeStatus,
} from '../../utils/formatters';
import RateDoctorModal from './RateDoctorModal';
import DoctorRatingModal from './DoctorRatingModal';

const statusBadgeClass = (status) => {
  switch (status) {
    case 'approved':
      return 'text-bg-success';
    case 'rejected':
      return 'text-bg-danger';
    case 'completed':
      return 'text-bg-primary';
    case 'waitlist':
      return 'text-bg-warning';
    default:
      return 'text-bg-secondary';
  }
};

const UserAppointments = () => {
  const { lang, t } = useLanguage();
  const { timeFormat } = usePreferences();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ratingAppt, setRatingAppt] = useState(null);
  const [viewingDoctorId, setViewingDoctorId] = useState(null);
  const [feedback, setFeedback] = useState('');

  const fetchApps = async () => {
    try {
      const res = await api.get('/api/user/user-appointments');
      if (res.data?.success) {
        setAppointments(res.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApps();
  }, []);

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h3 className="fw-bold mb-0">{t.user.myAppointmentsTitle}</h3>
        <span className="small med-muted">{t.user.inPersonPaymentNote}</span>
      </div>

      {feedback && <div className="alert alert-success py-2 small">{feedback}</div>}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" />
        </div>
      ) : appointments.length === 0 ? (
        <div className="med-card p-5 text-center med-muted">{t.common.noData}</div>
      ) : (
        <div className="med-card p-3 table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>{t.user.doctorCol}</th>
                <th>{t.doctor.schedule}</th>
                <th>{t.doctor.complaint}</th>
                <th>{t.doctor.noshowRisk}</th>
                <th>{t.common.status}</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((appt) => (
                <tr key={appt._id}>
                  <td>
                    <button
                      type="button"
                      className="btn btn-link p-0 fw-semibold text-decoration-none text-reset text-start"
                      onClick={() => setViewingDoctorId(appt.doctorId)}
                    >
                      {appt.doctorInfo?.fullName}
                    </button>
                    <div className="small med-muted">
                      {localizeSpecialty(appt.doctorInfo?.specialization, lang)}
                    </div>
                    {appt.caregiverProxy?.isProxy && (
                      <span className="badge text-bg-info text-dark mt-1 d-inline-flex align-items-center gap-1">
                        <FamilyRestroomIcon fontSize="inherit" />
                        {t.common.proxyBadge}: {appt.caregiverProxy.caregiverName}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="small fw-semibold">
                      {formatDateTimePref(appt.date, timeFormat, lang)}
                    </div>
                    <div className="small med-muted">
                      Est. {appt.triageMetadata?.estimatedDurationMinutes || 15} {t.common.mins}
                    </div>
                  </td>
                  <td style={{ maxWidth: 300 }}>
                    <div className="small">{appt.patientComplaint || '-'}</div>
                    {appt.triageMetadata?.isRedFlag && (
                      <span className="badge text-bg-danger mt-1 d-inline-flex align-items-center gap-1">
                        <WarningAmberIcon fontSize="inherit" /> {t.user.redFlagTriageBadge}
                      </span>
                    )}
                    {appt.triageMetadata?.recommendedSpecialty && (
                      <div className="small text-info mt-1">
                        {t.user.routePrefix}:{' '}
                        {localizeSpecialty(appt.triageMetadata.recommendedSpecialty, lang)}
                      </div>
                    )}
                    {appt.doctorNote && (
                      <div className="small mt-1 p-2 rounded bg-success bg-opacity-10 border border-success border-opacity-25">
                        <strong>{t.user.doctorNoteLabel}:</strong> {appt.doctorNote}
                      </div>
                    )}
                    {appt.rejectionReason && (
                      <div className="small mt-1 p-2 rounded bg-danger bg-opacity-10 border border-danger border-opacity-25 text-danger">
                        <strong>{t.user.rejectionReasonLabel}:</strong> {appt.rejectionReason}
                      </div>
                    )}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        appt.noShowRisk?.riskLevel === 'HIGH'
                          ? 'text-bg-danger'
                          : appt.noShowRisk?.riskLevel === 'MEDIUM'
                          ? 'text-bg-warning'
                          : 'text-bg-success'
                      }`}
                    >
                      {localizeRiskLevel(appt.noShowRisk?.riskLevel || 'LOW', lang)} (
                      {Math.round((appt.noShowRisk?.probability || 0) * 100)}%)
                    </span>
                  </td>
                  <td>
                    <div className="d-flex flex-column align-items-start gap-2">
                      <span className={`badge ${statusBadgeClass(appt.status)}`}>
                        {localizeStatus(appt.status, lang)}
                      </span>
                      {appt.status === 'completed' && !appt.isReviewed && (
                        <button
                          type="button"
                          className="btn btn-sm btn-warning text-dark fw-semibold d-inline-flex align-items-center gap-1"
                          onClick={() => setRatingAppt(appt)}
                        >
                          <StarIcon fontSize="inherit" />
                          <span>{t.user.rateDoctor}</span>
                        </button>
                      )}
                      {appt.status === 'completed' && appt.isReviewed && (
                        <span className="badge border border-success text-success bg-transparent d-inline-flex align-items-center gap-1">
                          <CheckCircleIcon fontSize="inherit" />
                          <span>{t.user.reviewedBadge}</span>
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RateDoctorModal
        appointment={ratingAppt}
        onClose={() => setRatingAppt(null)}
        onSubmitted={() => {
          setFeedback(t.rating.submitSuccess);
          fetchApps();
        }}
      />

      <DoctorRatingModal
        doctorId={viewingDoctorId}
        onClose={() => setViewingDoctorId(null)}
      />
    </div>
  );
};

export default UserAppointments;
