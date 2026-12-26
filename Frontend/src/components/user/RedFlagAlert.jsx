import React from 'react';
import EmergencyIcon from '@mui/icons-material/Emergency';
import LocalPhoneIcon from '@mui/icons-material/LocalPhone';
import { useLanguage } from '../../context/LanguageContext';

const RedFlagAlert = ({ triageMetadata }) => {
  const { t } = useLanguage();

  if (!triageMetadata?.isRedFlag) {
    return null;
  }

  return (
    <div
      className="alert alert-danger border-2 border-danger shadow-sm p-3 my-2"
      role="alert"
    >
      <div className="d-flex align-items-start gap-3">
        <EmergencyIcon fontSize="large" className="text-danger flex-shrink-0 mt-1" />
        <div className="flex-grow-1">
          <h6 className="alert-heading fw-bold mb-1 d-flex align-items-center gap-2">
            <span>{t.redFlag.title}</span>
          </h6>
          <p className="mb-2 small fw-semibold">{t.redFlag.advisory}</p>
          {Array.isArray(triageMetadata.redFlagReasons) && triageMetadata.redFlagReasons.length > 0 && (
            <div className="small">
              <span className="fw-semibold">{t.redFlag.reasonsLabel}</span>
              <ul className="mb-1 ps-3">
                {triageMetadata.redFlagReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="d-inline-flex align-items-center gap-2 mt-1 px-2 py-1 rounded bg-danger text-white small fw-bold">
            <LocalPhoneIcon fontSize="small" />
            <span>{t.redFlag.hotline}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RedFlagAlert;
