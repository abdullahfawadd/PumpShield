export function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14c0 5-4.8 8.6-8 10-3.2-1.4-8-5-8-10V5Zm4 2v6h8V7H8Z"
      />
      <path
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19 15h2a2 2 0 0 1 2 2v4a2.5 2.5 0 0 0 5 0V12l-4-5m1 2v4l3 2"
      />
    </svg>
  );
}
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`brand ${compact ? "brand-compact" : ""}`}
      aria-label="PumpShield"
      role="img"
    >
      <span className="brand-mark">
        <BrandMark />
      </span>
      {!compact && <span className="brand-name">PumpShield</span>}
    </span>
  );
}
