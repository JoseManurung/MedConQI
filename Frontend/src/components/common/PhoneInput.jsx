import React, { useMemo, useState } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Comprehensive global calling-code directory (default: Indonesia +62).
 * Sorted by country name after Indonesia so international users can search or select quickly.
 */
export const COUNTRY_CODES = [
  { iso: 'ID', name: 'Indonesia', code: '+62' },
  { iso: 'AF', name: 'Afghanistan', code: '+93' },
  { iso: 'AL', name: 'Albania', code: '+355' },
  { iso: 'DZ', name: 'Algeria', code: '+213' },
  { iso: 'AR', name: 'Argentina', code: '+54' },
  { iso: 'AM', name: 'Armenia', code: '+374' },
  { iso: 'AU', name: 'Australia', code: '+61' },
  { iso: 'AT', name: 'Austria', code: '+43' },
  { iso: 'AZ', name: 'Azerbaijan', code: '+994' },
  { iso: 'BH', name: 'Bahrain', code: '+973' },
  { iso: 'BD', name: 'Bangladesh', code: '+880' },
  { iso: 'BY', name: 'Belarus', code: '+375' },
  { iso: 'BE', name: 'Belgium', code: '+32' },
  { iso: 'BR', name: 'Brazil', code: '+55' },
  { iso: 'BN', name: 'Brunei', code: '+673' },
  { iso: 'BG', name: 'Bulgaria', code: '+359' },
  { iso: 'KH', name: 'Cambodia', code: '+855' },
  { iso: 'CA', name: 'Canada', code: '+1' },
  { iso: 'CL', name: 'Chile', code: '+56' },
  { iso: 'CN', name: 'China', code: '+86' },
  { iso: 'CO', name: 'Colombia', code: '+57' },
  { iso: 'HR', name: 'Croatia', code: '+385' },
  { iso: 'CY', name: 'Cyprus', code: '+357' },
  { iso: 'CZ', name: 'Czechia', code: '+420' },
  { iso: 'DK', name: 'Denmark', code: '+45' },
  { iso: 'EG', name: 'Egypt', code: '+20' },
  { iso: 'EE', name: 'Estonia', code: '+372' },
  { iso: 'FI', name: 'Finland', code: '+358' },
  { iso: 'FR', name: 'France', code: '+33' },
  { iso: 'GE', name: 'Georgia', code: '+995' },
  { iso: 'DE', name: 'Germany', code: '+49' },
  { iso: 'GH', name: 'Ghana', code: '+233' },
  { iso: 'GR', name: 'Greece', code: '+30' },
  { iso: 'HK', name: 'Hong Kong', code: '+852' },
  { iso: 'HU', name: 'Hungary', code: '+36' },
  { iso: 'IS', name: 'Iceland', code: '+354' },
  { iso: 'IN', name: 'India', code: '+91' },
  { iso: 'IR', name: 'Iran', code: '+98' },
  { iso: 'IQ', name: 'Iraq', code: '+964' },
  { iso: 'IE', name: 'Ireland', code: '+353' },
  { iso: 'IL', name: 'Israel', code: '+972' },
  { iso: 'IT', name: 'Italy', code: '+39' },
  { iso: 'JP', name: 'Japan', code: '+81' },
  { iso: 'JO', name: 'Jordan', code: '+962' },
  { iso: 'KZ', name: 'Kazakhstan', code: '+7' },
  { iso: 'KE', name: 'Kenya', code: '+254' },
  { iso: 'KW', name: 'Kuwait', code: '+965' },
  { iso: 'LA', name: 'Laos', code: '+856' },
  { iso: 'LV', name: 'Latvia', code: '+371' },
  { iso: 'LB', name: 'Lebanon', code: '+961' },
  { iso: 'LT', name: 'Lithuania', code: '+370' },
  { iso: 'LU', name: 'Luxembourg', code: '+352' },
  { iso: 'MY', name: 'Malaysia', code: '+60' },
  { iso: 'MV', name: 'Maldives', code: '+960' },
  { iso: 'MT', name: 'Malta', code: '+356' },
  { iso: 'MX', name: 'Mexico', code: '+52' },
  { iso: 'MN', name: 'Mongolia', code: '+976' },
  { iso: 'MA', name: 'Morocco', code: '+212' },
  { iso: 'MM', name: 'Myanmar', code: '+95' },
  { iso: 'NP', name: 'Nepal', code: '+977' },
  { iso: 'NL', name: 'Netherlands', code: '+31' },
  { iso: 'NZ', name: 'New Zealand', code: '+64' },
  { iso: 'NG', name: 'Nigeria', code: '+234' },
  { iso: 'NO', name: 'Norway', code: '+47' },
  { iso: 'OM', name: 'Oman', code: '+968' },
  { iso: 'PK', name: 'Pakistan', code: '+92' },
  { iso: 'PS', name: 'Palestine', code: '+970' },
  { iso: 'PE', name: 'Peru', code: '+51' },
  { iso: 'PH', name: 'Philippines', code: '+63' },
  { iso: 'PL', name: 'Poland', code: '+48' },
  { iso: 'PT', name: 'Portugal', code: '+351' },
  { iso: 'QA', name: 'Qatar', code: '+974' },
  { iso: 'RO', name: 'Romania', code: '+40' },
  { iso: 'RU', name: 'Russia', code: '+7' },
  { iso: 'SA', name: 'Saudi Arabia', code: '+966' },
  { iso: 'RS', name: 'Serbia', code: '+381' },
  { iso: 'SG', name: 'Singapore', code: '+65' },
  { iso: 'SK', name: 'Slovakia', code: '+421' },
  { iso: 'SI', name: 'Slovenia', code: '+386' },
  { iso: 'ZA', name: 'South Africa', code: '+27' },
  { iso: 'KR', name: 'South Korea', code: '+82' },
  { iso: 'ES', name: 'Spain', code: '+34' },
  { iso: 'LK', name: 'Sri Lanka', code: '+94' },
  { iso: 'SE', name: 'Sweden', code: '+46' },
  { iso: 'CH', name: 'Switzerland', code: '+41' },
  { iso: 'TW', name: 'Taiwan', code: '+886' },
  { iso: 'TH', name: 'Thailand', code: '+66' },
  { iso: 'TL', name: 'Timor-Leste', code: '+670' },
  { iso: 'TR', name: 'Turkey', code: '+90' },
  { iso: 'UA', name: 'Ukraine', code: '+380' },
  { iso: 'AE', name: 'United Arab Emirates', code: '+971' },
  { iso: 'GB', name: 'United Kingdom', code: '+44' },
  { iso: 'US', name: 'United States', code: '+1' },
  { iso: 'UZ', name: 'Uzbekistan', code: '+998' },
  { iso: 'VN', name: 'Vietnam', code: '+84' },
];

export const splitPhoneNumber = (fullPhone = '') => {
  const cleaned = String(fullPhone || '').trim();
  // Match longest calling code first (e.g., +353 before +3)
  const sorted = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
  const matched = sorted.find((c) => cleaned.startsWith(c.code));
  if (matched) {
    return {
      countryCode: matched.code,
      localNumber: cleaned.slice(matched.code.length).replace(/^[\s-]+/, ''),
    };
  }
  return {
    countryCode: '+62',
    localNumber: cleaned.replace(/^0+/, '').replace(/[^\d]/g, ''),
  };
};

export const joinPhoneNumber = (countryCode, localNumber) => {
  const digits = String(localNumber || '').replace(/[^\d]/g, '').replace(/^0+/, '');
  return `${countryCode}${digits}`;
};

const PhoneInput = ({
  countryCode,
  localNumber,
  onCountryCodeChange,
  onLocalNumberChange,
  required = true,
}) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedEntry = useMemo(
    () => COUNTRY_CODES.find((c) => c.code === countryCode) || COUNTRY_CODES[0],
    [countryCode]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRY_CODES;
    return COUNTRY_CODES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso.toLowerCase().includes(q) ||
        c.code.includes(q)
    );
  }, [query]);

  return (
    <div className="position-relative">
      <label className="form-label small fw-semibold">{t.auth.phone}</label>
      <div className="input-group">
        <button
          type="button"
          className="btn btn-outline-secondary dropdown-toggle d-inline-flex align-items-center gap-1"
          style={{ minWidth: 120 }}
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={t.auth.countryCode}
        >
          <span className="small fw-semibold">
            {selectedEntry.iso} {countryCode}
          </span>
        </button>

        <input
          type="tel"
          className="form-control"
          placeholder="81234567890"
          value={localNumber}
          onChange={(e) => onLocalNumberChange(e.target.value)}
          required={required}
        />
      </div>

      {open && (
        <div
          className="med-card position-absolute start-0 mt-1 p-2 shadow-lg"
          style={{ zIndex: 1080, width: 290, maxHeight: 280, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
        >
          <div className="input-group input-group-sm mb-2">
            <span className="input-group-text bg-transparent border-secondary">
              <SearchIcon fontSize="inherit" />
            </span>
            <input
              type="text"
              className="form-control"
              placeholder={t.auth.searchCountryCode}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <div style={{ overflowY: 'auto', maxHeight: 220 }}>
            {filtered.length === 0 ? (
              <div className="small med-muted text-center py-2">{t.common.noData}</div>
            ) : (
              filtered.map((c) => (
                <button
                  key={`${c.iso}-${c.code}`}
                  type="button"
                  className={`dropdown-item rounded px-2 py-1 small d-flex justify-content-between align-items-center ${
                    c.code === countryCode ? 'bg-info bg-opacity-25 fw-semibold' : ''
                  }`}
                  onClick={() => {
                    onCountryCodeChange(c.code);
                    setOpen(false);
                    setQuery('');
                  }}
                >
                  <span>
                    <strong className="me-1">{c.iso}</strong> {c.name}
                  </span>
                  <span className="med-muted">{c.code}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <div className="form-text med-muted" style={{ fontSize: '0.75rem' }}>
        {t.auth.phoneHint}
      </div>
    </div>
  );
};

export default PhoneInput;
