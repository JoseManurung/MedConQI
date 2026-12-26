import React, { useEffect, useState } from 'react';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';

import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  COMPLIMENT_KEYS,
  localizeNationality,
  localizeSpecialty,
} from '../../utils/formatters';
import { formatDoctorDisplayName } from '../../utils/titleGuard';
import Avatar from '../common/Avatar';

const StarRow = ({ value = 0, size = 'small' }) => (
  <span className="d-inline-flex align-items-center text-warning">
    {[1, 2, 3, 4, 5].map((n) =>
      n <= Math.round(value) ? (
        <StarIcon key={n} fontSize={size} />
      ) : (
        <StarBorderIcon key={n} fontSize={size} />
      )
    )}
  </span>
);

const DoctorRatingModal = ({ doctorId, doctorGender, onClose }) => {
  const { lang, t } = useLanguage();
  const [starFilter, setStarFilter] = useState(0); // 0 = All
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setStarFilter(0);
  }, [doctorId]);

  useEffect(() => {
    if (!doctorId) return;
    let active = true;
    const loadReviews = async () => {
      setLoading(true);
      try {
        const params = { lang };
        if (doctorGender) {
          params.doctorGender = doctorGender;
        }
        if (starFilter >= 1 && starFilter <= 5) {
          params.star = starFilter;
        }
        const res = await api.get(`/api/user/doctor/${doctorId}/reviews`, { params });
        if (active && res.data?.success) {
          setData(res.data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadReviews();
    return () => {
      active = false;
    };
  }, [doctorId, doctorGender, starFilter, lang]);

  if (!doctorId) return null;

  const doc = data?.doctor;
  const stats = doc?.ratingStats || {
    average: 0,
    count: 0,
    starCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    complimentCounts: {},
  };
  const reviews = data?.reviews || [];
  const natLabel = localizeNationality(doc?.nationality, lang);

  return (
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
          {/* Standard top-right X close button */}
          <div className="modal-header border-secondary border-opacity-25 flex-shrink-0">
            <h5 className="modal-title fw-bold mb-0">{t.rating.modalTitle}</h5>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label={t.common.close}
            />
          </div>

          <div
            className="modal-body d-grid gap-3"
            style={{ overflowY: 'auto', flex: '1 1 auto' }}
          >
            {/* Doctor Header Summary */}
            {doc && (
              <div className="med-surface p-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
                <div className="d-flex align-items-center gap-3">
                  <Avatar
                    photoUrl={doc.profilePhoto?.url}
                    gender={doc.gender}
                    name={doc.fullName}
                    size={64}
                  />
                  <div>
                    <h6 className="fw-bold mb-0">{formatDoctorDisplayName(doc.fullName)}</h6>
                    <div className="small med-muted">
                      {localizeSpecialty(doc.specialization, lang)}
                      {natLabel ? ` • ${natLabel}` : ''}
                    </div>
                  </div>
                </div>
                <div className="text-end">
                  <div className="d-flex align-items-center justify-content-end gap-1">
                    <span className="fs-3 fw-bold text-warning">
                      {Number(stats.average || 0).toFixed(1)}
                    </span>
                    <span className="med-muted small">/ 5.0</span>
                  </div>
                  <StarRow value={stats.average || 0} size="small" />
                  <div className="small med-muted">
                    ({stats.count || 0}{' '}
                    {stats.count === 1 ? t.rating.reviewWord : t.rating.reviewsWord})
                  </div>
                </div>
              </div>
            )}

            {/* Shopee-style 5 Compliment Attribute Chips with Live Counts */}
            <div>
              <div className="small fw-semibold mb-2">{t.rating.complimentsTitle}</div>
              <div className="d-flex flex-wrap gap-2">
                {COMPLIMENT_KEYS.map((key) => {
                  const count = stats.complimentCounts?.[key] || 0;
                  return (
                    <span
                      key={key}
                      className="badge rounded-pill border border-info text-info bg-transparent px-3 py-2 fw-normal"
                    >
                      {t.rating.compliments[key]} <strong className="ms-1">({count})</strong>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* 1–5 Star Filter Tabs */}
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className={`btn btn-sm ${
                  starFilter === 0 ? 'btn-warning text-dark fw-semibold' : 'btn-outline-secondary'
                }`}
                onClick={() => setStarFilter(0)}
              >
                {t.rating.filterAll} ({stats.count || 0})
              </button>
              {[5, 4, 3, 2, 1].map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`btn btn-sm d-inline-flex align-items-center gap-1 ${
                    starFilter === s ? 'btn-warning text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  onClick={() => setStarFilter(s)}
                >
                  <span>{s}</span>
                  <StarIcon fontSize="inherit" />
                  <span>({stats.starCounts?.[s] || 0})</span>
                </button>
              ))}
            </div>

            {/* Constructive Reviews Feed */}
            {loading ? (
              <div className="text-center py-4">
                <div className="spinner-border spinner-border-sm text-info" />
              </div>
            ) : reviews.length === 0 ? (
              <div className="med-surface p-4 text-center small med-muted">
                {t.rating.noReviewsYet}
              </div>
            ) : (
              <div className="d-grid gap-2">
                {reviews.map((rev) => {
                  return (
                    <div key={rev._id} className="med-surface p-3">
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div className="d-flex align-items-center gap-2">
                          <Avatar
                            photoUrl={rev.isAnonymous ? null : rev.reviewerPhotoUrl}
                            gender={rev.patientGender || 'Other'}
                            name={rev.reviewerDisplayName}
                            size={36}
                          />
                          <div>
                            <div className="small fw-semibold">{rev.reviewerDisplayName}</div>
                            <div className="med-muted" style={{ fontSize: '0.72rem' }}>
                              {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : ''}
                            </div>
                          </div>
                        </div>
                        <StarRow value={rev.rating} size="small" />
                      </div>

                      {Array.isArray(rev.compliments) && rev.compliments.length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          {rev.compliments.map((c) => (
                            <span key={c} className="badge text-bg-success bg-opacity-75">
                              {t.rating.compliments[c] || c}
                            </span>
                          ))}
                        </div>
                      )}

                      {Array.isArray(rev.improvements) && rev.improvements.length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          {rev.improvements.map((imp) => (
                            <span key={imp} className="badge text-bg-warning text-dark">
                              {t.rating.improvements[imp] || imp}
                            </span>
                          ))}
                        </div>
                      )}

                      {rev.comment && (
                        <div>
                          <p className="small mb-1">
                            {rev.translatedComment || rev.comment}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="modal-footer border-secondary border-opacity-25 flex-shrink-0">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {t.common.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DoctorRatingModal;
