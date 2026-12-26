import React, { useEffect, useRef, useState } from 'react';
import { chamadoDaPorta, palavraDaPorta } from '../data/caminhos';
import { TextoDeExu } from './TextoDeExu';

/** Só os números, com as barras no lugar: digitar é mais rápido que procurar 1970 num calendário. */
export const comBarras = (texto: string) => {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const n = texto.replace(/^(\d)\//, '0$1/').replace(/^(\d{2}\/)(\d)\//, '$10$2/').replace(/\D/g, '').slice(0, 8);
  return [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/');
};
/** "15/05/1990" vira "1990-05-15"; vazio quando o dia não existe no calendário. */
export const diaEscrito = (texto: string) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!m) return '';
  const iso = `${m[3]}-${m[2]}-${m[1]}`, d = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : '';
};

/** Campo de data digitada. Entrega "1990-05-15", ou vazio enquanto o dia não estiver certo. */
export const CampoDeData: React.FC<{ value: string; onChange: (iso: string) => void; className?: string; disabled?: boolean }> = ({ value, onChange, ...resto }) => {
  const [escrito, setEscrito] = useState(() => comBarras(value));
  return <input type="text" inputMode="numeric" autoComplete="bday" placeholder="dia/mês/ano" required value={escrito} onChange={(e) => { const t = comBarras(e.target.value); setEscrito(t); onChange(diaEscrito(t)); }} {...resto} />;
};

/** Exu fala com quem chega antes de pedir cadastro. A conta é feita no aparelho; o dia informado não sai daqui. */
export const PrimeiraPalavra: React.FC<{ onSeguir: (nascimento: string) => void }> = ({ onSeguir }) => {
  const [escrito, setEscrito] = useState('');
  const dia = diaEscrito(escrito);
  const [palavra, setPalavra] = useState<ReturnType<typeof palavraDaPorta> | null>(null);
  const [aviso, setAviso] = useState('');
  const [contando, setContando] = useState(false);
  const cartao = useRef<HTMLDivElement>(null);
  // Leva a pergunta e o botão para dentro da tela, sem esconder o começo da palavra.
  useEffect(() => { cartao.current?.scrollIntoView({ block: 'nearest' }); }, [palavra]);
  const hoje = new Date();
  const limite = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;

  const contar = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso('');
    if (!dia || dia < '1900-01-01' || dia > limite) { setAviso(escrito ? 'Confira: dia, mês e ano com quatro números.' : 'Escreva o dia, o mês e o ano em que você nasceu.'); return; }
    if (`${Number(dia.slice(0, 4)) + 18}${dia.slice(4)}` > limite) { setAviso('Esta casa atende só maiores de 18 anos.'); return; }
    setContando(true);
    try {
      const [{ perfilNatal }] = await Promise.all([import('../../serverlib/pessoa'), new Promise((r) => setTimeout(r, 1_100))]);
      setPalavra(palavraDaPorta(dia, perfilNatal('', dia, null)));
    } catch { setAviso('Não consegui fazer a conta agora. Entre, que eu faço lá dentro.'); } finally { setContando(false); }
  };

  if (palavra) return (
    <div ref={cartao} aria-live="polite" data-testid="palavra-da-porta">
      <div className="exu-surge text-lg leading-7 text-white"><TextoDeExu texto={palavra.conta} /></div>
      <p className="exu-surge mt-4 text-xl font-extrabold leading-snug text-yellow-300" style={{ animationDelay: '1.4s' }}>{palavra.pergunta}</p>
      <button type="button" onClick={() => onSeguir(dia)} className="exu-surge mt-5 min-h-[56px] w-full rounded-xl bg-yellow-500 px-5 text-lg font-extrabold text-black hover:bg-yellow-400 cursor-pointer" style={{ animationDelay: '2.2s' }}>
        Responder a Exu
      </button>
      <p className="mt-3 text-center text-base leading-snug text-zinc-200">Crie a conta, confirme o e-mail e a primeira consulta é por conta da casa. Vale uma por pessoa, por aparelho e por internet.</p>
    </div>
  );
  return (
    <form onSubmit={contar} data-testid="primeira-palavra">
      <p className="text-xl font-bold leading-snug text-white">{chamadoDaPorta()}</p>
      <label className="mt-4 block text-base font-bold text-yellow-300">
        Dia em que você nasceu
        <input type="text" inputMode="numeric" autoComplete="bday" placeholder="dia/mês/ano" value={escrito} onChange={(e) => { setAviso(''); setEscrito(comBarras(e.target.value)); }} className="mt-2 block min-h-[54px] w-full min-w-0 rounded-xl border-2 border-yellow-700 bg-black px-4 text-xl font-bold tracking-wide text-white placeholder:font-normal placeholder:text-zinc-400 focus:border-yellow-400 focus:outline-none" />
      </label>
      {aviso && <p role="alert" className="mt-2 text-base text-amber-300">{aviso}</p>}
      <button type="submit" disabled={contando} className="mt-4 min-h-[56px] w-full rounded-xl bg-yellow-500 px-5 text-lg font-extrabold text-black hover:bg-yellow-400 disabled:opacity-60 cursor-pointer">
        {contando ? 'Exu está fazendo a conta…' : 'Exu, quem sou eu?'}
      </button>
    </form>
  );
};
