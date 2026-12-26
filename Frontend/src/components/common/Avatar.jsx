import React, { useState } from 'react';
import { resolveAssetUrl } from '../../utils/formatters';

/**
 * Clean gender-aware silhouette SVG avatars:
 * - Male -> male silhouette
 * - Female -> female silhouette
 * - Other -> neutral/non-binary silhouette (never a mystery/question-mark icon)
 */
const GenderSilhouette = ({ gender = 'Other', size = 40 }) => {
  const normalized = String(gender || 'Other');

  if (normalized === 'Male') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-label="Male avatar silhouette"
        className="rounded-circle flex-shrink-0"
      >
        <circle cx="24" cy="24" r="24" fill="#1e3a5f" />
        <circle cx="24" cy="17.5" r="7.5" fill="#93c5fd" />
        <path
          d="M11 40c1.4-7.5 6.8-12 13-12s11.6 4.5 13 12"
          fill="#60a5fa"
        />
        <rect x="19" y="25" width="10" height="4" rx="2" fill="#93c5fd" />
      </svg>
    );
  }

  if (normalized === 'Female') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-label="Female avatar silhouette"
        className="rounded-circle flex-shrink-0"
      >
        <circle cx="24" cy="24" r="24" fill="#3b2645" />
        <path
          d="M15.5 19c0-5.8 3.8-9.5 8.5-9.5s8.5 3.7 8.5 9.5c0 3.2-.6 6.2-1.8 8H17.3c-1.2-1.8-1.8-4.8-1.8-8Z"
          fill="#c084fc"
        />
        <circle cx="24" cy="18" r="6.5" fill="#f0abfc" />
        <path
          d="M12 40c1.5-7 6.5-11.2 12-11.2S34.5 33 36 40"
          fill="#d946ef"
        />
      </svg>
    );
  }

  // Neutral / Non-binary clean geometric silhouette
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-label="Neutral avatar silhouette"
      className="rounded-circle flex-shrink-0"
    >
      <circle cx="24" cy="24" r="24" fill="#134e4a" />
      <circle cx="24" cy="18" r="7" fill="#5eead4" />
      <path
        d="M12 39.5c1.6-6.8 6.4-11 12-11s10.4 4.2 12 11"
        fill="#2dd4bf"
      />
    </svg>
  );
};

const Avatar = ({ photoUrl, gender = 'Other', name = 'User', size = 44, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const resolved = resolveAssetUrl(photoUrl);

  if (resolved && !imgFailed) {
    return (
      <img
        src={resolved}
        alt={name}
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        className={`rounded-circle object-fit-cover flex-shrink-0 border border-info border-opacity-25 ${className}`}
        style={{ width: size, height: size, objectFit: 'cover' }}
      />
    );
  }

  return (
    <span className={`d-inline-flex flex-shrink-0 ${className}`}>
      <GenderSilhouette gender={gender} size={size} />
    </span>
  );
};

export default Avatar;
