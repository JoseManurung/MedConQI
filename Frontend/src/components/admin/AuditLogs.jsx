import React, { useEffect, useState } from 'react';
import PolicyIcon from '@mui/icons-material/Policy';
import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import { usePreferences } from '../../context/PreferencesContext';
import {
  formatDateTimePref,
  localizeAuditAction,
  localizeAuditDetails,
} from '../../utils/formatters';
import { normalizeLegacyDisplay } from '../../utils/titleGuard';

const AuditLogs = () => {
  const { lang, t } = useLanguage();
  const { timeFormat } = usePreferences();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await api.get('/api/admin/audit-logs');
        if (res.data?.success) {
          setLogs(res.data.data || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, []);

  const badgeForAction = (action) => {
    if (action === 'DOWNLOAD_RAW_DOCUMENT' || action === 'REJECT_APPOINTMENT') {
      return 'text-bg-danger';
    }
    if (action === 'VIEW_FHIR_SUMMARY') return 'text-bg-info text-dark';
    return 'text-bg-success';
  };

  return (
    <div className="container py-4">
      <div className="d-flex align-items-center gap-2 mb-3">
        <PolicyIcon className="text-warning" />
        <h3 className="fw-bold mb-0">{t.admin.auditLogsTitle}</h3>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" />
        </div>
      ) : logs.length === 0 ? (
        <div className="med-card p-5 text-center med-muted">{t.common.noData}</div>
      ) : (
        <div className="med-card p-3 table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>{t.admin.actor}</th>
                <th>{t.admin.action}</th>
                <th>{t.admin.targetAppt}</th>
                <th>{t.admin.details}</th>
                <th>{t.admin.timestamp}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id}>
                  <td>
                    <div className="fw-semibold">
                      {normalizeLegacyDisplay(log.actorUserId?.fullName) || 'Unknown User'}
                    </div>
                    <div className="small med-muted">
                      {normalizeLegacyDisplay(log.actorUserId?.email)}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${badgeForAction(log.action)}`}>
                      {localizeAuditAction(log.action, lang)}
                    </span>
                  </td>
                  <td className="small">
                    <div>
                      {normalizeLegacyDisplay(log.targetAppointmentId?.userInfo?.fullName) || t.admin.colPatient} &rarr;{' '}
                      {normalizeLegacyDisplay(log.targetAppointmentId?.doctorInfo?.fullName) || t.admin.colDoctor}
                    </div>
                    <div className="med-muted">{log.targetAppointmentId?._id}</div>
                  </td>
                  <td className="small">
                    {normalizeLegacyDisplay(localizeAuditDetails(log.action, log.details, lang))}
                  </td>
                  <td className="small med-muted">
                    {formatDateTimePref(log.timestamp, timeFormat, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AuditLogs;
