export function Puppy({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="shrink-0"
    >
      <g
        stroke="#232337"
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M31 20Q8 6 4 54Q3 72 21 63L39 35M69 20Q92 6 96 54Q97 72 79 63L61 35"
          fill="#282836"
        />
        <path
          d="M20 44C16 1 84 0 80 44C99 78 70 87 50 86S1 79 20 44Z"
          fill="#fffdf6"
        />
        <path
          d="M58 15Q81 21 79 45C74 65 48 56 55 37Q59 25 58 15"
          fill="#282836"
          stroke="none"
        />
        <path d="M42 68Q50 89 58 68" fill="#fb7869" />
        <path d="M36 65Q43 74 50 65Q57 74 64 65" fill="none" />
        <path d="M45 57Q50 55 55 57L50 62Z" fill="#232337" />
      </g>
      <ellipse cx="34" cy="44" rx="3.7" ry="5" />
      <ellipse cx="66" cy="44" rx="3.7" ry="5" fill="white" />
      <path
        d="M23 58h8m38 0h8"
        stroke="#ffad98"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
const covers: Record<string, string[]> = {
  'js-basic': ['#ffe067', '#fff8ca', 'JS'],
  'python-first': ['#a9d4f5', '#fff4b8', 'Py'],
  'nonfiction-k': ['#eeb7bc', '#fff5da', '가'],
  'fraction-5': ['#ffb589', '#ffefbb', '½'],
  'integer-m1': ['#c1b6f8', '#f0eaff', '±'],
  'matter-m2': ['#99dbc4', '#fff8cf', 'H₂O'],
  'tense-basic': ['#bcd9fe', '#ffe1db', 'Aa'],
};
export function Cover({ id }: { id: string }) {
  const [bg, paper, symbol] = covers[id] ?? ['#c7decc', '#fff9df', '∑'];
  return (
    <svg
      viewBox="0 0 320 184"
      className="block w-full transition-transform duration-500 motion-safe:group-hover:scale-105"
      style={{ background: bg }}
      aria-hidden
    >
      <g stroke="#272538" strokeWidth="2.5" strokeLinejoin="round">
        <g transform="rotate(-10 160 95)">
          <rect x="89" y="31" width="146" height="132" rx="9" fill="#282536" />
          <rect x="83" y="25" width="146" height="131" rx="9" fill="white" />
          <path d="M105 149H226M105 143H226" />
          <rect x="83" y="19" width="146" height="118" rx="8" fill={paper} />
          <path d="M103 20V136" />
          <path d="M196 138v31l10-8 10 8v-31" fill="#ce425c" />
          <text
            x="164"
            y="100"
            fontFamily="Georgia,serif"
            fontWeight="bold"
            textAnchor="middle"
            fontSize={symbol.length > 2 ? 46 : 68}
            stroke="none"
            fill="#272538"
          >
            {symbol}
          </text>
        </g>
        <path
          d="m47 55 5 17 15 5-15 4-5 18-5-18-15-4 15-5zM263 25l4 11 11 4-11 4-4 11-4-11-11-4 11-4z"
          fill="white"
        />
        <g transform="translate(263 98) rotate(27)">
          <rect width="14" height="60" fill="#f86956" />
          <path d="M0 13H14V19H0ZM0 60H14L7 77Z" fill="white" />
        </g>
      </g>
    </svg>
  );
}
export function Studio() {
  return (
    <svg viewBox="0 0 480 286" aria-hidden className="w-full">
      <ellipse cx="241" cy="257" rx="196" ry="12" fill="#e9bb57" />
      <g
        stroke="#252436"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <g data-motion="">
          <g transform="rotate(-5 209 150)">
            <rect
              x="85"
              y="47"
              width="279"
              height="182"
              rx="13"
              fill="#252436"
            />
            <rect
              x="77"
              y="39"
              width="279"
              height="182"
              rx="13"
              fill="#fffdf6"
            />
            <path d="M77 73H356M120 73V220" fill="none" />
            {[95, 109, 123].map((x, i) => (
              <circle
                key={x}
                cx={x}
                cy="56"
                r="4"
                stroke="none"
                fill={['#d94d57', '#ffc740', '#4a9e7b'][i]}
              />
            ))}
            <g strokeWidth="8">
              <path d="M140 100h35m-9 53h68m-94 26h29" stroke="#c33653" />
              <path d="M191 100h82m-107 26h34m50 27h39" stroke="#302d44" />
              <path d="M215 126h69" stroke="#27927b" />
            </g>
            <path d="M47 220h330l-15 16H63Z" fill="#fffdf6" />
          </g>
        </g>
        <g data-motion="">
          <g transform="rotate(9 365 68)">
            <rect
              x="322"
              y="24"
              width="96"
              height="96"
              rx="13"
              fill="#242436"
            />
            <rect
              x="316"
              y="18"
              width="96"
              height="96"
              rx="13"
              fill="#ffda26"
            />
            <text
              x="402"
              y="100"
              fontSize="56"
              textAnchor="end"
              fontWeight="900"
              stroke="none"
              fill="#232436"
            >
              JS
            </text>
          </g>
        </g>
        <g data-motion="">
          <path d="M302 251Q292 177 347 177Q403 177 391 251Z" fill="#fffdf6" />
          <path d="M308 204l37 31 42-31" fill="#c33653" />
          <g transform="translate(260 82) rotate(7 88 88)">
            <Puppy size={172} />
          </g>
          <rect x="234" y="229" width="189" height="26" fill="#d3495d" rx="6" />
          <path d="M247 235H414v14H247Z" fill="#fff" />
          <path
            d="M315 237c-8-26 31-30 31-1Q337 250 315 237Zm50-1c-5-25 32-26 32 0Q387 250 365 236Z"
            fill="#fffdf6"
          />
        </g>
        <path
          d="M39 95l5 18 16 5-16 5-5 18-5-18-16-5 16-5ZM433 140l4 11 11 4-11 4-4 11-4-11-11-4 11-4Z"
          fill="#fff"
        />
      </g>
    </svg>
  );
}
