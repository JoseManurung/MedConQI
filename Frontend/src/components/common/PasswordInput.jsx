import React, { useState } from 'react';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';

import { useLanguage } from '../../context/LanguageContext';
import { evaluatePasswordPolicy } from '../../utils/passwordPolicy';

const PasswordInput = ({
  label,
  name,
  value,
  onChange,
  placeholder = '',
  required = true,
  showChecklist = false,
  autoComplete = 'current-password',
}) => {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);

  const { checks } = evaluatePasswordPolicy(value);

  const rules = [
    { key: 'minLength', ok: checks.minLength, text: t.passwordPolicy.minLength },
    { key: 'hasUpper', ok: checks.hasUpper, text: t.passwordPolicy.hasUpper },
    { key: 'hasLower', ok: checks.hasLower, text: t.passwordPolicy.hasLower },
    { key: 'hasDigit', ok: checks.hasDigit, text: t.passwordPolicy.hasDigit },
    { key: 'hasSymbol', ok: checks.hasSymbol, text: t.passwordPolicy.hasSymbol },
  ];

  return (
    <div>
      {label && <label className="form-label small fw-semibold">{label}</label>}
      <div className="input-group">
        <input
          type={visible ? 'text' : 'password'}
          name={name}
          className="form-control"
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required={required}
        />
        <button
          type="button"
          className="btn btn-outline-secondary d-inline-flex align-items-center"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? t.passwordPolicy.hide : t.passwordPolicy.show}
          title={visible ? t.passwordPolicy.hide : t.passwordPolicy.show}
        >
          {visible ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
        </button>
      </div>

      {showChecklist && (
        <div className="mt-2 p-2 rounded med-surface" style={{ fontSize: '0.76rem' }}>
          <div className="fw-semibold mb-1 med-muted">{t.passwordPolicy.title}</div>
          <div className="d-grid gap-1">
            {rules.map((r) => (
              <div
                key={r.key}
                className={`d-flex align-items-center gap-1 ${
                  r.ok ? 'text-success' : 'med-muted'
                }`}
              >
                {r.ok ? (
                  <CheckCircleIcon style={{ fontSize: 14 }} />
                ) : (
                  <RadioButtonUncheckedIcon style={{ fontSize: 14 }} />
                )}
                <span>{r.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PasswordInput;
