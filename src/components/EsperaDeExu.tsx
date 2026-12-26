import { useEffect, useState } from 'react';
import { esperaDe, fotoDe } from '../data/caminhos';

/** Carrega a foto antes, para a fumaça já estar lá quando a pessoa enviar. */
export const prepararEspera = () => { new Image().src = fotoDe('fumaca'); };

/** Enquanto Exu lê: a fumaça na mesa e o que ele está fazendo naquela pergunta. */
export function EsperaDeExu({ pergunta }: { pergunta: string }) {
  const frases = esperaDe(pergunta);
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const relogio = window.setInterval(() => setN((x) => x + 1), 4_500);
    return () => window.clearInterval(relogio);
  }, [pergunta]);
  return (
    <div role="status" className="relative overflow-hidden rounded-2xl border border-[#4a2b22] bg-black" data-testid="espera-de-exu">
      <img src={fotoDe('fumaca')} alt="" className="exu-fumaca absolute inset-0 h-full w-full object-cover object-[50%_35%] opacity-60" />
      <div className="relative flex min-h-[150px] items-end bg-gradient-to-t from-black via-black/50 to-transparent p-4 sm:min-h-[180px] sm:p-5">
        <p key={Math.min(n, frases.length - 1)} className="exu-surge text-xl font-bold leading-snug text-white sm:text-2xl">{frases[Math.min(n, frases.length - 1)]}…</p>
      </div>
    </div>
  );
}
