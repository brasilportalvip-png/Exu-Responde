import { useEffect, useRef, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { AGRADO_AVISO, AGRADO_LINK, agradosPara } from '../data/recadosDeExu';
import { fotoDe, type Tema } from '../data/caminhos';

/** O agrado abre por cima da conversa: a pessoa escolhe a oferenda e segue para o LivePix. */
export function JanelaAgrado({ nome, tema, onFechar }: { nome: string; tema?: Tema; onFechar: () => void }) {
  const lista = agradosPara(tema);
  const combina = Boolean(tema && lista[0].temas?.includes(tema));
  const [escolhido, setEscolhido] = useState(lista[0]);
  const fechar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    fechar.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 sm:items-center sm:p-5" onClick={onFechar}>
      <section role="dialog" aria-modal="true" aria-labelledby="agrado_titulo" data-testid="janela-agrado" onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-red-900 bg-[#0b0504] shadow-[0_0_80px_rgba(120,10,10,0.55)] sm:rounded-3xl">
        <header className="flex shrink-0 items-start justify-between gap-3 px-4 pb-3 pt-4 sm:px-7 sm:pt-6">
          <div>
            <h2 id="agrado_titulo" className="text-2xl font-black leading-tight text-white sm:text-4xl">{nome ? `${nome}, o que você põe na porteira?` : 'O que você põe na porteira?'}</h2>
            <p className="mt-1 text-base leading-snug text-zinc-200 sm:text-lg">{combina ? 'O primeiro é o que combina com o que você me perguntou.' : 'Exu recebe com alegria o que vem com respeito.'}</p>
          </div>
          <button ref={fechar} type="button" onClick={onFechar} aria-label="Fechar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-zinc-900 text-white hover:bg-red-900 cursor-pointer"><X className="h-6 w-6" /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 sm:px-7">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {lista.map((a, i) => {
              const ativo = a.nome === escolhido.nome;
              const destaque = i === 0 && combina;
              return (
                <button key={a.nome} type="button" aria-pressed={ativo} onClick={() => setEscolhido(a)}
                  className={`relative overflow-hidden rounded-2xl text-left cursor-pointer outline-offset-2 transition-shadow ${destaque ? 'col-span-2 aspect-[16/10]' : 'aspect-[4/5]'} ${ativo ? 'ring-4 ring-yellow-400' : 'ring-1 ring-red-950 hover:ring-red-600'}`}>
                  <img src={fotoDe(a.foto)} alt="" width={600} height={600} loading={i < 4 ? 'eager' : 'lazy'} className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent p-3 pt-14">
                    <span className="block text-lg font-extrabold leading-tight text-white">{a.nome}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-zinc-200">{a.texto}</span>
                    <span className="mt-1 block text-lg font-black text-yellow-400">{a.valor}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-zinc-300">{AGRADO_AVISO}</p>
        </div>

        <footer className="shrink-0 border-t border-red-950 bg-black px-4 py-3 sm:flex sm:items-center sm:justify-between sm:gap-5 sm:px-7 sm:py-4" aria-live="polite">
          <p className="text-base leading-snug text-white">
            <strong className="text-yellow-400">{escolhido.nome}.</strong> {escolhido.valor === 'Livre' ? 'Ponha no LivePix o valor que quiser.' : `Ponha ${escolhido.valor} no LivePix, ou o valor que quiser.`}
          </p>
          <a href={AGRADO_LINK} target="_blank" rel="noopener noreferrer" className="mt-2 flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-xl bg-red-700 px-6 text-lg font-extrabold text-white hover:bg-red-600 sm:mt-0">
            Oferecer <ExternalLink className="h-5 w-5" />
          </a>
        </footer>
      </section>
    </div>
  );
}
