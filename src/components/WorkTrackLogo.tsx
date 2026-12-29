import React from 'react';

interface WorkTrackLogoProps {
  size?: number;
  className?: string;
}

export const WorkTrackLogo: React.FC<WorkTrackLogoProps> = ({ size = 34, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="wt-glow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#00ff88" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#050807" stopOpacity="0" />
        </radialGradient>
        <filter id="wt-neon" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="0" stdDeviation="1.8" floodColor="#00ff88" floodOpacity="0.65" />
        </filter>
      </defs>

      {/* Pitch-black rounded square badge with Neon Green glowing border */}
      <rect x="2" y="2" width="60" height="60" rx="15" fill="#050807" />
      <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#wt-glow)" />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="14.25"
        stroke="#00ff88"
        strokeWidth="2.2"
        filter="url(#wt-neon)"
      />

      {/* Clock arc framing the WT monogram */}
      <path
        d="M15 21.5C18.5 14.8 25.5 11 33 11C44.5 11 53 19.5 53 31C53 35.8 51.4 40.3 48.5 43.9"
        stroke="#00ff88"
        strokeOpacity="0.45"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Stylized W monogram */}
      <path
        d="M14.5 23L19.2 40.5L24.5 27.5L29.8 40.5L34.5 23"
        stroke="#00ff88"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#wt-neon)"
      />

      {/* Stylized T monogram */}
      <path
        d="M37.5 23.5H49.5M43.5 23.5V40.5"
        stroke="#ffffff"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Clock-checkmark / pulse tick */}
      <path
        d="M27.5 48.5L32.2 52.5L41.5 44"
        stroke="#00ff88"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
