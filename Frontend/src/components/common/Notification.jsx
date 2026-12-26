import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';

import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { usePreferences } from '../../context/PreferencesContext';
import { formatDateTimePref } from '../../utils/formatters';
import { sanitizeNotificationMessage } from '../../utils/titleGuard';

const Notification = () => {
  const { user, setUser } = useAuth();
  const { lang, t } = useLanguage();
  const { timeFormat } = usePreferences();
  const navigate = useNavigate();
  const [tab, setTab] = useState('unread');

  const handleMarkAllRead = async () => {
    try {
      const res = await api.post('/api/user/get-all-notification');
      if (res.data?.success && res.data?.data) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearAll = async () => {
    try {
      const res = await api.post('/api/user/delete-all-notification');
      if (res.data?.success && res.data?.data) {
        setUser(res.data.data);
        localStorage.setItem('medconqi_user', JSON.stringify(res.data.data));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const list = tab === 'unread' ? user?.notification || [] : user?.seennotification || [];

  return (
    <div className="container py-4">
      <div className="med-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div className="d-flex align-items-center gap-2">
            <NotificationsActiveIcon className="text-info" />
            <h4 className="fw-bold mb-0">{t.nav.notifications}</h4>
          </div>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-sm btn-outline-info" onClick={handleMarkAllRead}>
              {t.common.markAllRead}
            </button>
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={handleClearAll}>
              {t.common.clearAll}
            </button>
          </div>
        </div>

        <ul className="nav nav-pills mb-3 gap-2">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${tab === 'unread' ? 'active bg-info text-dark fw-semibold' : ''}`}
              onClick={() => setTab('unread')}
            >
              {t.common.unread} ({user?.notification?.length || 0})
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${tab === 'seen' ? 'active bg-info text-dark fw-semibold' : ''}`}
              onClick={() => setTab('seen')}
            >
              {t.common.seen} ({user?.seennotification?.length || 0})
            </button>
          </li>
        </ul>

        {list.length === 0 ? (
          <div className="med-surface p-4 text-center med-muted">{t.common.noData}</div>
        ) : (
          <div className="d-grid gap-2">
            {list
              .slice()
              .reverse()
              .map((notif, idx) => (
                <div
                  key={`${notif.type}-${idx}`}
                  className="med-surface p-3 d-flex justify-content-between align-items-center"
                  style={{ cursor: notif.data?.onClickPath ? 'pointer' : 'default' }}
                  onClick={() => notif.data?.onClickPath && navigate(notif.data.onClickPath)}
                >
                  <div>
                    <div className="fw-semibold small">{sanitizeNotificationMessage(notif.message)}</div>
                    {notif.createdAt && (
                      <div className="small med-muted">
                        {formatDateTimePref(notif.createdAt, timeFormat, lang)}
                      </div>
                    )}
                  </div>
                  <span className="badge text-bg-secondary">{notif.type}</span>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Notification;
