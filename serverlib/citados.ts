/** Coisa do livro chamada pelo nome (carta, número, espírito, anjo, sonho): abre a ficha certa em vez de procurar por palavra solta. */
import { angelByNumber } from '../src/oraculos/angelsEngine.js';
import { LENORMAND_DECK } from '../src/oraculos/baralhoCiganoEngine.js';
import { daimonByNumber } from '../src/oraculos/daimonsEngine.js';
import { FULL_DECK } from '../src/oraculos/tarotEngine.js';
import type { OracleRawResult } from '../src/types/spiritual.js';
import { chapterOf, oracleBookQuestions, type BookQuestion } from './services/bookContextService.js';
import { simples, tituloIoruba } from './services/bookSubjects.js';

const tem = (f: string, nome: string) => ` ${f} `.includes(` ${simples(nome)} `);
const DAIMONS = Array.from({ length: 72 }, (_, i) => daimonByNumber(i + 1));
const ANJOS = Array.from({ length: 72 }, (_, i) => angelByNumber(i + 1));
const semArtigo = (n: string) => simples(n).replace(/^(o|a|os|as) /, '');
const fichas = (raw: unknown) => oracleBookQuestions(raw as OracleRawResult, '');

/** Seções que o livro já traz prontas para um assunto. */
const secao = (chapter: RegExp, start: RegExp, query: string, take: number, extra: Partial<NonNullable<BookQuestion['wholeSection']>> = {}): BookQuestion =>
  ({ query, names: [query], wholeSection: { chapter, start, ...extra }, take });

export function citadosNoLivro(mensagem: string, orixa?: { nome: string; secao: string }): BookQuestion[] {
  const f = simples(mensagem);
  const lista: BookQuestion[] = [];

  const sonho = /\bsonh(ei|o|ar|ava|amos|ou)\b(?: (?:muito|sempre|ontem|hoje|que|com|em|de|estava|vi|via|tinha|um|uma|uns|umas|o|a|os|as|meu|minha|significa|quer|dizer))* (\w{3,})/.exec(f)?.[2];
  if (sonho && !/^(significa|dizer|quer|profetico)/.test(sonho)) {
    const raiz = ({ cobra: 'serpente', cobras: 'serpente', cachorro: 'cao', cachorros: 'cao', defunto: 'morto', falecido: 'morto', morta: 'morto' }[sonho] ?? sonho).replace(/s$/, '');
    const acha = [...raiz].map((l) => ({ a: '[aáàâã]', e: '[eéê]', i: '[ií]', o: '[oóôõ]', u: '[uúü]', c: '[cç]' }[l] ?? l)).join('');
    lista.push(
      secao(/^O significado dos sonhos/i, /./, 'O significado dos sonhos (o dicionário do Capa Preta)', 3, { keep: new RegExp(`•\\s*${acha}`, 'i'), radius: 90 }),
      secao(/^A explicação dos sonhos/i, /./, 'A explicação dos sonhos e aparições noturnas', 2, { keep: new RegExp(acha, 'i') }),
    );
    return lista;
  }
  if (/\b(cigan[oa]|lenormand)\b/.test(f)) {
    const c = LENORMAND_DECK.find((x) => tem(f, semArtigo(x.name)) && !/^cigan/.test(semArtigo(x.name)));
    if (c) lista.push(...fichas({ baralhoCigano: { cards: [{ card: c }] } }));
  } else if (/\b(carta|taro|tarot|arcano)\b/.test(f)) {
    const c = [...FULL_DECK].sort((a, b) => b.name.length - a.name.length).find((x) => tem(f, semArtigo(x.name)));
    if (c) lista.push(...fichas({ tarotSpread: [{ card: c }] }));
  }
  const n = /\b(?:numero|numerologia|destino|caminho de vida|ano pessoal)\D{0,18}\b(11|22|33|[1-9])\b/.exec(f)?.[1];
  if (n) lista.push(chapterOf('O sentido dos números palavras-chave luz sombra', /^(O sentido dos n[uú]meros|Os anos pessoais)/i, 3));
  if (/\b(goetia|daimon|daemon|demonio|espirito|salomao|quem e)\b/.test(f)) {
    const d = DAIMONS.find((x) => x.name.length > 4 && tem(f, x.name));
    if (d) lista.push({ query: `Espírito ${d.name} categoria legiões como aparece o que o livro lhe atribui`, names: [d.name], line: new RegExp(`Nº: ${d.number} — Espírito:`), topic: /72 esp[ií]ritos|goetia/i, take: 1 });
  }
  if (/\b(anjo|genio)\b/.test(f)) {
    const a = ANJOS.find((x) => x.name.length > 3 && tem(f, x.name));
    if (a) lista.push({ query: `Gênio ${a.name} dias que rege influência boa influência contrária`, names: [a.name], line: new RegExp(`Gênio: ${a.number} —`), topic: /g[eê]nios|72 anjos/i, take: 1 });
    if (/\b(orac(ao|oes)|reza|prece|anjo da guarda)\b/.test(f)) lista.push(chapterOf('Poderosa oração ao anjo da guarda para fortalecer o espírito', /^Mais ora[cç][oõ]es de prote[cç][aã]o/i, 2, /anjo da guarda/i));
  }
  if (/\bassent\w+\b/.test(f) && /\b(exu|pombagira|pomba gira)\b/.test(f.replace(/^exu /, ''))) lista.push(secao(/^Os assentamentos de Exu e de Pombagira/i, /./, 'Os assentamentos de Exu e de Pombagira', 7, { radius: 40 }));
  if (/\bfalanges?\b/.test(f)) lista.push(
    secao(/falanges de Exu e Pombagira/i, /^As falanges/i, 'As falanges de Exu e Pombagira de cada orixá', 4),
    { query: 'As falanges dentro das linhas da umbanda', names: ['As falanges dentro das linhas'], take: 2 },
  );
  if (/\b(egum|egun|eguns|egungun|ancestrais)\b/.test(f) && !/\b(ebo|trabalho|amarr\w+|tirar|afastar)\b/.test(f)) lista.push(
    { query: 'Egún os ancestrais quem são', names: ['Egún', 'Egúngún', 'Bàbá Egun'], topic: /eg[uú]n|ancestrais/i, take: 4 },
  );
  if (orixa) {
    if (/\b(rezas?|orac(ao|oes)|prece|cantigas?|oriki|louvor)\b/.test(f)) lista.push(secao(/rezas e cantigas do terreiro/i, tituloIoruba(orixa.secao), 'Oríkìs, rezas e cantigas do terreiro', 4, { radius: 60 }));
    if (/\b(oferend\w+|oferec\w+|agrad\w+|comidas?|presente|dar)\b/.test(f) && orixa.secao !== 'esu') lista.push(secao(/^Mais eb[oó]s/i, /^As oferendas de cada orix/i, 'As oferendas de cada orixá oferenda onde e como', 3));
  }
  return lista;
}

/** Pergunta da vida: além do trecho que as palavras acharem, vai uma receita do livro que sirva ao assunto. */
const PARA_A_VIDA: Record<string, string> = {
  amor: 'banho oferenda Maria Padilha amor união do casal material como se faz',
  dinheiro: 'ebó Exu dinheiro prosperidade comércio clientes vendas material como se faz',
  trabalho: 'Exu ajudar a achar um bom emprego material como se faz',
  familia: 'paz em casa união da família ebó material como se faz',
  protecao: 'Exu afastar o olho-grande inveja feitiço banho de descarrego material como se faz',
  decisao: 'Exu Lọ́nà abrir caminhos escolher o caminho material como se faz',
  geral: 'abertura de caminhos Exu oferenda vela material como se faz',
};
export const receitaPara = (tema: string): BookQuestion[] => (PARA_A_VIDA[tema] ? [{ query: PARA_A_VIDA[tema], take: 3 }] : []);
