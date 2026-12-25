const NAME = 'Manish';

function Greeting() {
  return (
    <div className="salutation">
      <span className="sr-only">Hello, I’m</span>
      <svg viewBox="0 0 210 58" aria-hidden="true" fill="none" stroke="currentColor"
        strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 22C-1 12 22 2 20 13L9 48M5 35Q18 29 40 26M43 7C37 18 24 56 37 46L46 36" />
        <path d="M45 37C60 33 58 23 51 26C43 29 39 49 52 44C66 39 81 4 73 7C66 9 52 54 68 42C80 33 94 2 86 6C79 9 67 54 82 40L89 32" />
        <path d="M99 27C94 21 83 40 91 42C101 45 106 21 99 27C95 31 101 36 110 29M110 40Q110 44 103 51" />
        <path d="M127 15Q137 11 152 10M143 12L131 41M121 44Q130 40 143 40M159 9L154 18M151 41L157 25L152 38C163 19 169 20 163 37C175 18 179 21 175 32S178 40 187 30" />
        <path stroke="var(--accent)" strokeWidth="2.8" d="M185 16L188 7M192 21L202 13M196 29L206 28" />
      </svg>
    </div>
  );
}

export default function NameReveal() {
  return (
    <>
      <Greeting />
      <h1 className="name-sculpture" aria-label={NAME}>
        {Array.from(NAME, letter => (
          <span key={letter} className="name-letter" aria-hidden="true">
            <span data-letter={letter}>{letter}</span>
          </span>
        ))}
        <svg className="signature" viewBox="0 0 530 44" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ink" x1="0" x2="1" y1="0" y2="0">
              <stop stopColor="#9271fd" />
              <stop offset=".48" stopColor="var(--iris)" />
              <stop offset="1" stopColor="#19bfae" />
            </linearGradient>
          </defs>
          <path pathLength="1" stroke="url(#ink)" strokeWidth="6" strokeLinecap="round"
            d="M7 29 Q139 3 330 8 C496 12 490 18 400 20 Q264 23 187 37 Q385 13 521 29" />
        </svg>
      </h1>
    </>
  );
}
