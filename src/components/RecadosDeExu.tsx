import React, { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { AGRADO_AVISO, AGRADO_LINK, AGRADOS, proximoRecado, type Recado } from '../data/recadosDeExu';
import { LIVRO } from '../data/livro';

export const PRIMEIRO_MS = 15_000;
export const INTERVALO_MS = 90_000;
export const MAXIMO_POR_VISITA = 10;
const VEZ = 'exu_recado_vez';
const JA_TEM = 'exu_ja_tem_livro';
const SEM_AGRADO = 'exu_sem_agrado';

const ler = (chave: string) => { try { return localStorage.getItem(chave); } catch { return null; } };
const gravar = (chave: string, valor: string) => { try { localStorage.setItem(chave, valor); } catch { /* sem armazenamento */ } };
const digitando = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '');

/** Um recado por vez, no canto. Fica quieto no login, no pagamento, nos termos, na consulta e enquanto a pessoa escreve. */
export function RecadosDeExu({ pausado, onAgrado }: { pausado: boolean; onAgrado: () => void }) {
  const [atual, setAtual] = useState<Recado | null>(null);
  const [vistos, setVistos] = useState(0);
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
      setAtual(proximoRecado(vez, semLivro, semAgrado));
      setVistos((n) => n + 1);
    };
    relogio = window.setTimeout(tentar, vistos === 0 ? PRIMEIRO_MS : INTERVALO_MS);
    return () => window.clearTimeout(relogio);
  }, [pausado, atual, vistos, semLivro, semAgrado]);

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
      aria-label={doLivro ? 'Recado de Exu: o livro da casa' : 'Recado de Exu: agrado'}
      data-testid={`recado-${atual.tipo}`}
      className={`recado-exu fixed inset-x-3 bottom-3 z-[45] mx-auto max-w-[460px] rounded-2xl border-2 p-4 text-left shadow-[0_0_50px_rgba(185,28,28,0.5)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:p-5 ${
        doLivro ? 'border-yellow-500 bg-[linear-gradient(135deg,#2b0707_0%,#0a0303_60%,#1c1203_100%)]' : 'border-red-600 bg-[linear-gradient(135deg,#0a0303_0%,#3a0606_100%)]'
      }`}
    >
      <button type="button" onClick={() => setAtual(null)} aria-label="Fechar recado" className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full text-zinc-200 hover:bg-black/60 cursor-pointer">
        <X className="h-5 w-5" />
      </button>
      <div className="flex items-center gap-4">
        {doLivro ? (
          <img src={LIVRO.cover} alt="Capa do livro Zé Pelintra Carioca" width={640} height={905} className="w-24 shrink-0 rounded-md shadow-[8px_10px_26px_rgba(0,0,0,0.8)] sm:w-28" />
        ) : (
          <img src="/images/Exu Responde Logo.png" alt="Exu Responde" width={512} height={512} className="h-24 w-24 shrink-0 rounded-full border-2 border-yellow-500 object-cover" />
        )}
        <div className="min-w-0">
          <p className="pr-9 text-sm font-bold text-yellow-400">{atual.marca}</p>
          <p className="mt-1 text-lg font-black leading-tight text-white sm:text-xl" style={{ textWrap: 'balance' } as React.CSSProperties}>{atual.chamada}</p>
          <p className="mt-1.5 text-sm leading-snug text-zinc-200">{atual.texto}</p>
        </div>
      </div>
      {doLivro ? (
        <>
          <a href="#livro" onClick={() => setAtual(null)} className={`${botao} bg-gradient-to-r from-yellow-400 via-amber-400 to-amber-600 text-black`}>{atual.botao}</a>
          <p className="mt-2 text-center text-xs text-zinc-300">
            {LIVRO.pages} páginas em PDF por R$ {LIVRO.price}
            <span aria-hidden="true"> · </span>
            <button type="button" onClick={() => { gravar(JA_TEM, '1'); setSemLivro(true); setAtual(null); }} className={linkPequeno}>Já tenho o livro</button>
          </p>
        </>
      ) : (
        <>
          <button type="button" onClick={() => { setAtual(null); onAgrado(); }} className={`${botao} bg-gradient-to-r from-red-700 to-red-600 text-white`}>{atual.botao}</button>
          <p className="mt-2 text-center text-xs text-zinc-300">
            Voluntário, só se quiser
            <span aria-hidden="true"> · </span>
            <button type="button" onClick={() => { gravar(SEM_AGRADO, '1'); setSemAgrado(true); setAtual(null); }} className={linkPequeno}>Não mostrar mais agrados</button>
          </p>
        </>
      )}
    </aside>
  );
}

export function JanelaDoAgrado({ onClose }: { onClose: () => void }) {
  const [escolhido, setEscolhido] = useState(1);
  useEffect(() => {
    const fechar = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', fechar);
    return () => window.removeEventListener('keydown', fechar);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-3" role="dialog" aria-modal="true" aria-labelledby="agrado_titulo" data-testid="janela-agrado" onClick={onClose}>
      <div className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-red-700 bg-[linear-gradient(160deg,#2b0505_0%,#080202_55%)] p-5 text-left sm:p-6" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Fechar agrados" className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full text-zinc-200 hover:bg-black/60 cursor-pointer"><X className="h-5 w-5" /></button>
        <div className="flex items-center gap-4 pr-10">
          <img src="/images/Exu Responde Logo.png" alt="" width={512} height={512} className="h-16 w-16 rounded-full border-2 border-yellow-500 object-cover" />
          <div>
            <h2 id="agrado_titulo" className="text-2xl font-black text-white">Um agrado para Exu</h2>
            <p className="mt-0.5 text-sm text-yellow-400">Laroyê! Quem chega com respeito já é bem recebido.</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {AGRADOS.map((a, i) => (
            <button key={a.nome} type="button" aria-pressed={i === escolhido} onClick={() => setEscolhido(i)} className={`rounded-xl border p-3 text-left cursor-pointer ${i === escolhido ? 'border-yellow-500 bg-red-950/70' : 'border-zinc-800 bg-black/50 hover:border-red-700'}`}>
              <span className="flex items-baseline justify-between gap-2"><strong className="text-sm text-white">{a.nome}</strong><span className="shrink-0 text-sm font-bold text-yellow-400">{a.valor}</span></span>
              <span className="mt-0.5 block text-xs text-zinc-300">{a.texto}</span>
            </button>
          ))}
        </div>
        <a href={AGRADO_LINK} target="_blank" rel="noopener noreferrer" className="mt-5 flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-700 to-red-600 px-4 text-base font-extrabold text-white hover:brightness-110">
          Abrir o LivePix <ExternalLink className="h-4 w-4" />
        </a>
        <p className="mt-2 text-center text-sm text-zinc-200">
          {AGRADOS[escolhido].valor === 'Livre' ? 'No LivePix, coloque o valor que quiser.' : `No LivePix, coloque ${AGRADOS[escolhido].valor} ou o valor que quiser.`}
        </p>
        <p className="mt-3 border-t border-zinc-800 pt-3 text-xs leading-relaxed text-zinc-400">{AGRADO_AVISO}</p>
      </div>
    </div>
  );
}
