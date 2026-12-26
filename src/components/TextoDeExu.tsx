import React from 'react';

const negrito = (linha: string) =>
  linha.split(/\*\*(.+?)\*\*/g).map((parte, i) => (i % 2 ? <strong key={i} className="font-bold text-yellow-300">{parte}</strong> : parte.replace(/(^|\s)\*(\S[^*]*?)\*(?=\W|$)/g, '$1$2')));

/** Mostra a leitura arrumada: título e negrito de verdade, sem sobrar # nem ** na tela. */
export function TextoDeExu({ texto, chegando = false }: { texto: string; chegando?: boolean }) {
  // A palavra que acabou de chegar aparece trecho por trecho; o texto inteiro já está na página.
  let trecho = 0;
  const surge = () => (chegando ? { className: ' exu-surge', style: { animationDelay: `${Math.min(trecho++ * 0.9, 9)}s` } } : { className: '', style: undefined });
  return (
    <>
      {texto.split('\n').map((bruta, i) => {
        const linha = bruta.trimEnd();
        if (/^\s*(-{3,}|\*{3,})$/.test(linha)) return <hr key={i} className="my-3 border-zinc-800" />;
        const titulo = linha.match(/^\s*#{1,6}\s+(.*)$/);
        if (!titulo && !linha.trim()) return <span key={i} className="block h-3" />;
        const s = surge();
        if (titulo) return <span key={i} style={s.style} className={`mt-2 block text-[1.12em] font-bold text-yellow-400${s.className}`}>{negrito(titulo[1].replace(/\*\*/g, ''))}</span>;
        return <span key={i} style={s.style} className={`block${s.className}`}>{negrito(linha.replace(/^\s*[*-]\s+/, '• '))}</span>;
      })}
    </>
  );
}
