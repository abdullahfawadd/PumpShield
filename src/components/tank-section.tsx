import { useId } from "react";
import { stockLevel } from "@/lib/stock-level";
import type { Tank } from "@/lib/types";

// A volume scale, not a dip-height conversion. The adjacent text carries the reading.
export function TankSection({ tank }: { tank: Tank }) {
  const clip = useId();
  const level = stockLevel(tank.stock, tank.capacity);
  const y = 83 - 60 * (level?.fraction ?? 0);
  return (
    <svg
      className="tank-section"
      data-grade={tank.grade}
      viewBox="0 0 192 100"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clip}>
          <rect x="9" y="23" width="152" height="60" rx="28" />
        </clipPath>
      </defs>
      <ellipse
        cx="85"
        cy="92"
        rx="72"
        ry="3"
        fill="var(--tank-outline)"
        opacity=".2"
      />
      <g stroke="#617895" strokeWidth="2" strokeLinejoin="round" fill="#90a8c4">
        <path d="M42 85v6h22v-6m45 0v6h22v-6M45 20V9h24v11M40 9h34M111 20v-8h14v8" />
        <rect x="5" y="19" width="160" height="68" rx="32" fill="#afc3db" />
      </g>
      <g clipPath={`url(#${clip})`}>
        <rect x="9" y="23" width="152" height="60" fill="var(--tank-shell)" />
        <rect x="9" y={y} height={83 - y} width="152" fill="currentColor" />
        <path d="M9 71h152v12H9z" fill="#142e50" opacity=".15" />
        <path d="M9 27h152v10H9z" fill="white" opacity=".15" />
        <path
          d="M36 20v66M134 20v66"
          stroke="var(--tank-outline)"
          strokeOpacity=".8"
          strokeWidth="4"
        />
        <path
          d="M38 20v66M136 20v66"
          stroke="#e4efff"
          strokeWidth="1.5"
          opacity=".75"
        />
        <path
          d="M43 30h81"
          stroke="white"
          strokeOpacity=".45"
          strokeLinecap="round"
          strokeWidth="3"
        />
      </g>
      <path
        d="M174 23h12m-12 15h6m-6 15h12m-12 15h6m-6 15h12"
        stroke="var(--tank-outline)"
        strokeWidth="2"
      />
      {level && <path d={`M166 ${y}l7 -4v8Z`} fill="currentColor" />}
    </svg>
  );
}
