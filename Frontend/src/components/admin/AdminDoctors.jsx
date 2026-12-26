import React, { useEffect, useState } from 'react';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import StarIcon from '@mui/icons-material/Star';

import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import { usePreferences } from '../../context/PreferencesContext';
import {
  formatExperience,
  formatShiftRange,
  localizeKeyword,
  localizeNationality,
  localizePracticeDays,
  localizeSpecialty,
  localizeStatus,
} from '../../utils/formatters';
import Avatar from '../common/Avatar';

const AdminDoctors = () => {
  const { lang, t } = useLanguage();
  const { timeFormat } = usePreferences();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const fetchDoctors = async () => {
    try {
      const res = await api.get('/api/admin/getAllDoctors');
      if (res.data?.success) {
        setDoctors(res.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  const handleStatusChange = async (doctorId, status) => {
    setFeedback('');
    try {
      const res = await api.post('/api/admin/changeAccountStatus', {
        doctorId,
        status,
      });
      if (res.data?.success) {
        setFeedback(res.data.message);
        fetchDoctors();
      }
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Status update failed');
    }
  };

  const handleDownloadCredential = async (doc) => {
    try {
      const res = await api.get(`/api/admin/doctor/${doc._id}/credential`, {
        responseType: 'blob',
      });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', doc.credentialDocument?.originalName || 'credential.pdf');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to download credential PDF');
    }
  };

  return (
    <div className="container py-4">
      <h3 className="fw-bold mb-3">{t.admin.doctorsTitle}</h3>
      {feedback && <div className="alert alert-info py-2 small">{feedback}</div>}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" />
        </div>
      ) : doctors.length === 0 ? (
        <div className="med-card p-5 text-center med-muted">{t.common.noData}</div>
      ) : (
        <div className="med-card p-3 table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>{t.admin.colName}</th>
                <th>{t.admin.colSpecialty}</th>
                <th>{t.admin.colKeywords}</th>
                <th>{t.admin.colTimings}</th>
                <th>{t.admin.colRating}</th>
                <th>{t.admin.colCredential}</th>
                <th>{t.common.status}</th>
                <th>{t.admin.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {doctors.map((doc) => (
                <tr key={doc._id}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <Avatar
                        photoUrl={doc.profilePhoto?.url}
                        gender={doc.gender}
                        name={doc.fullName}
                        size={38}
                      />
                      <div>
                        <div className="fw-semibold">{doc.fullName}</div>
                        <div className="small med-muted">
                          {doc.email} &bull; {doc.phone}
                        </div>
                        <div className="small med-muted">
                          {localizeNationality(doc.nationality, lang) || '-'} &bull; {t.common.ageWord}{' '}
                          {doc.age ?? '-'} &bull; {doc.distanceKm ?? '-'} {t.common.kmAway}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div>{localizeSpecialty(doc.specialization, lang)}</div>
                    <div className="small med-muted">
                      {formatExperience(doc.experience, lang)}
                    </div>
                  </td>
                  <td style={{ maxWidth: 220 }}>
                    <div className="d-flex flex-wrap gap-1">
                      {(doc.clinicalKeywords || []).map((kw, i) => (
                        <span key={i} className="badge border border-info text-info bg-transparent">
                          {localizeKeyword(kw, lang)}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="small">
                    <div className="fw-semibold">
                      {localizePracticeDays(doc.practiceDays || 'Mon-Fri', lang)}
                    </div>
                    <div className="med-muted">
                      {formatShiftRange(doc.timings, timeFormat)} ({doc.defaultSlotMinutes || 15}m)
                    </div>
                  </td>
                  <td className="small text-warning fw-semibold">
                    <span className="d-inline-flex align-items-center gap-1">
                      <StarIcon style={{ fontSize: 15 }} />
                      {Number(doc.ratingStats?.average || 0).toFixed(1)} (
                      {doc.ratingStats?.count || 0})
                    </span>
                  </td>
                  <td>
                    {doc.credentialDocument?.filename ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-info d-inline-flex align-items-center gap-1"
                        onClick={() => handleDownloadCredential(doc)}
                      >
                        <PictureAsPdfIcon fontSize="inherit" />
                        <span>{t.admin.downloadCredential}</span>
                      </button>
                    ) : (
                      <span className="small med-muted">{t.admin.noCredential}</span>
                    )}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        doc.status === 'approved'
                          ? 'text-bg-success'
                          : doc.status === 'rejected'
                          ? 'text-bg-danger'
                          : 'text-bg-warning'
                      }`}
                    >
                      {localizeStatus(doc.status, lang)}
                    </span>
                  </td>
                  <td>
                    <div className="d-flex gap-1">
                      {doc.status !== 'approved' && (
                        <button
                          type="button"
                          className="btn btn-sm btn-success"
                          onClick={() => handleStatusChange(doc._id, 'approved')}
                        >
                          {t.admin.approveDoc}
                        </button>
                      )}
                      {doc.status !== 'rejected' && (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => handleStatusChange(doc._id, 'rejected')}
                        >
                          {t.admin.rejectDoc}
                        </button>
                      )}
                    </div>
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

export default AdminDoctors;
