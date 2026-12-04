import React from 'react';

export const AcademicBannerArt: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <svg
      viewBox="0 0 280 150"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Subtle geometric backdrop circles */}
      <circle cx="140" cy="82" r="64" fill="white" fillOpacity="0.09" />
      <circle cx="140" cy="82" r="46" fill="white" fillOpacity="0.08" />

      {/* Laptop / IT Workstation Silhouette */}
      <rect x="78" y="48" width="124" height="72" rx="10" fill="white" fillOpacity="0.95" />
      <rect x="86" y="56" width="108" height="54" rx="5" fill="#0B3B36" />

      {/* Code & Network Lines Inside Monitor */}
      <rect x="96" y="66" width="38" height="5" rx="2.5" fill="#38BDF8" />
      <rect x="96" y="77" width="62" height="4" rx="2" fill="#2DD4BF" fillOpacity="0.85" />
      <rect x="96" y="86" width="48" height="4" rx="2" fill="#F59E0B" fillOpacity="0.9" />
      <rect x="96" y="95" width="74" height="4" rx="2" fill="white" fillOpacity="0.55" />

      {/* Graduation Cap Emblem */}
      <path d="M140 16L176 30L140 44L104 30L140 16Z" fill="#F59E0B" />
      <path
        d="M118 36V48C118 52 128 56 140 56C152 56 162 52 162 48V36"
        fill="#D97706"
        fillOpacity="0.92"
      />
      <line x1="173" y1="31" x2="173" y2="48" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="173" cy="50" r="3" fill="#FDE68A" />

      {/* Laptop Base */}
      <path d="M62 122H218C221 122 223 126 219 128H61C57 126 59 122 62 122Z" fill="white" fillOpacity="0.92" />

      {/* Side Floating IT Nodes */}
      <rect x="26" y="68" width="36" height="36" rx="10" fill="white" fillOpacity="0.16" stroke="white" strokeOpacity="0.35" />
      <path d="M38 82L33 86L38 90M50 82L55 86L50 90M46 80L42 92" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      <rect x="218" y="68" width="36" height="36" rx="10" fill="white" fillOpacity="0.16" stroke="white" strokeOpacity="0.35" />
      <circle cx="236" cy="86" r="8" stroke="white" strokeWidth="2" />
      <circle cx="236" cy="86" r="2.5" fill="#F59E0B" />
    </svg>
  );
};
