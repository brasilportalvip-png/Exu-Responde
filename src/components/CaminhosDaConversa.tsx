import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { continuacoes, horaDeAcolher, JOGOS } from '../data/caminhos';
import { isCrisisMessage } from '../../serverlib/services/careService';


/** Depois da palavra de Exu: para onde a conversa pode ir. Tocar só escreve no campo, não gasta crédito. */
interface Props { pergunta?: string; onEscrever: (texto: string) => void; onAgrado: () => void }

export const CaminhosDaConversa: React.FC<Props> = ({ pergunta, onEscrever, onAgrado }) => {
  const [aberto, setAberto] = useState(false);
  if (isCrisisMessage(pergunta)) return null;
  const acolher = Boolean(pergunta && horaDeAcolher(pergunta));
  const caminho = 'min-h-[48px] rounded-full border border-yellow-600/70 bg-[#1a0d08] px-4 py-2 text-left text-base font-bold leading-snug text-yellow-200 hover:border-yellow-400 hover:bg-red-950 cursor-pointer';
  return (
    <div className="space-y-3 pb-2 sm:pl-11" data-testid="caminhos">
      <div className="flex flex-wrap gap-2">
        {continuacoes(pergunta).map((c) => <button key={c.rotulo} type="button" className={caminho} onClick={() => onEscrever(c.texto)}>{c.rotulo}</button>)}
        {!acolher && <button type="button" aria-expanded={aberto} onClick={(e) => { setAberto(!aberto); const alvo = e.currentTarget; requestAnimationFrame(() => alvo.scrollIntoView({ block: 'start' })); }} className={`${caminho} inline-flex items-center gap-1.5 !border-red-700 !text-white`}>
          Pedir um jogo <ChevronDown className={`h-5 w-5 transition-transform ${aberto ? 'rotate-180' : ''}`} />
        </button>}
      </div>
      {aberto && (
        <div className="rounded-2xl border border-red-900 bg-black/70 p-3 sm:p-4">
          <p className="mb-2 text-base text-zinc-200">Escolha e complete com a sua pergunta. Cada jogo usa 5 créditos.</p>
          <ul className="grid gap-x-4 sm:grid-cols-2">
            {JOGOS.map((j) => (
              <li key={j.id}>
                <button type="button" onClick={() => { setAberto(false); onEscrever(j.pedido); }} className="min-h-[52px] w-full rounded-lg border-b border-red-950 px-2 py-2 text-left hover:bg-red-950 cursor-pointer">
                  <strong className="block text-lg leading-tight text-yellow-300">{j.nome}</strong>
                  <span className="block text-base leading-snug text-zinc-200">{j.texto}{j.nascimento ? '. Usa a data do seu Perfil' : ''}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onAgrado} className="mt-3 min-h-[44px] text-base font-bold text-red-300 underline underline-offset-4 hover:text-white cursor-pointer">Só quero deixar um agrado</button>
        </div>
      )}
    </div>
  );
};
