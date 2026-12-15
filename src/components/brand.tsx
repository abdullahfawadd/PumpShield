export function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M5 5 16 2l11 3v10c0 7-6 12-11 15C11 27 5 22 5 15Zm6 4v12l3 2v-6h5a4 4 0 0 0 0-8Zm3 3h5a1 1 0 0 1 0 2h-5Z"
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
