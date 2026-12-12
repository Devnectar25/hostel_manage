// Picture of a hostel: sunset in the light theme, night in the dark theme. Colours are the --s-* values in index.css.
const ROOMS = ['plant', 'bunk', '', 'read', 'curtain', 'read', '', 'curtain', 'bunk', 'plant', 'curtain', 'plant', 'bunk', '', 'read', '', 'read', 'curtain', 'plant', 'bunk'];
const DARK = new Set([2, 6, 11, 15]);
const v = (name) => `var(--s-${name})`;

const INSIDE = {
  plant: <><path d="M22 60v-12h16v12z" fill={v('trim')} /><path d="M30 49c-14-4-14-16-12-20 8 2 12 8 12 14 0-8 4-16 12-18 4 10-2 20-12 24z" fill={v('leaf')} /></>,
  bunk: <path d="M8 18v42h4V48h36v12h4V18h-4v10H12V18zm4 14h36v4H12zm0 8h36v4H12z" fill={v('shape')} />,
  read: <><circle cx="27" cy="28" r="8" fill={v('shape')} /><path d="M12 60c0-16 6-22 15-22s15 6 15 22z" fill={v('shape')} /><path d="M36 46l14-5v14l-14 4z" fill={v('wall')} /></>,
  curtain: <><path d="M0 0h16c0 24-6 42-16 48zM60 0H44c0 24 6 42 16 48z" fill={v('trim')} opacity=".85" /></>,
};

function Window({ x, y, kind, lit, balcony }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-5" y="-5" width="70" height="72" rx="3" fill={v('frame')} /><rect width="60" height="62" fill={lit ? v('lit') : v('glass')} />
      {lit ? INSIDE[kind] : <path d="M0 40L40 0h14L0 54z" fill="#fff" opacity=".14" />}
      <path d="M30 0v62" stroke={v('frame')} strokeWidth="3" />
      {balcony ? <><rect x="-14" y="62" width="88" height="7" fill={v('trim')} /><path d={`M-12 44H72M${Array.from({ length: 9 }, (_, i) => `${-10 + i * 10} 44v20`).join('M')}`} stroke={v('rail')} strokeWidth="2.5" fill="none" /></> : <rect x="-9" y="65" width="78" height="5" fill={v('shade')} />}
    </g>
  );
}
const Tree = ({ x, y, k = 1 }) => <g transform={`translate(${x} ${y}) scale(${k})`}><path d="M-7 0c3-40 2-70 0-104h14c-3 34-2 64 2 104z" fill={v('trunk')} /><path d="M0-236c46-4 74 30 68 62 24 22 10 66-28 66-20 14-58 14-78 0-40 2-54-44-28-66-8-36 22-66 66-62z" fill={v('leaf')} /><path d="M4-236c44-2 70 30 64 62 24 22 10 66-28 66-12 8-28 11-42 10 46-14 58-92 6-138z" fill={v('leaf2')} /></g>;
const Shirt = ({ x, fill, long }) => <path transform={`translate(${x} 236)`} d={long ? 'M0 0h22l2 40H14L11 14 8 40H-2z' : 'M4 0h14l10 8-5 8-4-3v24H3V13l-4 3-5-8z'} fill={fill} />;

/** `view` crops the picture, for example for a banner. */
export function HostelScene({ className, view = '0 0 900 1000', fit = 'xMidYMax slice' }) {
  return (
    <svg viewBox={view} preserveAspectRatio={fit} className={className} aria-hidden>
      <defs>
        <linearGradient id="s-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={v('sky1')} /><stop offset=".55" stopColor={v('sky2')} /><stop offset="1" stopColor={v('sky3')} /></linearGradient>
        <radialGradient id="s-glow"><stop offset="0" stopColor={v('lit')} stopOpacity=".75" /><stop offset="1" stopColor={v('lit')} stopOpacity="0" /></radialGradient>
      </defs>
      <rect y="-400" width="900" height="1300" fill="url(#s-sky)" />
      <g className="scene-day"><circle cx="128" cy="520" r="150" fill="url(#s-glow)" /><circle cx="128" cy="520" r="52" fill="#fff3cf" /><path d="M40 250h120c0-18-20-26-34-18-8-26-48-22-50 4-18-6-36 0-36 14zM690 150h150c0-22-24-30-40-20-10-30-56-28-60 4-22-6-50-2-50 16z" fill="#fff" opacity=".5" /></g>
      <g className="scene-night"><path d="M170 130a52 52 0 1 0 46 78 44 44 0 1 1-46-78z" fill="#fff3cf" /><path d="M60 90h.1M300 60h.1M420 150h.1M90 330h.1M640 90h.1M780 190h.1M840 70h.1M180 400h.1M520 60h.1M850 330h.1M40 210h.1M730 40h.1" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8" /></g>
      <path d="M0 640h60v-70h70v110h50v-150h70v380H0zM770 560h60v60h70v290H760zM640 480h90v420h-90z" fill={v('far')} />
      <path d="M0 760c80-40 150-40 240 0v140H0zM700 780c70-40 130-40 200-10v130H700z" fill={v('far2')} />

      <path d="M700 296l100 40v556H700z" fill={v('side')} />
      {[0, 1, 2, 3].map((f) => [724, 762].map((x, i) => <rect key={`${f}${x}`} x={x} y={352 + f * 105 + i * 10} width="20" height="56" fill={(f + i) % 3 ? v('glass') : v('lit')} />))}
      <path d="M276 232h112v66H276z" fill={v('side')} /><path d="M268 224h128v12H268z" fill={v('trim')} /><path d="M312 250h34v48h-34z" fill={v('glass')} />
      <path d="M420 300v-72M548 300v-72" stroke={v('rail')} strokeWidth="5" /><path d="M420 232q64 12 128 0" stroke={v('rail')} strokeWidth="2" fill="none" />
      <Shirt x={436} fill="#f4c453" /><Shirt x={472} fill={v('frame')} long /><Shirt x={510} fill={v('trim')} />
      <path d="M588 298v-14h72v14" stroke={v('rail')} strokeWidth="5" fill="none" /><path d="M582 284v-64c0-10 84-10 84 0v64z" fill="#22302f" /><path d="M582 238h84M582 256h84M582 272h84" stroke="#3b4f4d" strokeWidth="4" /><path d="M598 214v-8h52v8z" fill="#22302f" />
      <path d="M230 300h470v592H230z" fill={v('wall')} /><path d="M640 300h60v592h-60z" fill={v('shade')} opacity=".45" />
      <path d="M220 292h490v26H220z" fill={v('trim')} /><path d="M220 318h490v6H220z" fill={v('shade')} />
      {[1, 2, 3, 4].map((f) => <rect key={f} x="224" y={318 + f * 105} width="482" height="8" fill={v('shade')} />)}
      {ROOMS.map((kind, i) => <Window key={i} x={258 + (i % 5) * 88} y={345 + Math.floor(i / 5) * 105} kind={kind} lit={!DARK.has(i)} balcony={i % 5 === 1 || i % 5 === 3} />)}

      <rect x="322" y="754" width="286" height="42" rx="4" fill={v('trim')} /><text x="465" y="784" textAnchor="middle" fontSize="30" fontWeight="700" letterSpacing="5" fill={v('frame')}>HOSTEL</text>
      {[250, 560].map((x) => <g key={x} transform={`translate(${x} 812)`}><rect x="-4" y="-4" width="126" height="56" fill={v('frame')} /><rect width="118" height="48" fill={v('lit')} /><path d="M30 0v10M88 0v10" stroke={v('shape')} strokeWidth="2" /><path d="M20 18a10 10 0 0 1 20 0zM78 18a10 10 0 0 1 20 0z" fill={v('trim')} /><path d="M10 38h98v3H10z" fill={v('shape')} /><circle cx="46" cy="29" r="5" fill={v('shape')} /><circle cx="72" cy="29" r="5" fill={v('shape')} /><path d="M38 38c0-5 3-7 8-7s8 2 8 7zM64 38c0-5 3-7 8-7s8 2 8 7z" fill={v('shape')} /><path d="M59 0v48" stroke={v('frame')} strokeWidth="3" /></g>)}
      <path d="M420 818h90v74h-90z" fill={v('frame')} /><path d="M427 825h36v67h-36zM467 825h36v67h-36z" fill={v('lit')} /><path d="M458 856h4v14h-4zM468 856h4v14h-4z" fill={v('trim')} />
      <path d="M406 800h118l14 18H392z" fill={v('trim')} />{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${392 + i * 29.2} 818a14.6 10 0 0 0 29.2 0z`} fill={i % 2 ? v('trim') : v('frame')} />)}
      <path d="M402 884h126v8H402z" fill={v('shade')} />

      <Tree x={128} y={892} k={1.15} /><Tree x={838} y={894} k={1.3} /><Tree x={40} y={894} k={0.8} />
      <path d="M0 892h900v160H0z" fill={v('ground')} /><path d="M0 892h900v20H0z" fill={v('path')} /><path d="M420 892h90l26 20H396z" fill={v('wall')} opacity=".5" />

      <circle cx="748" cy="726" r="110" fill="url(#s-glow)" className="scene-night" /><path d="M745 906V718h6v188zM734 906h28v-7h-28zM728 718h40l-8-18h-24z" fill={v('rail')} /><path d="M732 718h32v6h-32z" fill={v('lit')} />
      <g fill="none" stroke={v('rail')} strokeWidth="4"><circle cx="608" cy="886" r="22" /><circle cx="672" cy="886" r="22" /><path d="M608 886l16-34h36l12 34M624 852l18 34h-34M642 886l18-34-4-12h14M616 846h16" /></g>
      <g transform="translate(316 812)"><path d="M-9 56l-6 36h9l9-30 8 30h9l-6-38z" fill={v('shape')} /><path d="M-11 22c0-8 24-8 24 0l2 36h-28z" fill="#f4c453" /><path d="M-13 24c-10 0-12 6-12 26h13z" fill={v('trim')} /><circle cx="2" cy="6" r="10" fill="#b9805a" /><path d="M-9 5c0-16 21-16 22-2-8 0-12-3-14-4-1 4-4 6-8 6z" fill="#2a1d18" /></g>
    </svg>
  );
}
