import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import NotificationsIcon from '@mui/icons-material/Notifications';
import SettingsIcon from '@mui/icons-material/Settings';
import LogoutIcon from '@mui/icons-material/Logout';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import Badge from '@mui/material/Badge';

import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import Avatar from './Avatar';

const Navbar = () => {
  const { user, logoutSession } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logoutSession();
    navigate('/login');
  };

  const unreadCount = user?.notification?.length || 0;
  const isActive = (path) => (location.pathname === path ? 'active fw-semibold text-info' : '');

  return (
    <nav className="navbar navbar-expand-lg sticky-top med-navbar px-3 py-2">
      <div className="container-fluid">
        {/* Top-Left Brand Logo: Always navigates back to Home (/) */}
        <Link
          to="/"
          className="navbar-brand d-flex align-items-center gap-2 me-4 text-decoration-none"
          aria-label="MedConQI Home"
        >
          <span
            className="d-inline-flex align-items-center justify-content-center rounded-3 p-1"
            style={{
              background: 'linear-gradient(135deg, #0ea5e9, #14b8a6)',
              color: '#fff',
            }}
          >
            <LocalHospitalIcon fontSize="small" />
          </span>
          <span className="brand-wordmark fs-4">MedConQI</span>
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#medconqiNavbar"
          aria-controls="medconqiNavbar"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="medconqiNavbar">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0 gap-lg-1">
            <li className="nav-item">
              <Link className={`nav-link ${isActive('/')}`} to="/">
                {t.nav.home}
              </Link>
            </li>

            {/* Patient Navigation */}
            {user && user.type === 'user' && !user.isdoctor && (
              <>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/user/home')}`} to="/user/home">
                    {t.nav.userPortal}
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/user/doctors')}`} to="/user/doctors">
                    {t.nav.findDoctors}
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/user/appointments')}`} to="/user/appointments">
                    {t.nav.myAppointments}
                  </Link>
                </li>
              </>
            )}

            {user && user.isdoctor && (
              <>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/doctor/home')}`} to="/doctor/home">
                    {t.nav.doctorPortal}
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/doctor/appointments')}`} to="/doctor/appointments">
                    {t.nav.doctorQueue}
                  </Link>
                </li>
              </>
            )}

            {user && user.type === 'admin' && (
              <>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/admin/home')}`} to="/admin/home">
                    {t.nav.adminDashboard}
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/admin/doctors')}`} to="/admin/doctors">
                    {t.nav.adminDoctors}
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/admin/users')}`} to="/admin/users">
                    {t.nav.adminUsers}
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/admin/appointments')}`} to="/admin/appointments">
                    {t.nav.adminAppointments}
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className={`nav-link ${isActive('/admin/audit-logs')}`} to="/admin/audit-logs">
                    {t.nav.auditLogs}
                  </Link>
                </li>
              </>
            )}
          </ul>

          {/* Right Utilities: Consolidated Settings + Notifications + Account Name + Sign Out */}
          <div className="d-flex flex-wrap align-items-center gap-2">
            {user ? (
              <>
                <Link
                  to="/notifications"
                  className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center"
                  title={t.nav.notifications}
                  aria-label={t.nav.notifications}
                >
                  <Badge badgeContent={unreadCount} color="error">
                    <NotificationsIcon fontSize="small" />
                  </Badge>
                </Link>

                <div className="d-none d-xl-inline-flex align-items-center gap-2 px-1">
                  <Avatar
                    photoUrl={user.profilePhoto?.url}
                    gender={user.demographicProfile?.gender}
                    name={user.fullName}
                    size={28}
                  />
                  <span className="small med-muted">{user.fullName}</span>
                </div>

                <Link
                  to="/settings"
                  className={`btn btn-sm d-inline-flex align-items-center gap-1 ${
                    location.pathname === '/settings' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  title={t.nav.settings}
                >
                  <SettingsIcon fontSize="small" />
                  <span>{t.nav.settings}</span>
                </Link>

                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                  onClick={handleLogout}
                >
                  <LogoutIcon fontSize="small" />
                  <span>{t.nav.logout}</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/settings"
                  className={`btn btn-sm d-inline-flex align-items-center gap-1 ${
                    location.pathname === '/settings' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                  title={t.nav.settings}
                >
                  <SettingsIcon fontSize="small" />
                  <span>{t.nav.settings}</span>
                </Link>
                <Link to="/login" className="btn btn-sm btn-outline-info">
                  {t.nav.login}
                </Link>
                <Link to="/register" className="btn btn-sm btn-info text-dark fw-semibold">
                  {t.nav.register}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
