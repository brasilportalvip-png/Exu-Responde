import React from 'react';

/** Desenhos próprios da casa para os agrados. */
export type Desenho =
  | 'vela' | 'charuto' | 'marafo' | 'pade' | 'dende' | 'pimenta' | 'moedas' | 'rosa' | 'cravo' | 'cafe' | 'agua' | 'mesa'
  | 'tridente' | 'cartola' | 'tambor' | 'cachimbo' | 'conta' | 'mel' | 'coracao';

const Chama = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle r="17" cy="-10" fill="#f59e0b" opacity=".16" />
    <path d="M0 0C-9-3-9-12-4-18-3-13-1-13 0-25 6-17 11-9 7-3 5 0 3 1 0 0Z" fill="#f97316" />
    <path d="M0-1C-4-3-4-8-1-12 1-9 4-7 3-3 2-1 1 0 0-1Z" fill="#fde68a" />
  </g>
);
const Alguidar = ({ y = 78 }: { y?: number }) => (
  <g transform={`translate(0 ${y - 78})`}>
    <path d="M18 74h84c-3 18-13 29-24 30H42C31 103 21 92 18 74Z" fill="#9a3f1c" />
    <path d="M24 80h72c-3 12-10 19-19 21H43C34 99 27 92 24 80Z" fill="#b85326" opacity=".6" />
    <ellipse cx="60" cy="74" rx="43" ry="9" fill="#c9622f" />
    <ellipse cx="60" cy="74" rx="37" ry="6.5" fill="#5a2110" />
  </g>
);
const Vela = ({ x, topo, base, l = 16, cor }: { x: number; topo: number; base: number; l?: number; cor: string }) => (
  <g>
    <rect x={x - l / 2} y={topo} width={l} height={base - topo} rx="3" fill={cor} />
    <rect x={x - l / 2 + 2.5} y={topo + 3} width="3" height={base - topo - 8} rx="1.5" fill="#fff" opacity=".22" />
    <path d={`M${x} ${topo}v-6`} stroke="#d6d3d1" strokeWidth="1.8" />
    <Chama x={x} y={topo - 5} s={l / 18} />
  </g>
);
const Garrafa = ({ vidro, liquido, rotulo }: { vidro: string; liquido: string; rotulo: string }) => (
  <g>
    <rect x="52" y="12" width="16" height="9" rx="2" fill="#a16207" />
    <path d="M53 20h14v18c0 6 12 9 12 20v40c0 5-3 8-8 8H49c-5 0-8-3-8-8V58c0-11 12-14 12-20Z" fill={vidro} />
    <path d="M44 62h32v35c0 4-2 6-6 6H50c-4 0-6-2-6-6Z" fill={liquido} />
    <rect x="41" y="66" width="38" height="24" fill="#f5e6c8" />
    <path d={rotulo} fill="none" stroke="#991b1b" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M47 50c1-4 6-7 9-10" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".5" fill="none" />
  </g>
);
const TRIDENTINHO = 'M60 87V70M53 71v5c0 4 14 4 14 0v-5';

const FIGURAS: Record<Desenho, React.ReactNode> = {
  vela: <><ellipse cx="60" cy="104" rx="38" ry="6" fill="#7f1d1d" opacity=".5" /><Vela x={46} topo={48} base={102} l={18} cor="#dc2626" /><Vela x={75} topo={60} base={102} l={18} cor="#27272a" /></>,
  charuto: (
    <g transform="rotate(-24 60 66)">
      <path d="M100 56c8-8-3-14 5-23M93 52c5-7-4-12 1-19" stroke="#d4d4d8" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".55" />
      <path d="M16 66c0-7 4-10 10-10h68v20H26c-6 0-10-3-10-10Z" fill="#78350f" />
      <path d="M18 62c2-3 5-4 8-4h66v5H18Z" fill="#a8551f" opacity=".8" />
      <path d="M52 76l12-20M78 76l10-20" stroke="#451a03" strokeWidth="1.6" opacity=".7" />
      <rect x="32" y="56" width="13" height="20" fill="#dc2626" /><rect x="32" y="60" width="13" height="12" fill="#fbbf24" />
      <rect x="94" y="56" width="5" height="20" fill="#a8a29e" /><rect x="99" y="57" width="6" height="18" rx="3" fill="#f97316" />
    </g>
  ),
  marafo: <Garrafa vidro="#cbd5e1" liquido="#e2e8f0" rotulo={TRIDENTINHO} />,
  dende: <Garrafa vidro="#fdba74" liquido="#ea580c" rotulo="M60 71c8 7 8 15 0 16-8-1-8-9 0-16Z" />,
  mel: <Garrafa vidro="#fde68a" liquido="#f59e0b" rotulo="M52 74l8-4 8 4v8l-8 4-8-4Z" />,
  pade: (
    <><Alguidar /><path d="M25 73C30 52 46 46 60 46s30 6 35 27c-10 7-60 7-70 0Z" fill="#eab308" />
      <path d="M34 66c8-12 18-15 27-15" stroke="#fde047" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".7" />
      {[[42, 62], [52, 70], [66, 58], [76, 68], [58, 60], [84, 72], [36, 72]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="1.9" fill="#a16207" />)}
      <path d="M70 50c5-8 13-10 18-8-2 7-8 13-16 14Z" fill="#dc2626" /><path d="M87 43c3-4 6-4 7-6" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" fill="none" /></>
  ),
  pimenta: (
    <><path d="M40 34c18-2 25 13 22 32-3 18-14 30-27 34 5-10 6-18 3-31-3-14-7-25 2-35Z" fill="#dc2626" /><path d="M44 42c9 4 10 17 7 30" stroke="#fca5a5" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".75" />
      <path d="M78 42c14 2 17 16 11 31-6 14-16 22-28 23 7-8 10-14 11-26 1-11-3-22 6-28Z" fill="#b91c1c" /><path d="M81 50c6 5 6 14 2 23" stroke="#fca5a5" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity=".6" />
      <path d="M33 37c4-8 15-10 20-3-6 3-14 5-20 3ZM71 45c3-7 12-9 17-2-5 3-12 4-17 2Z" fill="#16a34a" /><path d="M43 32c0-8 4-12 9-14M79 40c1-7 5-10 10-11" stroke="#15803d" strokeWidth="4" strokeLinecap="round" fill="none" /></>
  ),
  moedas: (
    <>{[[60, 96], [58, 86], [62, 76], [59, 66]].map(([x, y]) => <g key={y}><ellipse cx={x} cy={y + 5} rx="27" ry="9" fill="#92400e" /><ellipse cx={x} cy={y} rx="27" ry="9" fill="#f59e0b" /><ellipse cx={x} cy={y} rx="20" ry="6" fill="none" stroke="#fde68a" strokeWidth="1.6" /></g>)}
      <g transform="rotate(-12 60 36)"><circle cx="60" cy="36" r="20" fill="#fbbf24" /><circle cx="60" cy="36" r="15.5" fill="none" stroke="#92400e" strokeWidth="2" /><path d="M60 47V27M52 28v5c0 5 16 5 16 0v-5" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" /></g></>
  ),
  rosa: (
    <><path d="M60 58c2 16-1 32 3 50" stroke="#166534" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M62 84c10-12 22-11 26-8-4 9-15 14-26 8ZM61 94c-9-11-21-10-25-6 4 8 15 12 25 6Z" fill="#16a34a" />
      <path d="M34 38c-2 18 10 28 26 28s28-10 26-28c-6-8-12-6-15-12-7-6-16-6-22 0-3 6-10 4-15 12Z" fill="#b91c1c" /><path d="M42 34c0 14 8 22 18 22s18-8 18-22c-6 6-11 6-18 6s-12 0-18-6Z" fill="#dc2626" />
      <path d="M49 27c-3 9 4 15 11 15s14-6 11-15c-4-6-18-6-22 0Z" fill="#ef4444" /><path d="M54 29c2-4 10-4 12 0 1 5-9 7-9 1M42 40c2 10 10 15 18 15" stroke="#7f1d1d" strokeWidth="2" fill="none" strokeLinecap="round" /></>
  ),
  cravo: (
    <><path d="M60 62v44" stroke="#166534" strokeWidth="4.5" strokeLinecap="round" /><path d="M60 96C52 84 40 84 36 78M60 88c8-10 18-10 23-17" stroke="#16a34a" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M49 52h22l-5 15H54Z" fill="#15803d" />
      <path d="M60 54 32 46l7-5-9-8 11 1-4-12 11 7 3-13 9 10 9-10 3 13 11-7-4 12 11-1-9 8 7 5Z" fill="#dc2626" /><path d="M60 52 43 43l6-3-6-8 9 2 2-9 6 7 6-7 2 9 9-2-6 8 6 3Z" fill="#f87171" /><path d="M60 50 52 42l8-9 8 9Z" fill="#b91c1c" /></>
  ),
  cafe: (
    <><path d="M46 34c-7-8 5-11-1-20M61 34c-7-8 5-11-1-20M76 34c-7-8 5-11-1-20" stroke="#d4d4d8" strokeWidth="3.4" fill="none" strokeLinecap="round" opacity=".6" />
      <path d="M85 54h7c13 0 13 24-4 24h-6" fill="none" stroke="#e7e5e4" strokeWidth="6" /><path d="M30 46h58v26c0 14-9 22-20 22H50c-11 0-20-8-20-22Z" fill="#f5f5f4" /><path d="M30 60h58v7H30Z" fill="#dc2626" /><ellipse cx="59" cy="46" rx="29" ry="7" fill="#e7e5e4" /><ellipse cx="59" cy="47" rx="24" ry="5" fill="#451a03" /><ellipse cx="59" cy="102" rx="38" ry="6" fill="#d6d3d1" /></>
  ),
  agua: (
    <><path d="M36 22h48l-6 78c0 4-3 6-7 6H49c-4 0-7-2-7-6Z" fill="#bae6fd" opacity=".35" /><path d="M39 44h42l-5 54c0 3-2 5-5 5H49c-3 0-5-2-5-5Z" fill="#38bdf8" opacity=".75" /><ellipse cx="60" cy="44" rx="21" ry="5" fill="#bae6fd" /><path d="M36 22h48l-6 78c0 4-3 6-7 6H49c-4 0-7-2-7-6Z" fill="none" stroke="#e0f2fe" strokeWidth="3" /><path d="M47 54l3 38" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity=".6" /></>
  ),
  mesa: (
    <><path d="M10 88h100v10H10Z" fill="#991b1b" /><path d="M10 98c10 10 15 10 25 0 10 10 15 10 25 0 10 10 15 10 25 0 10 10 15 10 25 0V88H10Z" fill="#7f1d1d" />
      <Vela x={23} topo={52} base={88} l={11} cor="#dc2626" /><Vela x={97} topo={52} base={88} l={11} cor="#27272a" />
      <g transform="translate(20.5 26) scale(.58)"><Garrafa vidro="#cbd5e1" liquido="#e2e8f0" rotulo={TRIDENTINHO} /></g>
      <g transform="translate(44 34) scale(.52)"><Alguidar /><path d="M25 73C30 52 46 46 60 46s30 6 35 27c-10 7-60 7-70 0Z" fill="#eab308" /></g></>
  ),
  tridente: (
    <><path d="M60 108V38" stroke="#a16207" strokeWidth="6.5" strokeLinecap="round" /><path d="M32 34v12c0 24 56 24 56 0V34" fill="none" stroke="#f59e0b" strokeWidth="7" strokeLinecap="round" />
      <path d="M32 14l8 22H24ZM60 8l9 28H51ZM88 14l8 22H80Z" fill="#fbbf24" /><path d="M48 74h24" stroke="#dc2626" strokeWidth="7" strokeLinecap="round" /></>
  ),
  cartola: (
    <><ellipse cx="60" cy="90" rx="50" ry="12" fill="#18181b" stroke="#52525b" strokeWidth="1.5" /><path d="M34 30h52l-5 56c-8 6-34 6-42 0Z" fill="#27272a" /><ellipse cx="60" cy="30" rx="26" ry="7" fill="#3f3f46" /><path d="M38 70c10 6 34 6 44 0l-1 15c-8 6-34 6-42 0Z" fill="#dc2626" /><path d="M42 37l3 30" stroke="#71717a" strokeWidth="4" strokeLinecap="round" opacity=".7" />
      <path d="M77 76c3-16 9-27 17-33 1 14-5 26-14 34Z" fill="#b91c1c" /><path d="M79 75c4-12 8-20 13-27" stroke="#fecaca" strokeWidth="1.6" fill="none" /></>
  ),
  tambor: (
    <><path d="M34 30h52l-7 74H41Z" fill="#92400e" /><path d="M42 32l4 70M60 34v70M78 32l-4 70" stroke="#6b2f08" strokeWidth="2" /><path d="M35 40l12 26 13-26 13 26 12-26" fill="none" stroke="#fde68a" strokeWidth="3" strokeLinejoin="round" /><path d="M37 66h46M40 92h40" stroke="#dc2626" strokeWidth="6" /><ellipse cx="60" cy="28" rx="30" ry="10" fill="#d6b27a" /><ellipse cx="60" cy="27" rx="24" ry="7" fill="#f5e6c8" /></>
  ),
  cachimbo: (
    <><path d="M34 40c-8-9 6-13-1-24M46 38c-7-8 5-12-1-21" stroke="#d4d4d8" strokeWidth="3.2" fill="none" strokeLinecap="round" opacity=".6" /><path d="M22 48h34v26c10 6 28-2 48-18l6 7C88 86 66 98 46 98 30 98 22 88 22 74Z" fill="#78350f" /><path d="M27 56v18c0 8 4 14 11 16" stroke="#b45309" strokeWidth="4.5" fill="none" strokeLinecap="round" /><ellipse cx="39" cy="48" rx="17" ry="6" fill="#92400e" /><ellipse cx="39" cy="48" rx="12" ry="3.6" fill="#f97316" /></>
  ),
  conta: (
    <>{Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2 - Math.PI / 2; const x = 60 + Math.cos(a) * 40, y = 54 + Math.sin(a) * 38; return <g key={i}><circle cx={x} cy={y} r="5.8" fill={i % 2 ? '#dc2626' : '#27272a'} stroke="#78716c" strokeWidth=".6" /><circle cx={x - 1.8} cy={y - 1.8} r="1.5" fill="#fff" opacity=".6" /></g>; })}
      <path d="M60 96v14M53 97v4c0 5 14 5 14 0v-4" stroke="#f59e0b" strokeWidth="4" fill="none" strokeLinecap="round" /></>
  ),
  coracao: <><path d="M60 100C20 72 16 46 30 33c11-10 25-5 30 8 5-13 19-18 30-8 14 13 10 39-30 67Z" fill="#dc2626" /><path d="M32 48c1-8 7-12 13-11" stroke="#fecaca" strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M60 80V54M50 55v6c0 7 20 7 20 0v-6" stroke="#fbbf24" strokeWidth="4.5" fill="none" strokeLinecap="round" /></>,
};

export function DesenhoDoAgrado({ tipo, className = '' }: { tipo: Desenho; className?: string }) {
  return <svg viewBox="0 0 120 120" className={className} aria-hidden="true">{FIGURAS[tipo]}</svg>;
}
