import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PeopleIcon from '@mui/icons-material/People';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import EventNoteIcon from '@mui/icons-material/EventNote';
import PolicyIcon from '@mui/icons-material/Policy';

import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';

const AdminHome = () => {
  const { t } = useLanguage();
  const [stats, setStats] = useState({
    users: 0,
    doctors: 0,
    pendingDoctors: 0,
    appointments: 0,
    auditLogs: 0,
    redFlags: 0,
    highNoShow: 0,
  });

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [uRes, dRes, aRes, lRes] = await Promise.all([
          api.get('/api/admin/getAllUsers'),
          api.get('/api/admin/getAllDoctors'),
          api.get('/api/admin/getAllAppointments'),
          api.get('/api/admin/audit-logs'),
        ]);
        const doctors = dRes.data?.data || [];
        const appts = aRes.data?.data || [];
        setStats({
          users: (uRes.data?.data || []).length,
          doctors: doctors.length,
          pendingDoctors: doctors.filter((d) => d.status === 'pending').length,
          appointments: appts.length,
          auditLogs: (lRes.data?.data || []).length,
          redFlags: appts.filter((a) => a.triageMetadata?.isRedFlag).length,
          highNoShow: appts.filter((a) => a.noShowRisk?.riskLevel === 'HIGH').length,
        });
      } catch (err) {
        console.error(err);
      }
    };
    loadStats();
  }, []);

  return (
    <div className="container py-4">
      <h3 className="fw-bold mb-4">{t.admin.portalTitle}</h3>

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-lg-3">
          <Link to="/admin/users" className="text-decoration-none">
            <div className="med-card med-card-interactive p-3 d-flex align-items-center gap-3">
              <PeopleIcon fontSize="large" className="text-info" />
              <div>
                <div className="small med-muted">{t.nav.adminUsers}</div>
                <div className="fs-4 fw-bold">{stats.users}</div>
              </div>
            </div>
          </Link>
        </div>

        <div className="col-sm-6 col-lg-3">
          <Link to="/admin/doctors" className="text-decoration-none">
            <div className="med-card med-card-interactive p-3 d-flex align-items-center gap-3">
              <LocalHospitalIcon fontSize="large" className="text-success" />
              <div>
                <div className="small med-muted">
                  {t.admin.doctorsCardLabel} ({stats.pendingDoctors} {t.admin.pendingSuffix})
                </div>
                <div className="fs-4 fw-bold">{stats.doctors}</div>
              </div>
            </div>
          </Link>
        </div>

        <div className="col-sm-6 col-lg-3">
          <Link to="/admin/appointments" className="text-decoration-none">
            <div className="med-card med-card-interactive p-3 d-flex align-items-center gap-3">
              <EventNoteIcon fontSize="large" className="text-warning" />
              <div>
                <div className="small med-muted">{t.nav.adminAppointments}</div>
                <div className="fs-4 fw-bold">{stats.appointments}</div>
              </div>
            </div>
          </Link>
        </div>

        <div className="col-sm-6 col-lg-3">
          <Link to="/admin/audit-logs" className="text-decoration-none">
            <div className="med-card med-card-interactive p-3 d-flex align-items-center gap-3">
              <PolicyIcon fontSize="large" className="text-danger" />
              <div>
                <div className="small med-muted">{t.nav.auditLogs}</div>
                <div className="fs-4 fw-bold">{stats.auditLogs}</div>
              </div>
            </div>
          </Link>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-md-6">
          <div className="med-card p-4">
            <h6 className="fw-bold mb-2">{t.admin.safetyTitle}</h6>
            <div className="d-flex justify-content-between py-2 border-bottom border-secondary border-opacity-25">
              <span className="small med-muted">{t.admin.redFlagSignals}</span>
              <span className="badge text-bg-danger">{stats.redFlags}</span>
            </div>
            <div className="d-flex justify-content-between py-2">
              <span className="small med-muted">{t.admin.highNoShowSignals}</span>
              <span className="badge text-bg-warning">{stats.highNoShow}</span>
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="med-card p-4">
            <h6 className="fw-bold mb-2">{t.admin.quickNavTitle}</h6>
            <div className="d-flex flex-wrap gap-2 mt-3">
              <Link to="/admin/doctors" className="btn btn-sm btn-outline-info">
                {t.nav.adminDoctors}
              </Link>
              <Link to="/admin/appointments" className="btn btn-sm btn-outline-info">
                {t.nav.adminAppointments}
              </Link>
              <Link to="/admin/audit-logs" className="btn btn-sm btn-outline-warning">
                {t.nav.auditLogs}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminHome;
