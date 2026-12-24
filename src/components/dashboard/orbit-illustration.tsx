import React from "react";

export function OrbitIllustration() {
  return (
    <svg
      viewBox="0 0 550 235"
      className="pointer-events-none absolute -right-20 -top-4 h-[calc(100%+32px)] w-auto opacity-25 sm:-right-8 sm:opacity-65 xl:right-0 xl:opacity-100"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="studyos-starfield"
          width="26"
          height="26"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M2 2h.01"
            stroke="#b59afa"
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity=".37"
          />
        </pattern>
        <radialGradient id="studyos-fade">
          <stop stopColor="white" />
          <stop offset="1" stopColor="black" />
        </radialGradient>
        <mask id="studyos-dust">
          <ellipse cx="332" cy="119" rx="270" ry="140" fill="url(#studyos-fade)" />
        </mask>
        <radialGradient id="studyos-halo">
          <stop stopColor="#9255ff" stopOpacity=".45" />
          <stop offset="1" stopColor="#9255ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="studyos-sphere" cx="38%" cy="26%" r="76%">
          <stop stopColor="#503091" />
          <stop offset=".62" stopColor="#2b1953" />
          <stop offset="1" stopColor="#171023" />
        </radialGradient>
        <linearGradient id="studyos-wire" x2=".72" y2="1">
          <stop stopColor="#d5beff" />
          <stop offset="1" stopColor="#6d43b2" />
        </linearGradient>
      </defs>
      <ellipse cx="339" cy="120" rx="174" ry="126" fill="url(#studyos-halo)" />
      <rect width="550" height="235" fill="url(#studyos-starfield)" mask="url(#studyos-dust)" />
      <g transform="translate(345 121) rotate(-20)" fill="none">
        {[0, 1, 2].map((i) => (
          <ellipse
            key={i}
            rx={102 + i * 33}
            ry={29 + i * 12}
            stroke="#a477fc"
            opacity={0.57 - i * 0.13}
            strokeDasharray={i === 2 ? "3 5" : undefined}
          />
        ))}
        <circle r="67" fill="url(#studyos-sphere)" stroke="#ae85ff" strokeWidth="1.3" />
        <g stroke="url(#studyos-wire)" opacity=".78">
          {[20, 40, 56].map((rx) => (
            <ellipse key={rx} rx={rx} ry="67" />
          ))}
          <path d="M0-67v134M-67 0H67M-58-33q58 27 116 0m-116 66q58-27 116 0M-36-56q36 14 72 0m-72 112q36-14 72 0" />
        </g>
        <path
          d="M-102 0C-102 16 -56 29 0 29s102-13 102-29M-135 0C-135 23 -75 41 0 41s135-18 135-41"
          stroke="#aa78fa"
          opacity=".6"
        />
        <circle cx="-104" cy="26" r="4" fill="#c7a6ff" />
        <circle cx="112" cy="-22" r="3" fill="#c7a6ff" />
        <circle cx="150" cy="24" r="3" fill="#a67bf5" />
      </g>
      <g stroke="#c9aaff" strokeLinecap="round">
        <path d="M231 47v14m-7-7h14M465 48v18m-9-9h18M459 169v12m-6-6h12M215 173v8m-4-4h8M378 25v8m-4-4h8" />
      </g>
      <circle cx="487" cy="119" r="2" fill="#a884f4" />
      <circle cx="201" cy="104" r="2" fill="#a884f4" />
    </svg>
  );
}
