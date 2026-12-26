import React from 'react';
import { Link } from 'react-router-dom';
import MedicalInformationIcon from '@mui/icons-material/MedicalInformation';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import PsychologyIcon from '@mui/icons-material/Psychology';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';

import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const PILLAR_ICONS = [
  <MedicalInformationIcon key="fhir" className="text-info" fontSize="large" />,
  <WarningAmberIcon key="triage" className="text-danger" fontSize="large" />,
  <PsychologyIcon key="shap" className="text-success" fontSize="large" />,
  <VerifiedUserIcon key="pdp" className="text-warning" fontSize="large" />,
];

const Home = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const getDashboardRoute = () => {
    if (!user) return '/login';
    if (user.type === 'admin') return '/admin/home';
    if (user.isdoctor) return '/doctor/home';
    return '/user/home';
  };

  return (
    <div className="hero-gradient py-5">
      <div className="container py-4">
        {/* Clean Hero Section (MedConQI Pipeline card intentionally removed) */}
        <div className="row justify-content-center text-center mb-5 py-3">
          <div className="col-lg-9">
            <span className="badge rounded-pill text-bg-info bg-opacity-25 text-info border border-info px-3 py-2 mb-3">
              {t.home.badge}
            </span>
            <h1 className="display-5 fw-bold mb-3">{t.home.heroTitle}</h1>
            <p className="lead med-muted mb-4 mx-auto" style={{ maxWidth: 780 }}>
              {t.home.heroDesc}
            </p>

            <div className="d-flex flex-wrap justify-content-center gap-3">
              {user ? (
                <>
                  <Link
                    to={getDashboardRoute()}
                    className="btn btn-info text-dark fw-semibold btn-lg d-inline-flex align-items-center gap-2"
                  >
                    <span>{t.home.ctaDashboard}</span>
                    <ArrowForwardIcon fontSize="small" />
                  </Link>
                  {user.type === 'user' && !user.isdoctor && (
                    <Link to="/user/doctors" className="btn btn-outline-info btn-lg">
                      {t.home.ctaBook}
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="btn btn-info text-dark fw-semibold btn-lg d-inline-flex align-items-center gap-2"
                  >
                    <span>{t.home.ctaRegister}</span>
                    <ArrowForwardIcon fontSize="small" />
                  </Link>
                  <Link to="/login" className="btn btn-outline-info btn-lg">
                    {t.home.ctaLogin}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        <h3 className="fw-bold mb-4">{t.home.pillarsTitle}</h3>
        <div className="row g-4">
          {t.home.pillars.map((pillar, idx) => (
            <div className="col-md-6 col-lg-3" key={pillar.title}>
              <div className="med-card med-card-interactive h-100 p-4">
                <div className="mb-3">{PILLAR_ICONS[idx]}</div>
                <h5 className="fw-bold mb-2">{pillar.title}</h5>
                <p className="small med-muted mb-0">{pillar.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Home;
