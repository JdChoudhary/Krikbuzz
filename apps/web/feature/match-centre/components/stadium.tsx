import { memo } from "react";

// Decorative broadcast illustration. The score remains selectable HTML.
export const Stadium = memo(function Stadium() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 680 320"
      preserveAspectRatio="xMaxYMid slice"
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-full"
    >
      <defs>
        <linearGradient id="evening" x2="0" y2="1">
          <stop stopColor="#091a42" />
          <stop offset=".43" stopColor="#315ca1" />
          <stop offset=".63" stopColor="#db8e9e" />
          <stop offset="1" stopColor="#142551" />
        </linearGradient>
        <radialGradient id="lamp">
          <stop stopColor="white" stopOpacity=".98" />
          <stop offset=".18" stopColor="#aedfff" stopOpacity=".65" />
          <stop offset="1" stopColor="#55acff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bat">
          <stop stopColor="#946134" />
          <stop offset=".26" stopColor="#ffecb9" />
          <stop offset=".7" stopColor="#ecb573" />
          <stop offset="1" stopColor="#7b4823" />
        </linearGradient>
        <radialGradient id="leather" cx=".32" cy=".2" r=".85">
          <stop stopColor="#ff9b8c" />
          <stop offset=".42" stopColor="#f53648" />
          <stop offset=".83" stopColor="#9f0b2b" />
          <stop offset="1" stopColor="#43091f" />
        </radialGradient>
        <pattern id="crowd" width="41" height="13" patternUnits="userSpaceOnUse">
          {Array.from({ length: 26 }, (_, i) => (
            <circle
              key={i}
              cx={(i * 17) % 41}
              cy={(i * i * 7 + i) % 13}
              r={i % 4 === 0 ? 1.2 : 0.75}
              fill={["#e2e8ff", "#f5ae75", "#6271c7", "#93c5fd"][i % 4]}
            />
          ))}
        </pattern>
        <pattern id="bulbs" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="2.6" fill="#fff" />
        </pattern>
      </defs>
      <path fill="url(#evening)" d="M0 0H680V320H0Z" />
      {[
        [315, 81, 0.85],
        [595, 46, 1.07],
        [457, 114, 0.56],
      ].map(([x, y, s]) => (
        <g key={x} transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
          <path d="M-3 0L-8 180H8L3 0Z" fill="#1a2c53" />
          <path d="M-31 10L-118 220H110L31 10Z" fill="#c2ebff" opacity=".08" />
          <circle r="96" fill="url(#lamp)" />
          <g transform="rotate(-9) translate(-35 -14)">
            <rect width="70" height="28" fill="url(#bulbs)" />
          </g>
        </g>
      ))}
      <path d="M0 130Q375 237 680 105V320H0Z" fill="#081b3c" />
      {[0, 27, 54].map((n) => (
        <g key={n} transform={"translate(0 " + n + ")"}>
          <path d="M0 130Q375 237 680 105v19Q375 256 0 149Z" fill="url(#crowd)" opacity=".75" />
          <path d="M0 130Q375 237 680 105" stroke="#9dd9ff" strokeWidth="2" fill="none" />
        </g>
      ))}
      <path d="M0 200Q350 298 680 190V320H0Z" fill="#08745f" stroke="#c8f9bc" strokeWidth="3" />
      <path
        d="M0 214Q350 312 680 204M0 240Q350 345 680 231M0 272Q350 383 680 258"
        stroke="#41b77b"
        strokeWidth="14"
        opacity=".6"
        fill="none"
      />
      <path d="M210 320L442 244H511L680 320Z" fill="#cea46a" />
      <path d="M330 282H600" stroke="white" strokeWidth="3" />
      <ellipse cx="538" cy="295" rx="120" ry="10" fill="#101536" opacity=".4" />
      {[462, 487, 512].map((x) => (
        <g key={x} transform={"translate(" + x + " 0)"}>
          <rect x="-6" y="102" width="12" height="185" rx="3" fill="url(#bat)" />
          <rect x="-6" y="130" width="12" height="75" fill="#0b427f" />
          <path d="M-6 137h12m-12 60h12" stroke="#cbff57" strokeWidth="3" />
        </g>
      ))}
      <path d="M458 100H486M489 100H516" stroke="#ffe3aa" strokeWidth="6" strokeLinecap="round" />
      <g transform="translate(555 252) rotate(32)">
        <circle r="45" fill="url(#leather)" />
        {[-6, -3, 3, 6].map((n) => (
          <path
            key={n}
            d={"M" + n + " -44 Q" + (n + 30) + " 0 " + n + " 44"}
            stroke="#ffebc7"
            strokeWidth="1.65"
            strokeDasharray="3 2"
            fill="none"
          />
        ))}
      </g>
    </svg>
  );
});
