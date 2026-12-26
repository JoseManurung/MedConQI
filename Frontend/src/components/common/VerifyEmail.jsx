import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import MarkEmailReadIcon from '@mui/icons-material/MarkEmailRead';

import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import { localizeAuthError } from '../../utils/formatters';

const VerifyEmail = () => {
  const { lang, t } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [status, setStatus] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  const verifyWithToken = async (tok) => {
    if (!tok.trim()) return;
    setBusy(true);
    setStatus({ type: '', text: '' });
    try {
      const res = await api.post('/api/user/verify-email', { token: tok.trim() });
      if (res.data?.success) {
        setStatus({ type: 'success', text: res.data.message });
      }
    } catch (err) {
      setStatus({
        type: 'danger',
        text: localizeAuthError(err, lang, 'Verification failed'),
      });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialToken) {
      verifyWithToken(initialToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialToken]);

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-5">
          <div className="med-card p-4 p-md-5">
            <div className="d-flex align-items-center gap-2 mb-3">
              <MarkEmailReadIcon className="text-info" />
              <h3 className="fw-bold mb-0">{t.auth.verifyEmailTitle}</h3>
            </div>

            {status.text && (
              <div className={`alert alert-${status.type} py-2 small`}>{status.text}</div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                verifyWithToken(token);
              }}
              className="d-grid gap-3"
            >
              <div>
                <label className="form-label small fw-semibold">Verification Token</label>
                <input
                  type="text"
                  className="form-control"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-info text-dark fw-semibold"
                disabled={busy}
              >
                {busy ? t.common.loading : t.auth.verifyNowBtn}
              </button>
            </form>

            <div className="text-center mt-4">
              <Link to="/login" className="btn btn-sm btn-outline-info">
                {t.auth.backToLogin}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
