import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';

export type QuaisConversas = 'uma' | 'novas' | 'antigas' | 'todas';
type Escolha = { quais: QuaisConversas; nome: string; chaves: string[] };

/** A pessoa escolhe o que sai: uma conversa, as de hoje, as antigas ou todas. Pergunta e resposta saem juntas. */
export function ExcluirConversas({ conversas, uma, temMais, onExcluir, onFechar }: { conversas: Array<{ chave: string; quando: string }>; uma?: string; /** Há conversas mais velhas guardadas, que não estão na tela. */ temMais?: boolean; onExcluir: (chaves: string[], quais: QuaisConversas) => Promise<void>; onFechar: () => void }) {
  const [escolha, setEscolha] = useState<Escolha | null>(uma ? { quais: 'uma', nome: 'esta conversa', chaves: [uma] } : null);
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState('');
  const fechar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    fechar.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);

  const hoje = new Date().toDateString();
  const todas = [...new Set(conversas.map((c) => c.chave))];
  const novas = [...new Set(conversas.filter((c) => new Date(c.quando).toDateString() === hoje).map((c) => c.chave))];
  const antigas = todas.filter((c) => !novas.includes(c));
  const quantas = (n: number) => (n === 1 ? '1 conversa' : `${n} conversas`);
  const mais = (n: number) => (temMais && n ? `mais de ${quantas(n)}` : quantas(n));
  const opcoes: Array<Escolha & { titulo: string }> = [
    { quais: 'novas', titulo: 'As novas, de hoje', nome: `${quantas(novas.length)} de hoje`, chaves: novas },
    { quais: 'antigas', titulo: 'As antigas, antes de hoje', nome: `${mais(antigas.length)} de antes de hoje`, chaves: antigas },
    { quais: 'todas', titulo: 'Todas', nome: 'todas as conversas', chaves: todas },
  ];

  const excluir = async () => {
    if (!escolha || excluindo) return;
    setExcluindo(true);
    setErro('');
    try { await onExcluir(escolha.chaves, escolha.quais); onFechar(); } catch (e: any) { setErro(e?.message || 'Não foi possível excluir agora. Tente de novo.'); setExcluindo(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 sm:items-center sm:p-5" onClick={onFechar}>
      <section role="dialog" aria-modal="true" aria-labelledby="excluir_titulo" data-testid="excluir-conversas" onClick={(e) => e.stopPropagation()}
        className="max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-red-900 bg-[#0b0504] p-4 shadow-[0_0_60px_#000] sm:rounded-3xl sm:p-6">
        <header className="flex items-start justify-between gap-3">
          <h2 id="excluir_titulo" className="text-2xl font-black sm:text-3xl leading-tight text-white">{escolha ? `Excluir ${escolha.nome}?` : 'Quais conversas você quer excluir?'}</h2>
          <button ref={fechar} type="button" onClick={onFechar} aria-label="Fechar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-zinc-900 text-white hover:bg-red-900 cursor-pointer"><X className="h-6 w-6" /></button>
        </header>
        {escolha ? (
          <>
            <p className="mt-3 text-lg leading-snug text-zinc-100">A pergunta e a resposta saem de vez, e não dá para desfazer. Os seus créditos não mudam.</p>
            {erro && <p role="alert" className="mt-3 rounded-lg border border-red-500 bg-red-950 px-3 py-2 text-base text-white">{erro}</p>}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => void excluir()} disabled={excluindo} className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-lg font-extrabold text-white hover:bg-red-600 disabled:opacity-60 cursor-pointer"><Trash2 className="h-5 w-5" /> {excluindo ? 'Excluindo…' : 'Sim, excluir'}</button>
              <button type="button" onClick={() => (uma ? onFechar() : setEscolha(null))} disabled={excluindo} className="min-h-[52px] rounded-xl border border-yellow-500/60 px-4 text-lg font-bold text-white hover:bg-red-900 cursor-pointer">Voltar</button>
            </div>
          </>
        ) : (
          <div className="mt-4 grid gap-3">
            {opcoes.map((o) => (
              <button key={o.titulo} type="button" disabled={!o.chaves.length} onClick={() => setEscolha(o)} className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl border border-red-900 bg-black px-4 py-2 text-left text-lg font-bold text-white hover:border-yellow-500 disabled:opacity-45 cursor-pointer disabled:cursor-default">
                <span>{o.titulo}</span><span className="shrink-0 text-base text-yellow-400">{!o.chaves.length ? 'nenhuma' : o.quais === 'novas' ? quantas(o.chaves.length) : mais(o.chaves.length)}</span>
              </button>
            ))}
            <p className="text-base leading-snug text-zinc-200">Para excluir uma só, toque em Excluir no fim da resposta, na conversa.</p>
          </div>
        )}
      </section>
    </div>
  );
}
