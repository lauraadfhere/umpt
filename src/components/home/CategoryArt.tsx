/** Distinct geometric artwork for each category card (home carousel + /categories grid). */

type Props = { categoryKey: string; /** Card background color, used to mask overlapping shapes. */ color: string; className?: string };

export function CategoryArt({ categoryKey, color, className = "" }: Props) {
  const common = `fill-none stroke-current ${className}`;
  const dot = "fill-current stroke-none";

  switch (categoryKey) {
    case "technology":
      return (
        <svg viewBox="0 0 160 160" className={common} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="14" y="22" width="92" height="64" rx="6" />
          <path d="M14 37h92" />
          <circle cx="24" cy="29.5" r="2.6" className={dot} />
          <circle cx="33" cy="29.5" r="2.6" className={dot} />
          <path d="M28 54h30M28 66h20" />
          <rect x="52" y="66" width="96" height="70" rx="6" fill={color} />
          <path d="M52 81h96" />
          <circle cx="62" cy="73.5" r="2.6" className={dot} />
          <path d="M80 96l-12 12 12 12" />
          <path d="M116 96l12 12-12 12" />
          <path d="M104 94L92 124" />
          <path d="M134 126h10" />
        </svg>
      );
    case "entertainment":
      return (
        <svg viewBox="0 0 160 160" className={common} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="16" y="42" width="128" height="76" rx="6" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={`t${i}`} x={26 + i * 19} y={50} width={10} height={7} rx={1.5} className={dot} opacity={0.55} />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={`b${i}`} x={26 + i * 19} y={103} width={10} height={7} rx={1.5} className={dot} opacity={0.55} />
          ))}
          <path d="M70 66v28l26-14z" className={dot} />
          <path d="M122 126l10 10M132 126l-10 10" opacity={0.6} />
        </svg>
      );
    case "science":
      return (
        <svg viewBox="0 0 160 160" className={common} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <ellipse cx="80" cy="80" rx="60" ry="24" />
          <ellipse cx="80" cy="80" rx="60" ry="24" transform="rotate(60 80 80)" />
          <ellipse cx="80" cy="80" rx="60" ry="24" transform="rotate(120 80 80)" />
          <circle cx="80" cy="80" r="8" className={dot} />
          <circle cx="132" cy="50" r="4.5" className={dot} />
          <circle cx="34" cy="106" r="4.5" className={dot} />
          <circle cx="106" cy="126" r="4.5" className={dot} />
          <path d="M140 22v12M134 28h12" opacity={0.6} />
          <path d="M16 128v10M11 133h10" opacity={0.6} />
        </svg>
      );
    case "business":
      return (
        <svg viewBox="0 0 160 160" className={common} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M22 138V22" opacity={0.55} />
          <path d="M22 138h118" opacity={0.55} />
          <rect x="36" y="104" width="17" height="34" />
          <rect x="61" y="86" width="17" height="52" />
          <rect x="86" y="64" width="17" height="74" />
          <rect x="111" y="40" width="17" height="98" />
          <path d="M30 100l32-26 22 12 40-38" />
          <path d="M124 46l-14 3M124 46l-2 16" />
        </svg>
      );
    case "health":
      return (
        <svg viewBox="0 0 160 160" className={common} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M80 128s-46-26-46-62a24 24 0 0 1 46-13 24 24 0 0 1 46 13c0 36-46 62-46 62z" />
          <path d="M30 80h16l9-18 13 36 9-18h20" />
          <path d="M104 80h10l6-12" opacity={0.55} />
          <circle cx="132" cy="40" r="3" className={dot} opacity={0.55} />
          <circle cx="24" cy="118" r="3" className={dot} opacity={0.55} />
        </svg>
      );
    case "education":
      return (
        <svg viewBox="0 0 160 160" className={common} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M18 58L80 32l62 26-62 26z" />
          <path d="M46 70v22c0 8 68 8 68 0V70" />
          <path d="M136 58v30" />
          <circle cx="136" cy="94" r="3.5" className={dot} />
          <rect x="38" y="112" width="84" height="20" rx="3" />
          <path d="M46 122h68" opacity={0.55} />
          <rect x="50" y="136" width="60" height="14" rx="3" opacity={0.7} />
        </svg>
      );
    case "arts":
      return (
        <svg viewBox="0 0 160 160" className={common} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M80 30c30 0 54 22 54 50 0 13-9 21-20 21h-12c-9 0-12 9-7 15 4 5 1 12-7 12-30 0-54-24-54-52 0-26 20-46 46-46z" />
          <circle cx="62" cy="60" r="7" className={dot} opacity={0.8} />
          <circle cx="88" cy="52" r="7" className={dot} opacity={0.8} />
          <circle cx="110" cy="68" r="7" className={dot} opacity={0.8} />
          <circle cx="56" cy="86" r="7" className={dot} opacity={0.8} />
          <path d="M110 124l26-34" />
          <path d="M136 90l5-9c4 2 7 7 4 12l-4 5z" className={dot} />
          <path d="M104 128l-8 8" opacity={0.6} />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 160 160" className={common} strokeWidth="3" aria-hidden>
          <circle cx="80" cy="80" r="46" />
          <circle cx="80" cy="80" r="8" className={dot} />
        </svg>
      );
  }
}
