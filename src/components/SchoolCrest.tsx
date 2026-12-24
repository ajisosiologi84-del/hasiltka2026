interface SchoolCrestProps {
  className?: string;
  variant?: 'navy' | 'white';
}

export function SchoolCrest({ className = 'w-10 h-10', variant = 'navy' }: SchoolCrestProps) {
  const stroke = variant === 'white' ? '#FFFFFF' : '#0F2744';
  const fillAccent = variant === 'white' ? '#93C5FD' : '#1D4ED8';
  const fillLight = variant === 'white' ? 'rgba(255,255,255,0.12)' : '#E6EDF5';

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24 3L42 10.5V22.5C42 33.4 34.4 42.1 24 45C13.6 42.1 6 33.4 6 22.5V10.5L24 3Z"
        fill={fillLight}
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M14 29C17.2 26.8 20.5 26.8 24 28.5C27.5 26.8 30.8 26.8 34 29V18.5C30.8 16.5 27.5 16.5 24 18.2C20.5 16.5 17.2 16.5 14 18.5V29Z"
        stroke={stroke}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M24 18.2V28.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="24" cy="12.5" r="2.5" fill={fillAccent} />
      <path
        d="M17.5 34.5H30.5"
        stroke={fillAccent}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
