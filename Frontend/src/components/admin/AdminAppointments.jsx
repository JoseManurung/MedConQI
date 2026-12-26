import React, { useEffect, useState } from 'react';
import ScienceIcon from '@mui/icons-material/Science';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import { usePreferences } from '../../context/PreferencesContext';
import {
  formatDateTimePref,
  localizeRiskLevel,
  localizeSpecialty,
  localizeStatus,
} from '../../utils/formatters';
import {
  formatDoctorDisplayName,
  normalizeLegacyDisplay,
} from '../../utils/titleGuard';
import Avatar from '../common/Avatar';
import FhirSummaryCard from '../doctor/FhirSummaryCard';

const AdminAppointments = () => {
  const { lang, t } = useLanguage();
  const { timeFormat } = usePreferences();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFhir, setActiveFhir] = useState(null);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const res = await api.get('/api/admin/getAllAppointments');
        if (res.data?.success) {
          setAppointments(res.data.data || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  const inspectFhir = async (appointmentId) => {
    try {
      const res = await api.get(`/api/admin/appointment/${appointmentId}/fhir`);
      if (res.data?.success) {
        setActiveFhir(res.data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="container py-4">
      <h3 className="fw-bold mb-3">{t.admin.appointmentsTitle}</h3>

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
                <th>{t.admin.colPatient}</th>
                <th>{t.admin.colDoctor}</th>
                <th>{t.admin.colScheduleSlot}</th>
                <th>{t.admin.colTriageRisk}</th>
                <th>{t.common.status}</th>
                <th>FHIR</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((appt) => (
                <tr key={appt._id}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <Avatar
                        gender={appt.userInfo?.gender || appt.userInfo?.demographicProfile?.gender || 'Other'}
                        name={appt.userInfo?.fullName}
                        size={32}
                      />
                      <div>
                        <div className="fw-semibold">{appt.userInfo?.fullName}</div>
                        <div className="small med-muted">
                          {normalizeLegacyDisplay(appt.userInfo?.email)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="fw-semibold">
                      {formatDoctorDisplayName(appt.doctorInfo?.fullName)}
                    </div>
                    <div className="small med-muted">
                      {localizeSpecialty(appt.doctorInfo?.specialization, lang)}
                    </div>
                  </td>
                  <td className="small">
                    <div>{formatDateTimePref(appt.date, timeFormat, lang)}</div>
                    <span className="badge border border-info text-info bg-transparent">
                      {appt.triageMetadata?.estimatedDurationMinutes || 15} {t.common.mins}
                    </span>
                  </td>
                  <td>
                    <div className="d-flex flex-wrap gap-1">
                      {appt.triageMetadata?.isRedFlag && (
                        <span className="badge text-bg-danger d-inline-flex align-items-center gap-1">
                          <WarningAmberIcon fontSize="inherit" /> {t.doctor.redFlagEmergency}
                        </span>
                      )}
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
                    </div>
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
                  <td>
                    <span className="badge text-bg-secondary">
                      {localizeStatus(appt.status, lang)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-info d-inline-flex align-items-center gap-1"
                      onClick={() => inspectFhir(appt._id)}
                    >
                      <ScienceIcon fontSize="inherit" />
                      <span>FHIR</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <FhirSummaryCard fhirData={activeFhir} onClose={() => setActiveFhir(null)} />
    </div>
  );
};

export default AdminAppointments;
