/**
 * Clean local cricket ground, stumps, bat & ball SVG illustration
 * for the empty Recent Matches state and cricket-themed visual accents.
 */
export function CricketGroundIllustration({ className = 'w-44 h-36' }) {
  return (
    <svg
      viewBox="0 0 260 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Grass Oval */}
      <ellipse cx="130" cy="142" rx="116" ry="26" fill="url(#turfGrad)" opacity="0.95" />
      <ellipse cx="130" cy="142" rx="92" ry="18" stroke="#bbf7d0" strokeWidth="1.5" strokeDasharray="5 4" opacity="0.7" />
      {/* Pitch Strip */}
      <rect x="106" y="128" width="48" height="28" rx="4" fill="#fef3c7" opacity="0.85" />
      <line x1="112" y1="133" x2="148" y2="133" stroke="#ffffff" strokeWidth="1.5" />
      <line x1="112" y1="151" x2="148" y2="151" stroke="#ffffff" strokeWidth="1.5" />

      {/* Three Wooden Stumps */}
      <rect x="117" y="64" width="5" height="68" rx="2.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
      <rect x="127.5" y="64" width="5" height="68" rx="2.5" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" />
      <rect x="138" y="64" width="5" height="68" rx="2.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />

      {/* Bails */}
      <rect x="116" y="59" width="13" height="4.5" rx="2" fill="#fde68a" stroke="#b45309" strokeWidth="1" />
      <rect x="131" y="59" width="13" height="4.5" rx="2" fill="#fde68a" stroke="#b45309" strokeWidth="1" />

      {/* Leaning Cricket Bat */}
      <g transform="rotate(-24 85 110)">
        <rect x="78" y="42" width="6" height="28" rx="3" fill="#065f46" />
        <rect x="71" y="68" width="20" height="58" rx="5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
        <line x1="81" y1="70" x2="81" y2="122" stroke="#f59e0b" strokeWidth="1.2" opacity="0.65" />
      </g>

      {/* Leather Cricket Ball */}
      <circle cx="176" cy="116" r="14" fill="url(#ballGrad)" stroke="#7f1d1d" strokeWidth="1.2" />
      <path d="M166 107 Q176 117 186 107" stroke="#ffffff" strokeWidth="1.6" strokeDasharray="2.5 2" strokeLinecap="round" />
      <path d="M165 111 Q176 121 187 111" stroke="#f8fafc" strokeWidth="1.6" strokeDasharray="2.5 2" strokeLinecap="round" />

      {/* Sparkle accents */}
      <circle cx="56" cy="46" r="3" fill="#34d399" opacity="0.7" />
      <circle cx="204" cy="52" r="4" fill="#10b981" opacity="0.55" />
      <circle cx="188" cy="34" r="2.2" fill="#fbbf24" opacity="0.8" />

      <defs>
        <linearGradient id="turfGrad" x1="14" y1="142" x2="246" y2="142" gradientUnits="userSpaceOnUse">
          <stop stopColor="#059669" />
          <stop offset="0.5" stopColor="#10b981" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <radialGradient id="ballGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="70%" stopColor="#b91c1c" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/**
 * Cricket Stumps icon (matches Lucide stroke style) for KPI card & wickets stats.
 */
export function StumpsIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M7 21V6" />
      <path d="M12 21V6" />
      <path d="M17 21V6" />
      <path d="M6 5h5" />
      <path d="M13 5h5" />
      <path d="M4 21h16" />
    </svg>
  );
}
