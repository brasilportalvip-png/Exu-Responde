import { TAROT_PLAN, whatsappLink } from '../../server/specialPlans.js';

/** O livro da casa, vendido em PDF. Os números foram contados no próprio arquivo. */
export const LIVRO = {
  title: 'Zé Pelintra Carioca',
  subtitle: 'O livro de Ifá, dos Orixás, dos Guias e da Magia',
  author: 'Flavio Costa',
  price: 387,
  pages: '3.985',
  cover: '/livro-ze-pelintra-carioca.jpg',
};

export const LIVRO_PARTES: Array<[string, string]> = [
  ['Ifá', 'Os 256 odùs, um por um, com itans, conselhos, ebós e o que cada um diz na consulta'],
  ['Orixás e Candomblé', 'Quem é cada orixá, cores, folhas, comidas, fundamentos e a vida no terreiro'],
  ['Exu e Pombagira', 'As 81 oferendas, os assentamentos, os pontos cantados e as falanges'],
  ['Orí e Borí', 'A cabeça, o destino e o rito que cuida dela'],
  ['Ọ̀rúnmìlà e Fundamentos', 'A sabedoria de Ifá por dentro, para quem quer ir fundo'],
  ['Ìyámi e Ògbóni', 'As Mães Feiticeiras e a sociedade dos anciãos'],
  ['Jurema e Catimbó', 'A casa de Zé Pelintra no Nordeste e os Senhores Mestres'],
  ['Doutrina dos Espíritos', 'Mediunidade, vida depois da morte e o caminho da alma'],
  ['Feitiços, Ebós e Magia', 'Banhos, defumações, velas, caminhos e os 666 ebós'],
  ['São Cipriano', 'O grande livro do feiticeiro que virou santo'],
  ['Goetia', 'Os 72 espíritos do rei Salomão, sem fantasia'],
  ['Oráculos', 'Tarot de 78 cartas, baralho cigano, numerologia, Cabala, 72 anjos e mais'],
];

/** O mesmo caixa do livro no site do Zé Pelintra. */
export const LIVRO_PAGAMENTO = 'https://livepix.gg/portalvipbrasil';

/** Mesmo WhatsApp que o site já usa para receber comprovante de pagamento. */
export const linkJaPaguei = whatsappLink(
  TAROT_PLAN,
  'Olá! Paguei o livro Zé Pelintra Carioca (R$ 387) pelo LivePix, no site Exu Responde.\nMeu nome:\nHora do pagamento:\nE-mail para receber o PDF:',
);

/** Dados do livro para o Google (mesma ficha no HTML pronto e na tela). */
export const livroJsonLd = (site: string): Record<string, unknown> => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: `Livro ${LIVRO.title}: ${LIVRO.subtitle}`,
  description: `Livro digital em PDF com ${LIVRO.pages} páginas sobre Ifá, Orixás, Exu, Jurema, São Cipriano, ebós e oráculos.`,
  image: `${site}${LIVRO.cover}`,
  brand: { '@type': 'Brand', name: 'Portal Vip Brasil' },
  offers: { '@type': 'Offer', price: LIVRO.price, priceCurrency: 'BRL', availability: 'https://schema.org/InStock', url: `${site}/#livro` },
});
