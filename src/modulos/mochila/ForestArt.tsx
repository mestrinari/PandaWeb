export default function ForestArt() {
  return (
    <svg
      viewBox="0 0 450 230"
      className="mochila-art-svg"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="mochila-grain"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
        >
          <circle
            cx="1"
            cy="2"
            r=".7"
            fill="#f7e6b4"
            opacity=".23"
          />
        </pattern>
        <linearGradient
          id="mochila-bag"
          x2="0%"
          y2="100%"
        >
          <stop stopColor="#e1aa63" />
          <stop
            offset="1"
            stopColor="#af693d"
          />
        </linearGradient>
      </defs>
      <circle
        cx="270"
        cy="112"
        r="92"
        fill="#e5c887"
        opacity=".92"
      />
      <circle
        cx="270"
        cy="112"
        r="92"
        fill="url(#mochila-grain)"
      />
      <path
        d="M0 217q59-68 129-32 40-86 87-56 40-58 114-25 54-23 120 1v125H0Z"
        fill="#668366"
        opacity=".66"
      />
      <path
        d="M0 229q140-59 242-21 108-47 208-15v37H0Z"
        fill="#183d31"
      />
      <g
        fill="none"
        stroke="#9db785"
        strokeWidth="6"
        strokeLinecap="round"
      >
        <path d="m55 214 24-124m4 128 41-96m272 95-25-169m42 173-8-112" />
        <path
          d="m64 165 6 1m2-38 7 1m23 42 7 2m273-60 6-1m1 38 5-2m14 15 6-1"
          stroke="#426a50"
          strokeWidth="3"
        />
      </g>
      <g fill="#abc28a">
        <path d="M76 119q-31 3-43-19 31-1 43 19m1-3q13-25 41-21-10 19-41 21m29 53q-23-1-30-19 22 1 30 19m3-6q14-20 33-13-12 14-33 13m268-74q-26-3-34-25 26 1 34 25m0 1q9-24 31-23-9 21-31 23m34 67q13-25 32-24-9 20-32 24m-9-12q-25-3-34-20 24-2 34 20" />
      </g>
      <ellipse
        cx="264"
        cy="207"
        rx="107"
        ry="13"
        fill="#102f25"
        opacity=".65"
      />
      <g
        transform="rotate(25 309 129)"
        stroke="#573b2e"
        strokeWidth="3"
      >
        <path
          d="M301 121V47h13v74c15-6 21 4 15 17-2 5 15 10 13 25-3 22-58 24-66 2-6-16 14-24 11-30-6-16 5-20 14-14Z"
          fill="#ce8752"
        />
        <path
          d="M300 50v-9q7-7 15 0v12"
          fill="#eed4a2"
        />
        <path
          d="M301 56h13v92h-13z"
          fill="#77513a"
        />
        <circle
          cx="308"
          cy="149"
          r="10"
          fill="#503729"
        />
        <path
          d="M304 52v113m7-113v113"
          stroke="#f2d5a2"
          strokeWidth="1.4"
        />
      </g>
      <g
        stroke="#503e2e"
        strokeWidth="3"
      >
        <path
          d="M202 93q-18 0-26 22l-14 62q-3 22 20 24h116q21-4 17-23l-14-62q-5-25-25-23z"
          fill="url(#mochila-bag)"
        />
        <path
          d="M218 94v-9q0-12 13-12h17q13 0 13 20"
          fill="none"
          strokeWidth="7"
        />
        <path
          d="M182 115q20-28 57-25 42-3 61 25l-9 24q-5 13-18 13h-67q-9 0-14-10z"
          fill="#ebbc79"
        />
        <path
          d="M191 163q0-8 11-8h75q11 0 11 8v27h-97z"
          fill="#c98a52"
        />
        <path
          d="M199 165h81m-86 22h89"
          fill="none"
          stroke="#f0be7c"
          strokeDasharray="3 4"
        />
        <path
          d="M229 132h20v38q-10 8-20 0z"
          fill="#684835"
        />
        <rect
          x="227"
          y="145"
          width="24"
          height="15"
          rx="4"
          fill="#e8d7a4"
        />
      </g>
      <g transform="rotate(-12 202 145)">
        <circle
          cx="202"
          cy="145"
          r="21"
          fill="#f2e7c8"
          stroke="#795838"
          strokeWidth="2"
        />
        <g fill="#3c4435">
          <circle
            cx="193"
            cy="137"
            r="4"
          />
          <circle
            cx="210"
            cy="137"
            r="4"
          />
          <ellipse
            cx="197"
            cy="145"
            rx="2.6"
            ry="4"
          />
          <ellipse
            cx="207"
            cy="145"
            rx="2.6"
            ry="4"
          />
          <path d="M199 151q3 5 7 0z" />
        </g>
      </g>
      <g fill="#ffe7a4">
        <path d="M147 67l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM334 54l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
        <circle
          cx="148"
          cy="112"
          r="2"
        />
        <circle
          cx="346"
          cy="97"
          r="2"
        />
      </g>
    </svg>
  )
}
