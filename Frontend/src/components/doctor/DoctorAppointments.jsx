import React, { useEffect, useState } from 'react';
import ScienceIcon from '@mui/icons-material/Science';
import DownloadIcon from '@mui/icons-material/Download';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import FamilyRestroomIcon from '@mui/icons-material/FamilyRestroom';

import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import { usePreferences } from '../../context/PreferencesContext';
import {
  formatDateTimePref,
  localizeRiskLevel,
  localizeStatus,
} from '../../utils/formatters';
import Avatar from '../common/Avatar';
import FhirSummaryCard from './FhirSummaryCard';

const DoctorAppointments = () => {
  const { lang, t } = useLanguage();
  const { timeFormat } = usePreferences();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFhir, setActiveFhir] = useState(null);
  const [feedback, setFeedback] = useState('');

  // Two-step Approve / Reject confirmation modal state
  const [decisionModal, setDecisionModal] = useState(null); // { appt, type: 'approved' | 'rejected' }
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);

  const fetchAppointments = async () => {
    try {
      const res = await api.get('/api/doctor/doctor-appointments', {
        params: { lang },
      });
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
    fetchAppointments();
  }, [lang]);

  const openDecisionModal = (appt, type) => {
    setDecisionModal({ appt, type });
    setDecisionNote('');
    setDecisionError('');
  };

  const handleConfirmDecision = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;

    const { appt, type } = decisionModal;
    if (type === 'rejected' && !decisionNote.trim()) {
      setDecisionError(t.doctor.rejectionReasonRequired);
      return;
    }

    setDecisionBusy(true);
    setDecisionError('');
    try {
      const res = await api.post('/api/doctor/update-status', {
        appointmentId: appt._id,
        status: type,
        doctorNote: type === 'approved' ? decisionNote.trim() : '',
        rejectionReason: type === 'rejected' ? decisionNote.trim() : '',
      });
      if (res.data?.success) {
        setFeedback(res.data.message);
        setDecisionModal(null);
        setDecisionNote('');
        fetchAppointments();
      }
    } catch (err) {
      setDecisionError(err.response?.data?.message || 'Status update failed');
    } finally {
      setDecisionBusy(false);
    }
  };

  const handleStatusUpdateQuick = async (appointmentId, status) => {
    setFeedback('');
    try {
      const res = await api.post('/api/doctor/update-status', {
        appointmentId,
        status,
      });
      if (res.data?.success) {
        setFeedback(res.data.message);
        fetchAppointments();
      }
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Status update failed');
    }
  };

  const handleViewFhir = async (appointmentId) => {
    try {
      const res = await api.get(`/api/doctor/appointment/${appointmentId}/fhir`, {
        params: { lang },
      });
      if (res.data?.success) {
        setActiveFhir(res.data.data);
      }
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to load FHIR summary');
    }
  };

  const handleDownloadDocument = async (appt) => {
    try {
      const res = await api.get(`/api/doctor/appointment/${appt._id}/document`, {
        responseType: 'blob',
      });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', appt.document?.originalName || 'lab-report');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to download raw file');
    }
  };

  return (
    <div className="container py-4">
      <h3 className="fw-bold mb-3">{t.doctor.queueTitle}</h3>
      {feedback && <div className="alert alert-info py-2 small">{feedback}</div>}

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
                <th>{t.doctor.patient}</th>
                <th>{t.doctor.schedule}</th>
                <th>{t.doctor.complaint}</th>
                <th>{t.doctor.noshowRisk}</th>
                <th>{t.common.status}</th>
                <th>{t.doctor.actions}</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((appt) => {
                return (
                  <tr key={appt._id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <Avatar
                          gender={appt.userInfo?.gender || appt.userInfo?.demographicProfile?.gender || 'Other'}
                          name={appt.userInfo?.fullName}
                          size={36}
                        />
                        <div>
                          <div className="fw-semibold">{appt.userInfo?.fullName}</div>
                          <div className="small med-muted">{appt.userInfo?.phone}</div>
                        </div>
                      </div>
                      {appt.caregiverProxy?.isProxy && (
                        <span className="badge text-bg-info text-dark mt-1 d-inline-flex align-items-center gap-1">
                          <FamilyRestroomIcon fontSize="inherit" />
                          {appt.caregiverProxy.caregiverName} ({appt.caregiverProxy.relationship})
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="small fw-semibold">
                        {formatDateTimePref(appt.date, timeFormat, lang)}
                      </div>
                      <span className="badge border border-info text-info bg-transparent mt-1">
                        {appt.triageMetadata?.estimatedDurationMinutes || 15} {t.common.mins}
                      </span>
                    </td>
                    <td style={{ maxWidth: 290 }}>
                      <div className="small">
                        {appt.translatedComplaint || appt.patientComplaint || '-'}
                      </div>
                      {appt.triageMetadata?.isRedFlag && (
                        <div>
                          <span className="badge text-bg-danger mt-1 d-inline-flex align-items-center gap-1">
                            <WarningAmberIcon fontSize="inherit" /> {t.doctor.redFlagEmergency}
                          </span>
                        </div>
                      )}
                      {appt.doctorNote && (
                        <div className="small text-success mt-1">
                          <strong>{t.user.doctorNoteLabel}:</strong> {appt.doctorNote}
                        </div>
                      )}
                      {appt.rejectionReason && (
                        <div className="small text-danger mt-1">
                          <strong>{t.user.rejectionReasonLabel}:</strong> {appt.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td style={{ minWidth: 190 }}>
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
                      {appt.noShowRisk?.shapTopFactors?.[0] && (
                        <div className="small med-muted mt-1">
                          SHAP: {appt.noShowRisk.shapTopFactors[0].label} (
                          {appt.noShowRisk.shapTopFactors[0].impact})
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          appt.status === 'waitlist'
                            ? 'text-bg-warning text-dark'
                            : appt.status === 'approved'
                            ? 'text-bg-success'
                            : appt.status === 'rejected'
                            ? 'text-bg-danger'
                            : appt.status === 'completed'
                            ? 'text-bg-primary'
                            : 'text-bg-secondary'
                        }`}
                      >
                        {localizeStatus(appt.status, lang)}
                      </span>
                      {appt.status === 'waitlist' && (
                        <div className="med-muted mt-1" style={{ fontSize: '0.73rem', maxWidth: 185 }}>
                          {t.user.waitlistQueueNote}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-info d-inline-flex align-items-center gap-1"
                          onClick={() => handleViewFhir(appt._id)}
                        >
                          <ScienceIcon fontSize="inherit" />
                          <span>{t.doctor.viewFhir}</span>
                        </button>

                        {appt.document?.filename && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                            onClick={() => handleDownloadDocument(appt)}
                          >
                            <DownloadIcon fontSize="inherit" />
                            <span>{t.doctor.downloadDoc}</span>
                          </button>
                        )}

                        {appt.status === 'waitlist' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-warning text-dark fw-semibold"
                            onClick={() => handleStatusUpdateQuick(appt._id, 'pending')}
                          >
                            {t.user.promoteToPending}
                          </button>
                        )}

                        {(appt.status === 'pending' || appt.status === 'waitlist') && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-success"
                              onClick={() => openDecisionModal(appt, 'approved')}
                            >
                              {t.doctor.approve}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => openDecisionModal(appt, 'rejected')}
                            >
                              {t.doctor.reject}
                            </button>
                          </>
                        )}

                        {appt.status === 'approved' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => handleStatusUpdateQuick(appt._id, 'completed')}
                          >
                            {t.doctor.complete}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Two-Step Approve / Reject Confirmation Modal */}
      {decisionModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(2, 6, 23, 0.78)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content p-2">
              <div className="modal-header border-secondary border-opacity-25">
                <h5 className="modal-title fw-bold">
                  {decisionModal.type === 'approved'
                    ? t.doctor.approveModalTitle
                    : t.doctor.rejectModalTitle}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setDecisionModal(null)}
                />
              </div>

              <form onSubmit={handleConfirmDecision}>
                <div className="modal-body d-grid gap-3">
                  <div className="med-surface p-2 px-3 small">
                    <strong>{decisionModal.appt.userInfo?.fullName}</strong> &bull;{' '}
                    {formatDateTimePref(decisionModal.appt.date, timeFormat, lang)}
                  </div>

                  {decisionError && (
                    <div className="alert alert-danger py-2 small mb-0">{decisionError}</div>
                  )}

                  <div>
                    <label className="form-label small fw-semibold">
                      {decisionModal.type === 'approved' ? (
                        t.doctor.approvalNoteLabel
                      ) : (
                        <>
                          {t.doctor.rejectionReasonLabel}{' '}
                          <span className="text-danger">*</span>
                        </>
                      )}
                    </label>
                    <textarea
                      rows={3}
                      className="form-control"
                      placeholder={
                        decisionModal.type === 'approved'
                          ? t.doctor.approvalNotePlaceholder
                          : t.doctor.rejectionReasonPlaceholder
                      }
                      value={decisionNote}
                      onChange={(e) => {
                        setDecisionNote(e.target.value);
                        if (decisionError) setDecisionError('');
                      }}
                      required={decisionModal.type === 'rejected'}
                    />
                  </div>
                </div>

                <div className="modal-footer border-secondary border-opacity-25">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setDecisionModal(null)}
                    disabled={decisionBusy}
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className={`btn fw-semibold ${
                      decisionModal.type === 'approved' ? 'btn-success' : 'btn-danger'
                    }`}
                    disabled={decisionBusy}
                  >
                    {decisionBusy
                      ? t.common.loading
                      : decisionModal.type === 'approved'
                      ? t.doctor.confirmApproveBtn
                      : t.doctor.confirmRejectBtn}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <FhirSummaryCard fhirData={activeFhir} onClose={() => setActiveFhir(null)} />
    </div>
  );
};

export default DoctorAppointments;
