const symbols = {
  overview: (
    <>
      <path d="M2.5 9.5 12 5l9.5 4.5H2.5ZM5 10v9m14-9v9M3 19h18" />
      <path d="M10 19v-5h4v5m-2-5v-2" />
    </>
  ),
  deliveries: (
    <>
      <path d="M2.5 14.5V10a3 3 0 0 1 3-3H13a3 3 0 0 1 3 3v4.5H2.5Zm13.5-4h3l2.5 3v4H19m-3 0H9" />
      <path d="M3 14.5v3h2m5-13h2v2.5" />
      <circle cx="7" cy="17.5" r="2" />
      <circle cx="17" cy="17.5" r="2" />
    </>
  ),
  shifts: (
    <>
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4m-2-11h2m-2 4h2m-2 4h1" />
      <circle cx="16" cy="13" r="5.5" />
      <path d="M16 10.5v3l2 1" />
    </>
  ),
  credit: (
    <>
      <path d="M5 4h14v16l-3.5-2-3.5 2-3.5-2L5 20V4Z" />
      <path d="M9.5 8h5m-5 2.5h5M10 8c3.3 0 3.3 4.5 0 4.5l3.5 3" />
    </>
  ),
  operations: (
    <>
      <path d="M7.5 6h5m-5 6h3m-3 6h3" />
      <path d="m3 5.5 1 1 2-2m-3 7 1 1 2-2m-3 7 1 1 2-2" />
      <path d="M17.5 8.5a3.7 3.7 0 0 0-3.2 5.5l-3 3a1.6 1.6 0 0 0 2.2 2.2l3-3a3.7 3.7 0 0 0 5.5-3.2l-2.5 1-2-2 1-2.5Z" />
    </>
  ),
  documents: (
    <>
      <path d="M5 6V4a1 1 0 0 1 1-1h8l4 4v2m-4-6v4h4" />
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M9 14h6m-6 3h4" />
    </>
  ),
  stock: (
    <>
      <path d="M9 6V4h6v2m-8 13v2m10-2v2" />
      <rect x="4" y="6" width="16" height="13" rx="4" />
      <path d="M5 12h14m-3-3h1m-1 6h1" />
    </>
  ),
};

export function StationNavIcon({ name }: { name: keyof typeof symbols }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {symbols[name]}
    </svg>
  );
}
