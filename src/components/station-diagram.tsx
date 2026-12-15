const drawings = {
  delivery: (
    <g stroke="none">
      <ellipse
        cx="81"
        cy="66"
        rx="75"
        ry="2.7"
        fill="var(--tank-outline)"
        opacity=".22"
      />
      <path fill="#344761" d="M6 44h141v13H6z" />
      <path fill="#8498b1" d="M4 44h104v4H4zM55 51h26v7H55z" />
      <path fill="#52677f" d="M24 12V7h13v5m39 0V7h13v5" />
      <path fill="#93a9c3" d="M16 10h78q12 0 12 17T94 44H16Q4 44 4 27t12-17" />
      <rect x="5" y="11" width="100" height="29" rx="12" fill="#d0deed" />
      <path fill="#f6fbff" d="M9 20q2-7 10-7h73q7 0 9 7z" />
      <path fill="#2563dc" d="M4 25h102v7H4z" />
      <path fill="#79c2ff" d="M4 25h102v2H4z" />
      {[19, 54, 89].map((x) => (
        <g key={x}>
          <path d={`M${x} 11v32`} stroke="#607694" strokeWidth="3" />
          <path d={`M${x + 1} 11v31`} stroke="#e3ecfa" strokeWidth="1.5" />
        </g>
      ))}
      <path d="M110 52V18q0-4 4-4h21q5 0 8 5l9 16v17z" fill="#2459c8" />
      <path d="M114 18h22q2 0 4 3l10 16v8h-36z" fill="#468afa" />
      <path d="M119 21h18l8 14h-26z" fill="#172e50" />
      <path d="M121 23h12l-10 10h-2z" fill="#679ac5" />
      <path d="M144 35h-6l-7-14h6z" fill="#324e70" />
      <path d="M118 39h6m23-1h5v5" stroke="#182f56" strokeWidth="2" />
      <path fill="#ffcb66" d="M146 46h6v4h-6z" />
      <path fill="#879db7" d="M141 52h14v5h-14zM109 52h9v5h-9z" />
      <path d="M4 50h4v5H4z" fill="#fa775c" />
      {[20, 42, 94, 130].map((x) => (
        <g key={x}>
          <circle
            cx={x}
            cy="56"
            r="10"
            fill="#19263b"
            stroke="#536681"
            strokeWidth="1.5"
          />
          <circle cx={x} cy="56" r="5.8" fill="#c6d4e5" />
          <circle cx={x} cy="56" r="2.7" fill="#536681" />
        </g>
      ))}
    </g>
  ),
  device: (
    <g stroke="none">
      <ellipse
        cx="79"
        cy="69"
        rx="44"
        ry="3"
        fill="var(--tank-outline)"
        opacity=".24"
      />
      <rect x="46" y="3" width="44" height="65" rx="9" fill="#8298b5" />
      <rect x="46" y="3" width="41" height="65" rx="9" fill="#253b5a" />
      <rect x="50" y="7" width="33" height="56" rx="6" fill="#d6e6f9" />
      <path d="M50 13q0-6 6-6h22L50 44z" fill="#f6fbff" />
      <path d="M60 9h13m-10 50h7" stroke="#344761" strokeWidth="3.5" />
      <circle cx="66.5" cy="34" r="12" fill="#2463dc" />
      <path d="m61 34 4 4 7-8" stroke="white" strokeWidth="3" />
      <path
        d="M98 27h18l-6-6m6 6-6 6m6 11H98l6-6m-6 6 6 6"
        stroke="var(--primary)"
        strokeWidth="4"
      />
    </g>
  ),
  pass: (
    <g stroke="none">
      <rect
        x="37"
        y="10"
        width="83"
        height="54"
        rx="9"
        fill="#173e94"
        transform="rotate(-8 78 37)"
      />
      <rect x="39" y="13" width="84" height="51" rx="8" fill="#8ca5c4" />
      <rect x="39" y="12" width="84" height="49" rx="8" fill="#e1edfa" />
      <path d="M39 20q0-8 8-8h68q8 0 8 8v5H39z" fill="#2866d9" />
      <path d="M47 17h27" stroke="#95ccff" strokeWidth="3" />
      <rect x="84" y="28" width="29" height="29" rx="4" fill="#fff" />
      <path
        fill="#263d60"
        d="M88 32h8v8h-8zm13 0h8v8h-8zM88 45h8v8h-8zm13 0h4v4h-4zm5 5h4v4h-4z"
      />
      <path d="M48 35h24m-24 8h16" stroke="#536b8a" strokeWidth="4" />
      <path d="M48 52h24" stroke="#347ce6" strokeWidth="4" />
    </g>
  ),
  nozzle: (
    <g stroke="none">
      {/* Bent metal spout, insulated collar and the blue valve housing. */}
      <path
        d="M7 35 34 14q4-3 11-2l19 4"
        stroke="#7289a4"
        strokeLinecap="butt"
        strokeWidth="12"
      />
      <path
        d="M5 33 33 12q4-3 11-2l19 4"
        stroke="#d0dfee"
        strokeLinecap="butt"
        strokeWidth="5"
      />
      <path d="m4 30 7 9" stroke="#435871" strokeWidth="4" />
      <path d="m50 6 16 3-4 22-17-4z" fill="#304461" />
      <path d="m54 10-3 14m9-13-3 14" stroke="#8298b6" strokeWidth="3" />
      <path
        d="M72 31 77 47q2 6 10 6h30"
        stroke="var(--tank-outline)"
        strokeWidth="6"
      />
      <path
        d="M90 31q0 12 10 13"
        stroke="var(--text-secondary)"
        strokeWidth="5"
      />
      <path d="M138 57q7 0 14 11" stroke="#516989" strokeWidth="10" />
      <path d="m120 48 19-6 7 16-19 7z" fill="#93abc4" />
      <path d="m132 46 6 14" stroke="#435871" strokeWidth="4" />
      <path
        d="m58 29 5-20q1-6 8-5l35 6q9 1 14 10l16 22-16 12-17-18-40-3q-6 0-5-4"
        fill="#2055c1"
      />
      <path d="M64 24 68 8l37 6q7 1 11 8l12 17-8 5-15-15z" fill="#488fff" />
      <path d="m74 12 23 4" stroke="#a2d6ff" strokeWidth="4" />
      <path d="m104 33 19-8 14 19-18 10z" fill="#273c5c" />
      <path d="m115 34 9 12" stroke="#617c9e" strokeWidth="4" />
    </g>
  ),
  meter: (
    <g stroke="none">
      <ellipse
        cx="79"
        cy="68"
        rx="43"
        ry="3"
        fill="var(--tank-outline)"
        opacity=".22"
      />
      <path
        d="M88 32q9 0 9 9v10q0 10 8 10t8-10V33"
        stroke="#536b89"
        strokeWidth="5"
      />
      <rect x="48" y="5" width="44" height="59" rx="7" fill="#95adc9" />
      <rect x="48" y="5" width="39" height="59" rx="6" fill="#dce9f7" />
      <rect x="53" y="11" width="29" height="16" rx="3" fill="#263f61" />
      <path d="M59 19h17" stroke="#96d5ff" strokeWidth="4" />
      <path d="M48 32h44v31H48z" fill="#1e51b8" />
      <path d="M48 32h39v31H48z" fill="#3379ee" />
      <path d="M67 37q-7 9-7 12a7 7 0 0 0 14 0q0-3-7-12" fill="#f8fbff" />
      <rect x="43" y="61" width="54" height="6" rx="2" fill="#516985" />
      <path d="m98 12 7 5v8" stroke="#95adc9" strokeWidth="5" />
      <path d="M101 21h10l6 15h-9z" fill="#2770ec" />
      <path d="m102 25-3 9h8" stroke="#566f90" strokeWidth="3" />
    </g>
  ),
};
export function StationDiagram({ kind }: { kind: keyof typeof drawings }) {
  return (
    <svg
      aria-hidden="true"
      className={"station-diagram diagram-" + kind}
      width="160"
      height="74"
      viewBox={kind === "pass" ? "32 0 96 74" : "0 0 160 74"}
      stroke="var(--tank-outline)"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
      fill="none"
    >
      {drawings[kind]}
    </svg>
  );
}
