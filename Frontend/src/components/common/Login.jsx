import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LoginIcon from '@mui/icons-material/Login';

import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { localizeAuthError } from '../../utils/formatters';
import PasswordInput from './PasswordInput';

const Login = () => {
  const { loginSession } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState('patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Email verification resend helper state
  const [resendInfo, setResendInfo] = useState(null);
  const [resending, setResending] = useState(false);

  // Forgot Password inline flow
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStatus, setForgotStatus] = useState({ type: '', text: '', previewUrl: '', token: '' });
  const [sendingReset, setSendingReset] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setErrorCode('');
    setResendInfo(null);
    setSubmitting(true);
    try {
      const res = await api.post('/api/user/login', { email, password });
      if (res.data?.success) {
        const { token, user } = res.data;
        loginSession(token, user);
        if (user.type === 'admin') {
          navigate('/admin/home');
        } else if (user.isdoctor) {
          navigate('/doctor/home');
        } else {
          navigate('/user/home');
        }
      }
    } catch (err) {
      setErrorCode(err.response?.data?.errorCode || '');
      setError(
        localizeAuthError(err, lang, 'Unable to sign in. Check credentials and server.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email.trim()) return;
    setResending(true);
    try {
      const res = await api.post('/api/user/resend-verification', { email });
      if (res.data?.success) {
        setResendInfo(res.data);
      }
    } catch (err) {
      setError(localizeAuthError(err, lang, 'Failed to resend verification link.'));
    } finally {
      setResending(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setSendingReset(true);
    setForgotStatus({ type: '', text: '', previewUrl: '', token: '' });
    try {
      const res = await api.post('/api/user/forgot-password', { email: forgotEmail });
      if (res.data?.success) {
        setForgotStatus({
          type: 'success',
          text: res.data.message,
          previewUrl: res.data.resetPreviewUrl || '',
          token: res.data.resetToken || '',
        });
      }
    } catch (err) {
      setForgotStatus({
        type: 'danger',
        text: localizeAuthError(err, lang, 'Unable to generate reset link'),
        previewUrl: '',
        token: '',
      });
    } finally {
      setSendingReset(false);
    }
  };

  const fillDemo = (roleKey, demoEmail) => {
    setSelectedRole(roleKey);
    setEmail(demoEmail);
    setPassword('MedConQI@2026');
    setError('');
    setErrorCode('');
    setResendInfo(null);
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-5">
          <div className="med-card p-4 p-md-5">
            <div className="d-flex align-items-center gap-2 mb-2">
              <LoginIcon className="text-info" />
              <h3 className="fw-bold mb-0">{t.auth.loginTitle}</h3>
            </div>
            <p className="small med-muted mb-3">{t.auth.loginSubtitle}</p>

            {/* Normalized Role Selector Tabs: Patient | Doctor | Admin */}
            <div className="btn-group w-100 mb-3" role="group" aria-label={t.auth.selectRole}>
              <button
                type="button"
                className={`btn btn-sm ${
                  selectedRole === 'patient' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                }`}
                onClick={() => setSelectedRole('patient')}
              >
                {t.auth.rolePatient}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  selectedRole === 'doctor' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                }`}
                onClick={() => setSelectedRole('doctor')}
              >
                {t.auth.roleDoctor}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  selectedRole === 'admin' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                }`}
                onClick={() => setSelectedRole('admin')}
              >
                {t.auth.roleAdmin}
              </button>
            </div>

            {error && (
              <div className="alert alert-danger py-2 small">
                <div>{error}</div>
                {errorCode === 'EMAIL_NOT_VERIFIED' && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-light mt-2"
                    onClick={handleResendVerification}
                    disabled={resending}
                  >
                    {resending ? t.common.loading : t.auth.resendVerificationBtn}
                  </button>
                )}
              </div>
            )}

            {resendInfo && (
              <div className="alert alert-info py-2 small">
                <div>{resendInfo.message}</div>
                {resendInfo.verificationToken && (
                  <div className="mt-1">
                    <Link
                      to={`/verify-email?token=${resendInfo.verificationToken}`}
                      className="fw-semibold text-decoration-underline"
                    >
                      {t.auth.verifyNowBtn}
                    </Link>
                  </div>
                )}
              </div>
            )}

            {!showForgot ? (
              <form onSubmit={handleSubmit} className="d-grid gap-3">
                <div>
                  <label className="form-label small fw-semibold">{t.auth.email}</label>
                  <input
                    type="email"
                    className="form-control"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <PasswordInput
                  label={t.auth.password}
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />

                <div className="d-flex justify-content-end">
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-info text-decoration-none"
                    onClick={() => {
                      setForgotEmail(email);
                      setShowForgot(true);
                      setForgotStatus({ type: '', text: '', previewUrl: '', token: '' });
                    }}
                  >
                    {t.auth.forgotPasswordLink}
                  </button>
                </div>

                <button
                  type="submit"
                  className="btn btn-info text-dark fw-semibold py-2"
                  disabled={submitting}
                >
                  {submitting ? t.common.loading : t.auth.signInBtn}
                </button>
              </form>
            ) : (
              <form onSubmit={handleForgotSubmit} className="d-grid gap-3 med-surface p-3">
                <div className="fw-bold">{t.auth.forgotPasswordTitle}</div>
                <div className="small med-muted">{t.auth.forgotPasswordDesc}</div>

                {forgotStatus.text && (
                  <div className={`alert alert-${forgotStatus.type} py-2 small mb-0`}>
                    <div>{forgotStatus.text}</div>
                    {forgotStatus.token && (
                      <div className="mt-2">
                        <Link
                          to={`/reset-password?token=${forgotStatus.token}`}
                          className="btn btn-sm btn-info text-dark fw-semibold"
                        >
                          {t.auth.resetPasswordTitle}
                        </Link>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="form-label small fw-semibold">{t.auth.email}</label>
                  <input
                    type="email"
                    className="form-control"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => setShowForgot(false)}
                  >
                    {t.auth.backToLogin}
                  </button>
                  <button
                    type="submit"
                    className="btn btn-sm btn-info text-dark fw-semibold flex-grow-1"
                    disabled={sendingReset}
                  >
                    {sendingReset ? t.common.loading : t.auth.sendResetBtn}
                  </button>
                </div>
              </form>
            )}

            {/* Quick Demo Accounts: Strictly 3 clean buttons */}
            <div className="mt-4 pt-3 border-top border-secondary border-opacity-25">
              <div className="small med-muted mb-2">{t.auth.demoTitle}</div>
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => fillDemo('patient', 'patient1@medconqi.com')}
                >
                  {t.auth.demoPatient}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => fillDemo('doctor', 'cardio@medconqi.com')}
                >
                  {t.auth.demoDoctor}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => fillDemo('admin', 'admin@medconqi.com')}
                >
                  {t.auth.demoAdmin}
                </button>
              </div>
            </div>

            <div className="text-center small med-muted mt-4">
              {t.auth.noAccount}{' '}
              <Link to="/register" className="text-info fw-semibold">
                {t.nav.register}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
