import React, { useEffect } from 'react';
import { BookOpen, Check, ExternalLink, MessageCircle } from 'lucide-react';
import { LIVRO, LIVRO_PAGAMENTO, LIVRO_PARTES, linkJaPaguei } from '../data/livro';

const BuyLink: React.FC<{ id: string }> = ({ id }) => (
  <a
    id={id}
    href={LIVRO_PAGAMENTO}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-[#D4AF37] to-amber-600 px-7 py-3 text-base font-extrabold text-black shadow-[0_0_30px_rgba(212,175,55,0.45)] transition-all hover:brightness-110 sm:w-auto"
  >
    <BookOpen className="h-5 w-5" />
    <span className="whitespace-nowrap">Quero o livro por R$ {LIVRO.price}</span>
    <ExternalLink className="h-4 w-4" />
  </a>
);

export const BookOffer: React.FC = () => {
  // Quem chega pelo endereço /#livro cai direto no anúncio
  useEffect(() => {
    if (window.location.hash === '#livro') document.getElementById('livro')?.scrollIntoView();
  }, []);

  return (
    <section id="livro" aria-labelledby="livro_titulo" className="scroll-mt-20 overflow-hidden rounded-3xl border border-yellow-500/60 bg-[linear-gradient(150deg,#3d0808_0%,#0c0303_45%,#050202_100%)] p-6 shadow-2xl shadow-red-950/50 md:p-10">
      <div className="grid items-center gap-8 lg:grid-cols-[320px_1fr] lg:gap-12">
        <div className="mx-auto w-52 sm:w-64 lg:w-full" style={{ perspective: '1100px' }}>
          <img
            src={LIVRO.cover}
            width={640}
            height={905}
            loading="lazy"
            alt="Capa do livro Zé Pelintra Carioca, de Flavio Costa"
            className="w-full rounded-r-lg rounded-l-sm border-l-4 border-[#2a130a] shadow-[18px_22px_45px_rgba(0,0,0,0.75)] transition-transform duration-500 [transform:rotateY(-16deg)] hover:[transform:rotateY(0deg)] motion-reduce:transition-none"
          />
        </div>

        <div>
          <p className="text-sm font-semibold text-[#F5D67A]">O livro que serve de base às respostas de Exu nesta casa</p>
          <h2 id="livro_titulo" className="mt-2 text-3xl font-extrabold leading-tight text-white sm:text-4xl lg:text-5xl" style={{ textWrap: 'balance' } as React.CSSProperties}>
            Exu abre a porteira. O livro mostra o caminho inteiro.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-gray-200">
            O que muita gente de santo passa a vida juntando em cadernos antigos, conversas com os mais velhos e livros esgotados
            está aqui, organizado, em português e na palma da sua mão. São <strong className="text-white">{LIVRO.pages} páginas</strong> que
            vão de Exu e Pombagira aos 256 odùs de Ifá, da Jurema a São Cipriano, dos búzios ao tarot.
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            {[[LIVRO.pages, 'páginas em PDF'], ['81', 'oferendas de Exu e Pombagira'], ['256', 'odùs de Ifá'], ['666', 'ebós reunidos']].map(([n, t]) => (
              <div key={t} className="flex flex-col-reverse justify-end border-l-2 border-[#D4AF37]/60 pl-3">
                <dt className="text-xs text-gray-300">{t}</dt>
                <dd className="text-2xl font-bold tabular-nums text-[#F5D67A]">{n}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center">
            <BuyLink id="btn_comprar_livro" />
            <p className="text-sm leading-snug text-gray-200">
              Sai por <strong className="text-white">menos de 10 centavos a página</strong>.<br />Pagamento único, o livro é seu.
            </p>
          </div>
        </div>
      </div>

      <h3 className="mt-12 text-2xl font-bold text-white">O que tem lá dentro</h3>
      <ol className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {LIVRO_PARTES.map(([title, text]) => (
          <li key={title} className="border-t border-[#D4AF37]/25 pt-3">
            <strong className="text-lg text-[#F5D67A]">{title}</strong>
            <p className="mt-0.5 text-sm leading-relaxed text-gray-300">{text}</p>
          </li>
        ))}
      </ol>

      <div className="mt-12 grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div>
          <h3 className="text-2xl font-bold text-white">Este livro é para você que…</h3>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-gray-200">
            {[
              'Tem Exu como guia e quer conhecer o fundamento dele de verdade.',
              'Joga búzios, tarot ou baralho e quer responder com fundamento, não com achismo.',
              'É de terreiro e quer estudar em casa, no seu tempo, sem depender de recortes da internet.',
              'Está chegando agora e quer entender a religião pela raiz, sem medo e sem preconceito.',
              'Trabalha com atendimento ou conteúdo e precisa de uma base digital de verdade: o texto é pesquisável, dividido em partes e capítulos.',
            ].map((t) => (
              <li key={t} className="flex gap-3"><Check className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" /><span>{t}</span></li>
            ))}
          </ul>
          <blockquote className="mt-6 text-lg italic leading-relaxed text-[#F5D67A]">
            “Homem sábio não é o que sabe tudo. É o que sabe onde procurar.”
          </blockquote>
        </div>

        <div>
          <h3 className="text-2xl font-bold text-white">Como comprar</h3>
          <ol className="mt-4 space-y-4 text-sm leading-relaxed text-gray-200">
            {[
              ['Pague no LivePix', `Toque no botão, informe o valor de R$\u00a0${LIVRO.price},00 e escreva LIVRO na mensagem.`],
              ['Avise que pagou', 'Toque em “Já paguei” e mande no WhatsApp o seu nome, a hora do pagamento e o e-mail onde quer receber.'],
              ['Receba o PDF', 'Com o pagamento conferido, o livro chega no seu e-mail. Leia no celular, no tablet ou no computador.'],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D4AF37] font-bold text-black">{i + 1}</span>
                <span><strong className="block text-base text-white">{t}</strong>{d}</span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
            <BuyLink id="btn_comprar_livro_2" />
            <a
              id="btn_livro_comprovante"
              href={linkJaPaguei}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/60 bg-black/50 px-5 text-sm font-bold text-[#F5D67A] hover:bg-black/80"
            >
              <MessageCircle className="h-4 w-4" /> Já paguei: receber o livro
            </a>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-gray-400">
            Produto digital em PDF, sem versão impressa. A compra do livro não dá créditos no site. Conteúdo de estudo e tradição: não promete resultado e não substitui cuidado médico, psicológico ou jurídico.
          </p>
        </div>
      </div>
    </section>
  );
};
