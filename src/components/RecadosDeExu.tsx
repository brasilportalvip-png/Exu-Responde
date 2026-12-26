import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { escolherRecado, type Recado } from '../data/recadosDeExu';
import { LIVRO } from '../data/livro';
import { fotoDe, type Tema } from '../data/caminhos';

export const PRIMEIRO_MS = 15_000;
export const INTERVALO_MS = 90_000;
export const MAXIMO_POR_VISITA = 10;
/** Depois de uma resposta, dá tempo de ler antes de falar de novo. */
export const DEPOIS_DA_RESPOSTA_MS = 40_000;
const VEZ = 'exu_recado_vez';
const JA_TEM = 'exu_ja_tem_livro';
const SEM_AGRADO = 'exu_sem_agrado';

const ler = (chave: string) => { try { return localStorage.getItem(chave); } catch { return null; } };
const gravar = (chave: string, valor: string) => { try { localStorage.setItem(chave, valor); } catch { /* sem armazenamento */ } };
const digitando = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '');

/** Um recado por vez, no canto. Fica quieto no login, no pagamento, nos termos, na consulta e enquanto a pessoa escreve. */
interface Props {
  pausado: boolean;
  nome: string;
  /** Assunto da última pergunta respondida nesta visita. */
  tema?: Tema;
  creditos?: number;
  /** Quantas respostas chegaram nesta visita. */
  respostas: number;
  onEscrever: (texto: string) => void;
  onAgrado: () => void;
  onRecarga: () => void;
}

export function RecadosDeExu({ pausado, nome, tema, creditos, respostas, onEscrever, onAgrado, onRecarga }: Props) {
  const [atual, setAtual] = useState<Recado | null>(null);
  const [vistos, setVistos] = useState(0);
  const [lidas, setLidas] = useState(0);
  const [semLivro, setSemLivro] = useState(() => ler(JA_TEM) === '1');
  const [semAgrado, setSemAgrado] = useState(() => ler(SEM_AGRADO) === '1');

  useEffect(() => {
    if (pausado) { setAtual(null); return; }
    if (atual || vistos >= MAXIMO_POR_VISITA || (semLivro && semAgrado)) return;
    let relogio: number;
    const tentar = () => {
      if (digitando() || document.visibilityState !== 'visible') {
        relogio = window.setTimeout(tentar, 10_000);
        return;
      }
      const vez = Number(ler(VEZ)) || 0;
      gravar(VEZ, String((vez + 1) % 6000));
      setLidas(respostas);
      setAtual(escolherRecado({ vez, nome, tema, creditos, semLivro, semAgrado }));
      setVistos((n) => n + 1);
    };
    relogio = window.setTimeout(tentar, respostas > lidas ? DEPOIS_DA_RESPOSTA_MS : vistos === 0 ? PRIMEIRO_MS : INTERVALO_MS);
    return () => window.clearTimeout(relogio);
  }, [pausado, atual, vistos, lidas, respostas, nome, tema, creditos, semLivro, semAgrado]);

  useEffect(() => {
    if (!atual) return;
    const fechar = (e: KeyboardEvent) => { if (e.key === 'Escape') setAtual(null); };
    window.addEventListener('keydown', fechar);
    return () => window.removeEventListener('keydown', fechar);
  }, [atual]);

  if (!atual || pausado) return null;
  const doLivro = atual.tipo === 'livro';
  const botao = 'mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-extrabold cursor-pointer hover:brightness-110';
  const linkPequeno = 'underline underline-offset-2 hover:text-white cursor-pointer';
  return (
    <aside
      role="dialog"
      aria-label={{ livro: 'Recado de Exu: o livro da casa', agrado: 'Recado de Exu: agrado', jogo: 'Recado de Exu: um jogo', recarga: 'Recado de Exu: recarga' }[atual.tipo]}
      data-testid={`recado-${atual.tipo}`}
      className={`recado-exu fixed inset-x-3 top-[72px] z-[45] mx-auto max-w-[440px] rounded-2xl border-2 p-4 text-left shadow-[0_0_50px_rgba(0,0,0,0.9)] lg:inset-x-auto lg:bottom-5 lg:left-5 lg:top-auto lg:mx-0 lg:w-[360px] ${
        doLivro ? 'border-yellow-500 bg-[linear-gradient(135deg,#2b0707_0%,#0a0303_60%,#1c1203_100%)]' : 'border-red-600 bg-[linear-gradient(135deg,#0a0303_0%,#3a0606_100%)]'
      }`}
    >
      <button type="button" onClick={() => setAtual(null)} aria-label="Fechar recado" className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full text-zinc-200 hover:bg-black/60 cursor-pointer">
        <X className="h-5 w-5" />
      </button>
      <div className="flex items-center gap-4">
        {doLivro ? (
          <img src={LIVRO.cover} alt="Capa do livro Zé Pelintra Carioca" width={640} height={905} className="w-24 shrink-0 rounded-md shadow-[8px_10px_26px_rgba(0,0,0,0.8)] " />
        ) : (
          <img src={fotoDe(atual.foto || 'coracao')} alt="" width={600} height={600} className="h-32 w-28 shrink-0 rounded-xl object-cover" />
        )}
        <div className="min-w-0">
          <p className="pr-9 text-sm font-bold text-yellow-400">{atual.marca}</p>
          <p className="mt-1 text-xl font-black leading-tight text-white" style={{ textWrap: 'balance' } as React.CSSProperties}>{atual.chamada}</p>
          <p className="mt-1.5 text-base leading-snug text-zinc-100 max-lg:[@media(max-height:640px)]:hidden">{atual.texto}</p>
        </div>
      </div>
      {doLivro ? (
        <>
          <a href="#livro" onClick={() => setAtual(null)} className={`${botao} bg-gradient-to-r from-yellow-400 via-amber-400 to-amber-600 text-black`}>{atual.botao}</a>
          <p className="mt-2 text-center text-sm text-zinc-200">
            {LIVRO.pages} páginas em PDF por R$ {LIVRO.price}
            <span aria-hidden="true"> · </span>
            <button type="button" onClick={() => { gravar(JA_TEM, '1'); setSemLivro(true); setAtual(null); }} className={linkPequeno}>Já tenho o livro</button>
          </p>
        </>
      ) : atual.tipo !== 'agrado' ? (
        <>
          <button type="button" onClick={() => { const { pedido } = atual; setAtual(null); if (pedido) onEscrever(pedido); else onRecarga(); }} className={`${botao} bg-red-700 text-white`}>{atual.botao}</button>
          <p className="mt-2 text-center text-sm text-zinc-200">{atual.pedido ? 'O jogo usa 5 créditos. Você confere antes de enviar.' : 'Prata, 50 créditos. Ouro, 125 créditos.'}</p>
        </>
      ) : (
        <>
          <button type="button" onClick={() => { setAtual(null); onAgrado(); }} className={`${botao} bg-red-700 text-white`}>{atual.botao}</button>
          <p className="mt-2 text-center text-sm text-zinc-200">
            Voluntário, só se quiser
            <span aria-hidden="true"> · </span>
            <button type="button" onClick={() => { gravar(SEM_AGRADO, '1'); setSemAgrado(true); setAtual(null); }} className={linkPequeno}>Não mostrar mais agrados</button>
          </p>
        </>
      )}
    </aside>
  );
}
