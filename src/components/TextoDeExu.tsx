import React from 'react';

const negrito = (linha: string) =>
  linha.split(/\*\*(.+?)\*\*/g).map((parte, i) => (i % 2 ? <strong key={i} className="font-bold text-yellow-300">{parte}</strong> : parte.replace(/(^|\s)\*(\S[^*]*?)\*(?=\W|$)/g, '$1$2')));

/** Mostra a leitura arrumada: título e negrito de verdade, sem sobrar # nem ** na tela. */
export function TextoDeExu({ texto }: { texto: string }) {
  return (
    <>
      {texto.split('\n').map((bruta, i) => {
        const linha = bruta.trimEnd();
        if (/^\s*(-{3,}|\*{3,})$/.test(linha)) return <hr key={i} className="my-3 border-zinc-800" />;
        const titulo = linha.match(/^\s*#{1,6}\s+(.*)$/);
        if (titulo) return <span key={i} className="mt-2 block text-[1.12em] font-bold text-yellow-400">{negrito(titulo[1].replace(/\*\*/g, ''))}</span>;
        if (!linha.trim()) return <span key={i} className="block h-3" />;
        return <span key={i} className="block">{negrito(linha.replace(/^\s*[*-]\s+/, '• '))}</span>;
      })}
    </>
  );
}
