import { useId } from 'react';

// Each instance needs its own paint servers while the launcher and panel overlap.
export default function ChatBot() {
  const id = useId();
  const paint = (name: string) => `url(#${id}-${name})`;
  return (
    <svg className="bot" viewBox="0 0 100 100" aria-hidden="true" fill="none">
      <defs>
        <radialGradient id={`${id}-shell`} cx=".42" cy=".24" r=".78">
          <stop stopColor="white" />
          <stop offset=".46" stopColor="#f2eeff" />
          <stop offset=".72" stopColor="#c4baff" />
          <stop offset=".92" stopColor="#8374da" />
          <stop offset="1" stopColor="#c3fff8" />
        </radialGradient>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor="#ccffff" />
          <stop offset=".3" stopColor="#af94ff" />
          <stop offset=".7" stopColor="#5332b3" />
          <stop offset="1" stopColor="#302073" />
        </linearGradient>
        <linearGradient id={`${id}-visor`} x1=".3" y1="0" x2=".55" y2="1">
          <stop stopColor="#443374" />
          <stop offset=".35" stopColor="#170f36" />
          <stop offset=".76" stopColor="#100e2e" />
          <stop offset="1" stopColor="#353883" />
        </linearGradient>
      </defs>
      <g className="bot-head">
        <path d="M50 28L58 12" stroke="#9683ea" strokeWidth="4" />
        <circle cx="59" cy="11" r="6" fill="#41f2dc" stroke="#a9fff5" strokeWidth="1.5" />
        <circle cx="57" cy="9" r="2" fill="white" />
        <rect x="3" y="45" width="94" height="27" rx="11" fill={paint('metal')} />
        <path d="M9 55C9 29 26 20 50 20S91 29 91 55Q91 89 50 89T9 55Z" fill={paint('shell')} stroke="#ffffffa6" strokeWidth="1.2" />
        <path d="M17 45Q23 24 52 24" stroke="white" strokeWidth="3" strokeLinecap="round" />
        <g className="bot-face">
          <rect x="16" y="36" width="68" height="42" rx="20" fill={paint('visor')} stroke={paint('metal')} strokeWidth="2" />
          <path d="M21 52Q22 40 37 39H61Q40 41 21 52Z" fill="#ffffff40" />
          <g className="bot-eyes" fill="#7affed">
            <rect x="31" y="48" width="9" height="17" rx="4.5" />
            <rect x="60" y="48" width="9" height="17" rx="4.5" />
          </g>
          <path d="M46 63Q50 68 54 63" stroke="#a2fffb" strokeWidth="2.7" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}
