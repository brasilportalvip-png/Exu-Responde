/**
 * Orixá chamado pelo nome abre a seção dele no livro (que escreve os nomes em iorubá),
 * e o pedido curto procura só as palavras que importam.
 */
import type { BookQuestion } from './bookContextService.js';

export const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const tem = (frase: string, nome: string) => ` ${frase} `.includes(` ${nome} `);

/** Orixá em português → a seção dele no livro, escrita sem acento (o livro usa o nome em iorubá). */
const ORIXAS: Array<{ nomes: string[]; secao: string }> = [
  { nomes: ['exu', 'esu', 'elegbara'], secao: 'esu' },
  { nomes: ['ogum', 'ogun'], secao: 'ogun' },
  { nomes: ['ossain', 'ossaim', 'osanyin'], secao: 'osanyin' },
  { nomes: ['oxossi', 'ososi'], secao: 'osoosi' },
  { nomes: ['obaluaie', 'obaluae', 'omulu', 'omolu'], secao: 'obaluaye' },
  { nomes: ['oxumare', 'osumare'], secao: 'osumare' },
  { nomes: ['xango', 'sango'], secao: 'sango' },
  { nomes: ['iroko', 'iroco'], secao: 'iroko' },
  { nomes: ['logunede', 'logun ede', 'logum ede'], secao: 'logunede' },
  { nomes: ['oxum', 'osun'], secao: 'osun' },
  { nomes: ['iansa', 'oya'], secao: 'oya' },
  { nomes: ['oba'], secao: 'oba' },
  { nomes: ['ewa'], secao: 'ewa' },
  { nomes: ['ibeji', 'ibejis'], secao: 'ibeji' },
  { nomes: ['iemanja', 'yemanja', 'yemoja'], secao: 'yemoja' },
  { nomes: ['nana', 'nana buruque'], secao: 'nana' },
  { nomes: ['oxaguia', 'oxaguian'], secao: 'osagiyan' },
  { nomes: ['oxalufa', 'oxalufan'], secao: 'osalufon' },
  { nomes: ['oxala', 'obatala'], secao: 'obatala' },
  { nomes: ['oduduwa'], secao: 'oduduwa' },
];
const LETRA: Record<string, string> = { a: 'aàáâã', e: 'eèéêẹ', i: 'iìíî', o: 'oòóôõọ', u: 'uùúû', s: 'sṣ', n: 'nǹń' };
/** Título que é esse nome, com qualquer acento do iorubá. */
export const tituloIoruba = (nome: string) =>
  new RegExp(`^${[...nome].map((l) => `${LETRA[l] ? `[${LETRA[l]}]` : l}[\\u0300-\\u036f]*`).join('')}(?=\\s*(\\(|$))`, 'i');
/** O livro escreve os orixás em iorubá: "ebó para Oxóssi" também procura por Ọ̀ṣọ́ọ̀sì. */
export function comNomesDoLivro(texto: string): string {
  const f = simples(texto);
  const extras = ORIXAS.filter((o) => o.nomes.some((n) => tem(f, n)) && !tem(f, o.secao)).map((o) => o.secao);
  return extras.length ? `${texto} ${extras.join(' ')}` : texto;
}
const RODEIO = /\b(quem|qual|que|e|eh|foi|fale|fala|falar|me|sobre|de|do|da|dos|o|a|os|orixas?|pai|mae|mais|conte|conta|explique|explica|significa|signifi(cado)?|livro|diz|ensina|no|na|seu|meu)\b/g;
const RODEIO_DE_PEDIDO = /\b(como|faz|fazer|faco|quais|qual|sao|existe|tem|ter|preciso|quero|queria|gostaria|saber|pode|poderia|posso|ensinar|ensine|para|pra|pro|com|uma?|esse|essa|melhor|mim|por favor)\b/g;
const limpa = (t: string) => t.replace(/\s+/g, ' ').trim();
export const semRodeio = (f: string) => limpa(f.replace(RODEIO, ' '));
/** Só as palavras que importam: "como fazer bori" procura "bori". */
export const palavrasDoPedido = (f: string) => limpa(semRodeio(f).replace(RODEIO_DE_PEDIDO, ' '));

const secaoDoOrixa = (o: { nomes: string[]; secao: string }, take: number): BookQuestion =>
  ({ query: `As divindades ${o.secao} ${o.nomes[0]} orixá`, names: o.nomes, wholeSection: { chapter: /^As divindades \(/i, start: tituloIoruba(o.secao) }, take });

/** "ogum" abre a seção do orixá; "qualidades de Oxum", "filhos de Ogum", "ebó para Oxóssi" abrem a seção e também procuram o pedido. */
export function perguntasDoOrixa(f: string): BookQuestion[] {
  const so = semRodeio(f);
  const inteiro = ORIXAS.find((x) => x.nomes.includes(so) || x.nomes.includes(f));
  if (inteiro) return [secaoDoOrixa(inteiro, 7)];
  const citados = ORIXAS.filter((x) => x.nomes.some((n) => tem(f, n))).slice(0, 2);
  // Nome dentro de um pedido maior ("banho para abrir caminho com ogum") continua sendo busca pelo pedido.
  if (!citados.length || f.split(' ').length > 14) return [];
  const lista: BookQuestion[] = [];
  for (const o of citados) {
    if (/\bqualidades?\b/.test(f)) {
      const titulo = tituloIoruba(o.secao).source.slice(1).replace(/\(\?=.*$/, '');
      lista.push({ query: `As qualidades dos orixás as qualidades de ${o.secao}`, names: o.nomes, wholeSection: { chapter: /^As qualidades dos orix/i, start: new RegExp(`^As qualidades de ${titulo}`, 'i') }, take: 5 });
    } else if (/\b(filh[oa]s?|cor|cores|dia|saudacao|comidas?|come|ferramentas?|dominios?|personalidade|quizilas?|roupas?|simbolos?|historias?|itans?|lendas?)\b/.test(f)) lista.push(secaoDoOrixa(o, 7));
  }
  lista.push({ query: comNomesDoLivro(palavrasDoPedido(f) || so), take: lista.length ? 3 : 5 });
  return lista;
}

/** O que procurar no livro para uma pergunta livre do chat. */
export function perguntasLivres(message: string): BookQuestion[] {
  const f = simples(message);
  const orixa = perguntasDoOrixa(f);
  if (orixa.length) return orixa;
  return [{ query: comNomesDoLivro(f.split(' ').length <= 10 ? palavrasDoPedido(f) || message : message), take: 5 }];
}
