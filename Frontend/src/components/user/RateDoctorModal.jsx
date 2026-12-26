import React, { useEffect, useState } from 'react';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';

import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  COMPLIMENT_KEYS,
  IMPROVEMENT_KEYS,
  localizeSpecialty,
  maskReviewerName,
} from '../../utils/formatters';
import Avatar from '../common/Avatar';

const RateDoctorModal = ({ appointment, onClose, onSubmitted }) => {
  const { user } = useAuth();
  const { lang, t } = useLanguage();

  const [rating, setRating] = useState(5);
  const [compliments, setCompliments] = useState([]);
  const [improvements, setImprovements] = useState([]);
  const [comment, setComment] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reset all review inputs cleanly whenever opening or switching appointments
  useEffect(() => {
    setRating(5);
    setCompliments([]);
    setImprovements([]);
    setComment('');
    setIsAnonymous(false);
    setError('');
    setSubmitting(false);
  }, [appointment?._id]);

  if (!appointment) return null;

  const toggleItem = (list, setList, key) => {
    setList((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleStarClick = (val) => {
    setRating(val);
    // Strict UX rule: improvement chips only on 1–4 stars; compliments only on 5 stars
    if (val === 5) {
      setImprovements([]);
    } else {
      setCompliments([]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating || rating < 1 || rating > 5) {
      setError(t.rating.selectStarError);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post(`/api/user/appointment/${appointment._id}/review`, {
        rating,
        compliments: rating === 5 ? compliments : [],
        improvements: rating <= 4 ? improvements : [],
        comment,
        isAnonymous,
      });
      if (res.data?.success) {
        onSubmitted?.(res.data.data);
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit rating');
    } finally {
      setSubmitting(false);
    }
  };

  const previewName = isAnonymous ? maskReviewerName(user?.fullName) : user?.fullName;

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.78)', overflowY: 'auto' }}
    >
      <div className="modal-dialog modal-md modal-dialog-scrollable my-3">
        <div
          className="modal-content p-2"
          style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
        >
          <div className="modal-header border-secondary border-opacity-25 flex-shrink-0">
            <div>
              <h5 className="modal-title fw-bold mb-0">{t.rating.rateModalTitle}</h5>
              <div className="small med-muted">
                {appointment.doctorInfo?.fullName} &mdash;{' '}
                {localizeSpecialty(appointment.doctorInfo?.specialization, lang)}
              </div>
            </div>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>

          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}
          >
            <div
              className="modal-body d-grid gap-3"
              style={{ overflowY: 'auto', flex: '1 1 auto' }}
            >
              {error && <div className="alert alert-danger py-2 small mb-0">{error}</div>}

              {/* Interactive 1–5 Star Selector with Tiered Label */}
              <div className="text-center med-surface p-3">
                <div className="d-inline-flex gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className="btn btn-link p-1 text-warning text-decoration-none"
                      onClick={() => handleStarClick(star)}
                      aria-label={`${star} star`}
                    >
                      {star <= rating ? (
                        <StarIcon style={{ fontSize: 38 }} />
                      ) : (
                        <StarBorderIcon style={{ fontSize: 38 }} />
                      )}
                    </button>
                  ))}
                </div>
                <div className="fw-bold text-warning mt-1">
                  {rating}: {t.rating.tiers[rating]}
                </div>
              </div>

              {/* 1–4 Stars: Improvement Chips (NO improvement chips on 5 stars) */}
              {rating <= 4 && (
                <div>
                  <div className="small fw-semibold mb-2">{t.rating.improvementsTitle}</div>
                  <div className="d-flex flex-wrap gap-2">
                    {IMPROVEMENT_KEYS.map((key) => {
                      const active = improvements.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`btn btn-sm rounded-pill ${
                            active ? 'btn-warning text-dark fw-semibold' : 'btn-outline-secondary'
                          }`}
                          onClick={() => toggleItem(improvements, setImprovements, key)}
                        >
                          {t.rating.improvements[key]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5 Stars: Optional Compliment Chips */}
              {rating === 5 && (
                <div>
                  <div className="small fw-semibold mb-2">{t.rating.complimentsPick}</div>
                  <div className="d-flex flex-wrap gap-2">
                    {COMPLIMENT_KEYS.map((key) => {
                      const active = compliments.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`btn btn-sm rounded-pill ${
                            active ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                          }`}
                          onClick={() => toggleItem(compliments, setCompliments, key)}
                        >
                          {t.rating.compliments[key]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Comment Box */}
              <div>
                <label className="form-label small fw-semibold">{t.rating.commentLabel}</label>
                <textarea
                  rows={3}
                  className="form-control"
                  placeholder={t.rating.commentPlaceholder}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={1000}
                />
              </div>

              {/* Anonymous Toggle + Masked Preview */}
              <div className="med-surface p-3">
                <div className="form-check form-switch mb-2">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="anonymousReviewToggle"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                  />
                  <label className="form-check-label small fw-semibold" htmlFor="anonymousReviewToggle">
                    {t.rating.anonymousToggle}
                  </label>
                </div>
                <div className="d-flex align-items-center gap-2 small med-muted">
                  <Avatar
                    photoUrl={isAnonymous ? null : user?.profilePhoto?.url}
                    gender={user?.demographicProfile?.gender || 'Other'}
                    name={previewName}
                    size={28}
                  />
                  <span>
                    {t.rating.anonymousPreview} <strong>{previewName}</strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="modal-footer border-secondary border-opacity-25 flex-shrink-0">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="btn btn-info text-dark fw-semibold"
                disabled={submitting}
              >
                {submitting ? t.common.loading : t.rating.submitRating}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default RateDoctorModal;
