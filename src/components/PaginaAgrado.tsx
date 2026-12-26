import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { AGRADO_AVISO, AGRADO_LINK, AGRADOS } from '../data/recadosDeExu';
import { DesenhoDoAgrado } from './Desenhos';

/** Página do agrado: a pessoa escolhe o que oferecer e segue para o LivePix. */
export function PaginaAgrado() {
  const [escolhido, setEscolhido] = useState<(typeof AGRADOS)[number] | null>(null);
  return (
    <section aria-labelledby="agrado_titulo" data-testid="pagina-agrado">
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        <img src="/images/Exu Responde Logo.png" alt="Exu Responde" width={512} height={512} className="h-36 w-36 shrink-0 rounded-full border-4 border-yellow-500 object-cover shadow-[0_0_45px_rgba(220,38,38,0.6)] sm:h-44 sm:w-44" />
        <div>
          <h1 id="agrado_titulo" className="text-3xl font-black leading-tight text-white sm:text-5xl">Um agrado para Exu</h1>
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-zinc-100">Laroyê! Se a palavra ajudou e o seu coração pedir, escolha o que quer deixar na porteira.</p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {AGRADOS.map((a) => {
          const ativo = a.nome === escolhido?.nome;
          return (
            <button
              key={a.nome}
              type="button"
              aria-pressed={ativo}
              onClick={() => setEscolhido(a)}
              className={`flex flex-col items-center rounded-2xl border-2 p-4 text-center transition-colors cursor-pointer ${ativo ? 'border-yellow-400 bg-red-900/80' : 'border-red-950 bg-black/80 hover:border-red-600'}`}
            >
              <DesenhoDoAgrado tipo={a.desenho} className="h-24 w-24 sm:h-28 sm:w-28" />
              <span className="mt-3 text-lg font-extrabold leading-tight text-white">{a.nome}</span>
              <span className="mt-1 flex-1 text-sm leading-snug text-zinc-200">{a.texto}</span>
              <span className="mt-3 rounded-full bg-yellow-500 px-4 py-1 text-base font-black text-black">{a.valor}</span>
            </button>
          );
        })}
      </div>

      {escolhido && <div className="sticky bottom-20 z-10 mt-6 flex flex-col gap-3 rounded-2xl border-2 border-yellow-500 bg-[#1c0404] p-4 shadow-[0_0_40px_rgba(0,0,0,0.9)] sm:flex-row sm:items-center sm:justify-between sm:p-5 lg:bottom-4" aria-live="polite">
        <div className="flex items-center gap-3">
          <DesenhoDoAgrado tipo={escolhido.desenho} className="hidden h-14 w-14 shrink-0 sm:block" />
          <p className="text-base leading-snug text-white sm:text-lg">
            <strong className="text-yellow-400">{escolhido.nome}</strong>{escolhido.valor === 'Livre' ? '. Coloque no LivePix o valor que quiser.' : `. Coloque ${escolhido.valor} no LivePix, ou o valor que quiser.`}
          </p>
        </div>
        <a href={AGRADO_LINK} target="_blank" rel="noopener noreferrer" className="flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-6 text-lg font-extrabold text-white hover:bg-red-500">
          Oferecer no LivePix <ExternalLink className="h-5 w-5" />
        </a>
      </div>}
      <p className="mt-5 text-base leading-relaxed text-zinc-300">{AGRADO_AVISO}</p>
    </section>
  );
}
