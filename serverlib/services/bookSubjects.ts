/**
 * Orixá chamado pelo nome abre a seção dele no livro (que escreve os nomes em iorubá),
 * e o pedido curto procura só as palavras que importam.
 */
import type { BookQuestion } from './bookContextService.js';

export const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** "Exu, …" no começo é só o chamado; o assunto vem depois. Texto já sem acento. */
export const CHAMADO = /^((oi|ola|laroye|salve) )?exu (?=\S)/;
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

/** O orixá citado, para achar a reza e a oferenda dele. */
export const orixaCitado = (message: string) => {
  const f = simples(message).replace(/^((oi|ola|laroye|salve) )?exu /, '');
  const o = ORIXAS.find((x) => x.nomes.some((n) => tem(f, n)));
  return o && { nome: o.nomes[0], secao: o.secao };
};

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

/** Pedido de fazer: ebó, banho, oferenda, reza. No livro, a receita vem como "Para quê" e "O que se faz", ou "Material" e "Como se faz". */
export const PEDE_RECEITA = /\b(ebos?|oferendas?|oferecer|agrad(o|ar)|pades?|banhos?|defum\w+|assentar|limpar|simpatias?|trabalhos? (de|para|pra|espiritual)|feiticos?|amarrac\w+|magias?|rezas?|orac(ao|oes)|preces?|velas?|incensos?|patuas?|amuletos?|talisma\w*|garrafadas?|po (de|para|pra|do|magico)|firmeza|firmar|assentamento|limpeza|descarrego)\b/;
/** Pergunta de fundamento: a pessoa quer aprender o que o livro ensina. */
export const PEDE_ENSINO = /\b(o que (e|sao|significa\w*|quer dizer)|quem (e|foi|sao|eram)|como (se )?(faz|fazer|faco|cuida\w*|usa\w*|joga\w*|firma\w*)|qual (e )?(o|a) (dia|cor|folha|comida|saudacao|historia|significado)|quais|expli\w+|ensin\w+|fale (de|do|da|sobre)|historia|itans?|lendas?|qualidades?|falanges?|significado|odus?|orixas?|preceitos?|quizilas?|folhas?|pontos? cantados?|livro)\b/;

/** Os ebós deste odù no livro dos 666 ebós, um por um. */
const TITULOS_DOS_ODUS = ['', 'Okanran Meji', 'Ejioko', 'Etaogundá', 'Irosun Meji', 'Oxe Meji', 'Obara Meji', 'Odi Meji', 'Ejionile', 'Osá Meji', 'Ofun Meji', 'Owónrin Meji', 'Ejilaxebora', 'Ejiologbon', 'Iká Meji', 'Obeogundá', 'Alafia'];
export const ebosDoOdu = (abertos: number): BookQuestion => ({
  query: `${abertos}º Odu ${TITULOS_DOS_ODUS[abertos]} para quê o que se faz um galo dois pombos preás dendê oferecidos passados no corpo despacha-se`,
  names: [TITULOS_DOS_ODUS[abertos]],
  // Os dezesseis capítulos vêm um atrás do outro: se a busca achar o vizinho, chega-se a este.
  wholeSection: { chapter: new RegExp(`^${abertos}º Odu`, 'i'), start: /./, numero: abertos },
  take: 10, // o maior dos dezesseis capítulos cabe inteiro
});

/** O livro numera 666 ebós, um odù depois do outro: aqui, o primeiro de cada odù (de 1 a 16 búzios). */
const PRIMEIRO_EBO = [1, 45, 78, 121, 163, 200, 245, 282, 338, 378, 405, 440, 488, 531, 586, 631];
const NAO_E_NUMERO_DE_EBO = '(?! (?:dias?|noites?|semanas?|meses|velas?|linhas?|folhas?|ervas?|encruzilhadas?|caminhos?|buzios|reais))';
const EBO_COM_NUMERO = new RegExp(`\\bebos? (?:de |do |da )?(?:numeros? |num |n |no |nr )?((?:\\d{1,3}\\b${NAO_E_NUMERO_DE_EBO}(?: (?:e|ou) | )?)+)`);
/** "E o 268?" depois da lista: só o número, sem mais assunto. */
const SO_O_NUMERO = /^(?:(?:e|eu|quero|me|ensin[ae]r?|mostr[ae]|fal[ae]|expli(?:ca|que)|sobre|como|se|faz|do|de|da|o|a) )*(\d{2,3})(?: passo a passo)?$/;

/** "Ebó 268", "me ensina o ebó número 256": os números que a pessoa pediu, até três. */
export function ebosPedidos(message: string): number[] {
  const f = simples(message).replace(CHAMADO, '').replace(/\b(\d{1,3})o\b/g, '$1');
  const ditos = (EBO_COM_NUMERO.exec(f) || SO_O_NUMERO.exec(f))?.[1].match(/\d+/g) || [];
  return [...new Set(ditos.map(Number))].filter((n) => n >= 1 && n <= 666).slice(0, 3);
}

/** Todos os ebós deste odù (de 1 a 16 búzios), na ordem do livro. O ebó 1 serve em qualquer odù e fica fora. */
export const numerosDoOdu = (abertos: number) =>
  Array.from({ length: (PRIMEIRO_EBO[abertos] ?? 667) - PRIMEIRO_EBO[abertos - 1] }, (_, i) => PRIMEIRO_EBO[abertos - 1] + i).filter((n) => n > 1);

const oduDoEbo = (n: number) => PRIMEIRO_EBO.filter((primeiro) => primeiro <= n).length;

/** Vai direto ao ebó pelo número, no capítulo do odù dele. */
export const eboPeloNumero = (n: number): BookQuestion => {
  // O primeiro vem antes dos odùs, porque serve em qualquer um.
  if (n === 1) return { query: 'Ebó 1 para adquirir sabedoria ler um bom livro introdução do caderno', names: ['Ebó 1'], wholeSection: { chapter: /^a introdu[cç][aã]o do caderno/i, start: /^eb[oó] 1\b/i }, take: 2 };
  const capitulo = ebosDoOdu(oduDoEbo(n));
  return { ...capitulo, wholeSection: { ...capitulo.wholeSection!, keep: new RegExp(`(^|\\n)\\s*${n}( \\([^)]*\\))? (—|[a-zà-ú])`) }, take: 2 };
};

export const regraDoEbo = (ns: number[]) =>
  `A pessoa pediu ${ns.length > 1 ? 'os ebós' : 'o ebó'} pelo número do livro: ${ns.map((n) => `${n} (${n === 1 ? 'serve em qualquer odù' : `odù ${TITULOS_DOS_ODUS[oduDoEbo(n)]}`})`).join(', ')}. Ensine ${ns.length > 1 ? 'cada um' : 'esse ebó'} inteiro, como está no trecho que começa com esse número: para que serve, o material, como se faz e onde se entrega. O que o trecho não disser, diga que o livro não conta. Não troque por outro ebó.`;

/** O que vai em todo ebó de odù, quem passa, a ordem, a entrega, o resguardo e os dias seguintes: a seção inteira. */
export const CUIDADOS_DO_EBO: BookQuestion = {
  query: 'O jogo de búzios os ebós de odù o que vai em todo ebó cuidados como se passa resguardo lugares de entrega',
  names: ['Os ebós de odù'],
  wholeSection: { chapter: /^o jogo de b[uú]zios \(I\)/i, start: /^os eb[oó]s de od[uù]/i },
  take: 11,
};

const MIUDEZAS = /^(eu|que|com|meu|minha|meus|minhas|seu|sua|um|uma|uns|umas|o|a|os|as|de|do|da|dos|das|no|na|em|e|estava|tava|estou|era|foi|fui|ia|tinha|muito|muita|muitos|muitas|hoje|ontem|noite|significa|significado|quer|dizer|qual|isso|ele|ela|me|mim|se|nao|por|para|pra|sonho|sonhos|sonhar|sonhei|sonhando|sonha|uma|vez|sempre|grande|exu)$/;
/** "Sonhei com cobra": as coisas sonhadas, para abrir o verbete certo. */
export function coisasDoSonho(message: string): string[] {
  const f = simples(message).replace(CHAMADO, '');
  const m = /\bsonh(ei|o|os|ar|ando|amos|a)\b(.*)$/.exec(f);
  return m ? [...new Set(m[2].split(' ').filter((w) => w.length > 2 && !MIUDEZAS.test(w)))].slice(0, 6) : [];
}

/** O que procurar no livro para uma pergunta livre do chat. */
export function perguntasLivres(message: string): BookQuestion[] {
  const f = simples(message);
  if (PEDE_RECEITA.test(f)) {
    // "Exu, qual ebó…" é só o chamado; "ebó de Exu" é o assunto, e o livro tem os 25 dele.
    const semChamado = f.replace(/^((oi|ola|laroye|salve) )?exu /, '');
    const deExu = tem(semChamado, 'exu');
    const pedido = deExu ? palavrasDoPedido(semChamado) : comNomesDoLivro(palavrasDoPedido(semChamado).replace(/\bassentar\b/, 'assentamento').replace(/\blimpar\b/, 'limpeza defumação').replace(/\bminha\b/, '') || message);
    return [
      ...(deExu && /\bebos?\b/.test(semChamado) ? [{ query: 'Os 25 ebós de Exu regras material como se faz', names: ['Os 25 ebós de Exu'], wholeSection: { chapter: /^Mais eb[oó]s/i, start: /25 eb[oó]s de Exu/i }, take: 6 }] : []),
      ...(deExu && /\b(oferendas?|agrad\w+|pades?)\b/.test(semChamado) ? [{ query: 'As 81 oferendas as oferendas dos Exus para quem a oferenda onde entregar', names: ['As 81 oferendas'], wholeSection: { chapter: /81 oferendas/i, start: /81 oferendas/i }, take: 5 }] : []),
      { query: `${pedido} para quê o que se faz`, take: 4 }, { query: `${pedido} material como se faz`, take: 4 }];
  }
  const orixa = perguntasDoOrixa(f);
  if (orixa.length) return orixa;
  return [{ query: comNomesDoLivro(f.split(' ').length <= 10 ? palavrasDoPedido(f) || message : message), take: 5 }];
}
