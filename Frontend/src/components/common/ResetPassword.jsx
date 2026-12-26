import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import LockResetIcon from '@mui/icons-material/LockReset';

import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import { localizeAuthError } from '../../utils/formatters';
import { evaluatePasswordPolicy } from '../../utils/passwordPolicy';
import PasswordInput from './PasswordInput';

const ResetPassword = () => {
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', text: '' });

    if (newPassword !== confirmPassword) {
      setStatus({ type: 'danger', text: t.auth.passwordMismatch });
      return;
    }

    const policy = evaluatePasswordPolicy(newPassword);
    if (!policy.valid) {
      setStatus({ type: 'danger', text: t.passwordPolicy.weakError });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/user/reset-password', {
        token: token.trim(),
        newPassword,
        confirmPassword,
      });
      if (res.data?.success) {
        setStatus({ type: 'success', text: res.data.message });
        setTimeout(() => navigate('/login'), 1300);
      }
    } catch (err) {
      setStatus({
        type: 'danger',
        text: localizeAuthError(err, lang, 'Password reset failed'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-5">
          <div className="med-card p-4 p-md-5">
            <div className="d-flex align-items-center gap-2 mb-3">
              <LockResetIcon className="text-info" />
              <h3 className="fw-bold mb-0">{t.auth.resetPasswordTitle}</h3>
            </div>

            {status.text && (
              <div className={`alert alert-${status.type} py-2 small`}>{status.text}</div>
            )}

            <form onSubmit={handleSubmit} className="d-grid gap-3">
              <div>
                <label className="form-label small fw-semibold">{t.auth.resetTokenLabel}</label>
                <input
                  type="text"
                  className="form-control"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                />
              </div>

              <PasswordInput
                label={t.auth.newPassword}
                name="newPassword"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                showChecklist
              />

              <PasswordInput
                label={t.auth.confirmPassword}
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />

              <button
                type="submit"
                className="btn btn-info text-dark fw-semibold py-2"
                disabled={submitting}
              >
                {submitting ? t.common.loading : t.auth.submitResetBtn}
              </button>
            </form>

            <div className="text-center mt-4">
              <Link to="/login" className="small text-info fw-semibold">
                {t.auth.backToLogin}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
