// Small line icons for the storefront, drawn in the current text colour.
function Svg({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const BrakeIcon = () => (
  <Svg>
    <circle cx="11" cy="12" r="8" />
    <circle cx="11" cy="12" r="2.5" />
    <path d="M17 6.5c3 3 3 8 0 11" />
  </Svg>
);
export const BatteryIcon = () => (
  <Svg>
    <rect x="3" y="7" width="18" height="12" rx="2" />
    <path d="M7 7V5M17 7V5M7 13h3M14 13h3M15.5 11.5v3" />
  </Svg>
);
export const OilIcon = () => (
  <Svg>
    <path d="M12 3c3.5 4.5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.500 6-11z" />
    <path d="M9.500 14.500a2.500 2.500 0 0 0 2.5 2.500" />
  </Svg>
);
export const StarterIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="8.500" />
    <path d="M13 7l-4 6h3l-1 4 4-6h-3z" />
  </Svg>
);
export const DiagnosticIcon = () => (
  <Svg>
    <circle cx="10.500" cy="10.500" r="6.500" />
    <path d="M20 20l-4.7-4.7M7.500 11h2l1-2.500 1.500 4 1-1.500h1" />
  </Svg>
);
export const PathIcon = () => (
  <Svg>
    <path d="M6 21v-6c0-3 6-3 6-7V3M12 8c0 4 6 4 6 7v6" />
  </Svg>
);
export const PinIcon = () => (
  <Svg>
    <path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z" />
    <circle cx="12" cy="10" r="2.500" />
  </Svg>
);
export const PhotoCheckIcon = () => (
  <Svg>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M8.500 12.500l2.500 2.500 4.500-5" />
  </Svg>
);
