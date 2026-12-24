import React from "react";

export function LandingOrbit() {
  return (
    <div className="relative flex items-center justify-center w-full max-w-[440px] mx-auto select-none">
      {/* Soft ambient radial violet halo */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full bg-[#8f55ff]/25 blur-3xl"
        aria-hidden="true"
      />
      <svg
        viewBox="0 0 420 320"
        className="relative w-full h-auto drop-shadow-[0_0_40px_rgba(169,139,255,0.22)]"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="lo-starfield"
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="3" cy="3" r="0.85" fill="#c7b0ff" opacity="0.32" />
          </pattern>
          <radialGradient id="lo-fade">
            <stop stopColor="white" />
            <stop offset="1" stopColor="black" />
          </radialGradient>
          <mask id="lo-dust">
            <ellipse cx="210" cy="160" rx="200" ry="150" fill="url(#lo-fade)" />
          </mask>
          <radialGradient id="lo-sphere" cx="36%" cy="26%" r="76%">
            <stop stopColor="#6540b3" />
            <stop offset="0.58" stopColor="#2f1b5b" />
            <stop offset="1" stopColor="#160f26" />
          </radialGradient>
          <linearGradient id="lo-wire" x1="0" y1="0" x2="0.8" y2="1">
            <stop stopColor="#e2d1ff" />
            <stop offset="1" stopColor="#774bc4" />
          </linearGradient>
        </defs>

        <rect width="420" height="320" fill="url(#lo-starfield)" mask="url(#lo-dust)" />

        <g transform="translate(210 160) rotate(-18)" fill="none">
          {[0, 1, 2].map((i) => (
            <ellipse
              key={i}
              rx={116 + i * 32}
              ry={34 + i * 12}
              stroke="#b088ff"
              strokeWidth={i === 0 ? 1.2 : 1}
              opacity={0.62 - i * 0.14}
              strokeDasharray={i === 2 ? "4 6" : undefined}
            />
          ))}

          <circle
            r="76"
            fill="url(#lo-sphere)"
            stroke="#c0a0ff"
            strokeWidth="1.4"
          />

          <g stroke="url(#lo-wire)" strokeWidth="1" opacity="0.8">
            {[24, 46, 64].map((rx) => (
              <ellipse key={rx} rx={rx} ry="76" />
            ))}
            <path d="M0-76v152M-76 0H76M-66-38q66 30 132 0m-132 76q66-30 132 0M-42-63q42 16 84 0m-84 126q42-16 84 0" />
          </g>

          {/* Front arc highlight */}
          <path
            d="M-116 0C-116 18 -64 34 0 34s116-16 116-34M-148 0C-148 25 -82 46 0 46s148-21 148-46"
            stroke="#c8adff"
            strokeWidth="1.15"
            opacity="0.72"
          />

          {/* Orbiting moons / nodes */}
          <circle cx="-112" cy="18" r="5" fill="#d8c3ff" />
          <circle cx="122" cy="-28" r="3.8" fill="#75c8ff" />
          <circle cx="170" cy="24" r="3.5" fill="#79d8b9" />
          <circle cx="-158" cy="-20" r="2.8" fill="#f1a3cc" />
        </g>

        {/* Crisp geometric star sparkles */}
        <g stroke="#d5beff" strokeWidth="1.3" strokeLinecap="round" opacity="0.9">
          <path d="M68 62v14m-7-7h14" />
          <path d="M352 74v16m-8-8h16" />
          <path d="M342 238v12m-6-6h12" />
          <path d="M56 230v10m-5-5h10" />
          <path d="M250 28v8m-4-4h8" />
        </g>
        <circle cx="378" cy="160" r="2.2" fill="#a884f4" opacity="0.8" />
        <circle cx="42" cy="142" r="2.2" fill="#a884f4" opacity="0.8" />
      </svg>
    </div>
  );
}
