/** O odù da vida (ọmọ odù), jogado como o livro ensina e guardado na conta, e os trabalhos do odù que saiu, sem deixar nenhum de fora. */
import { MERINDILOGUN_ODUS } from '../src/oraculos/buziosEngine.js';
import { namedOdu } from '../src/oraculos/chatOracle.js';
import { ifaOdu } from '../src/oraculos/ifaEngine.js';
import { MEJI_DOS_BUZIOS, type BookQuestion } from './services/bookContextService.js';
import { numerosDoOdu } from './services/bookSubjects.js';
import { jogarOmoOdu, oduDasMaos, omoOduValido, type OmoOdu } from '../src/oraculos/omoOdu.js';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const MEU_ODU = /\b(meu|minha|meus) (\w+ ){0,2}odus?\b|\bodus? (\w+ ){0,3}(me (rege|regem|governa|acompanha)|rege (a )?minha vida|da minha vida|(que )?eu (nasci|sou|carrego)|(em )?que (eu )?nasci)\b|\b(qual|que) odu (eu )?(sou|nasci|carrego|pertenco)\b|\bsou (filh[oa] )?de (qual|que) odu\b|\bomo odu\b|\bodus? (de|do) (meu )?nascimento\b/;
const DA_VIDA = /\b(verdadeir[oa]|nascimento|nasci|pessoal|de cabeca|regente|destino|omo odu)\b|\bvida\b/;
const DO_MOMENTO = /\b(hoje|agora|amanha|semana|mes|ano|momento|do dia|fim de semana)\b/;

/** "Qual meu odù verdadeiro?" quer o odù da vida; "meu odù de hoje" quer a caída do momento. */
export function pedeOduDaVida(mensagem: string): boolean {
  const t = plano(mensagem);
  return MEU_ODU.test(t) && (DA_VIDA.test(t) || !DO_MOMENTO.test(t));
}

/** Joga uma vez e guarda na conta: quem pergunta de novo recebe o mesmo odù. */
export async function oduDaVida(db: any, uid: string): Promise<{ odu: OmoOdu; novo: boolean }> {
  const ref = db.collection('users').doc(uid);
  return db.runTransaction(async (t: any) => {
    const guardado = (await t.get(ref)).data()?.omoOdu;
    if (omoOduValido(guardado)) return { odu: { maos: guardado.maos, pontos: guardado.pontos, em: guardado.em }, novo: false };
    const odu = jogarOmoOdu();
    t.update(ref, { omoOdu: odu });
    return { odu, novo: true };
  });
}

const DE_EGUN = new Set([4, 9, 10, 11, 13]);
const DE_EXU = new Set([1, 6, 7, 11]);
const PONTOS = ['Norte', 'Sul', 'Leste', 'Oeste'];

/** Vale para todo odù que sai: o que é do livro, de quem é e o que não se inventa. */
export const FIEL_AO_ODU = `FIEL AO LIVRO
- Só escreva "o livro ensina", "o livro diz", "o livro manda" ou "o itan conta" para o que está nos trechos. De cada perna, sozinha, diga só o nome: o que ela quer dizer por si é capítulo de outro odù.
- Sem cortes: feiticeira, àjẹ́, Egún, morte, prisão, traição, pobreza e doença vão com a palavra do livro, como aviso do odù e não como sentença. É proibido trocar por "forças invisíveis", "perturbações", "instabilidade", "desgaste" ou outra palavra mansa.
- Quando o livro fala da mulher, do homem não iniciado, do awo, do afilhado ou dos filhos de um orixá, diga de quem ele fala. Não passe para quem pergunta o que é de outro.
- Itan é história do livro: não reconte, não cite pela metade e não tire moral dele. Quem escreve o itan inteiro é o site.
- Não diga que um trabalho só pode ser feito por babaláwo ou sacerdote, nem que é "maior" ou proibido, se o trecho não disser isso dele.
- Fale simples e direto. Nada de "itan sagrado", "vale firmar", "condutas mandatórias", "rito", "axé da mãe das águas" nem frase de missa. Chame a pessoa só pelo primeiro nome, com letra maiúscula, uma vez.`;

/** Regra do opelê: o odù que caiu agora responde à pergunta; não é o da vida da pessoa. */
export const REGRA_DO_OPELE = `Este odù é o que caiu agora, no opelê, para esta pergunta; não é o odù de nascimento da pessoa. Os preceitos e as proibições são dos filhos deste odù: diga assim, e não "o seu tabu". Se ela chamou de "meu odù", explique essa diferença em uma frase e diga que o odù da vida se acha com oito mãos de búzios: basta perguntar "qual é o meu odù de nascimento?".
${FIEL_AO_ODU}`;

/** O método e quem confirma o odù, como estão na Parte V. */
export const ENTRADAS_DO_ODU_DA_VIDA: BookQuestion[] = [
  { query: 'Como achar o ọmọ odù, o odù de uma vida', wholeSection: { chapter: /^o jogo de b[uú]zios \(I\)/i, start: /^como achar o/i, radius: 60 }, take: 3 },
  { query: 'O caminho até babaláwo Ìsẹ̀fá primeira iniciação odù pessoal proibições', names: ['O caminho até babaláwo'], take: 1 },
];

export function mesaDoOduDaVida({ odu, novo }: { odu: OmoOdu; novo: boolean }, fuso: string) {
  const ifa = oduDasMaos(odu.maos);
  const nome = (n: number) => `${MERINDILOGUN_ODUS[n].name} (${n})`;
  const lado = (inicio: number) => [0, 2, 4, 6].map((i) => odu.maos[inicio + i]).map((n) => `${n} → ${n % 2 === 0 ? 'I' : 'II'}`).join(', ');
  const ligados = odu.pontos.flatMap((n) => (DE_EXU.has(n) || DE_EGUN.has(n) ? [`${nome(n)} é ligado a ${[DE_EXU.has(n) && 'Exu', DE_EGUN.has(n) && 'Egún'].filter(Boolean).join(' e a ')}`] : []));
  const dia = new Date(odu.em).toLocaleDateString('pt-BR', { timeZone: fuso });
  const maos = (inicio: number) => [0, 2, 4, 6].map((i) => odu.maos[inicio + i]);
  const tracos = (inicio: number) => maos(inicio).map((n) => (n % 2 === 0 ? 'I' : 'II')).join(', ');
  const de = (n: number) => { const a = [DE_EXU.has(n) && 'Exu', DE_EGUN.has(n) && 'Egún'].filter(Boolean).join(' e a '); return a ? `, ligado a ${a}` : ''; };
  return {
    ifa,
    abertura: [
      `O seu odù é **${ifa.name}**. Ele saiu ${novo ? 'agora' : `em ${dia}`}, nas oito mãos de búzios que o livro ensina. Está guardado na sua conta, aqui no site, e não muda.`,
      `**Como saiu:** as mãos abriram ${odu.maos.slice(0, -1).join(', ')} e ${odu.maos[7]} búzios. Número par é traço simples (I); ímpar é traço duplo (II). A coluna da direita, com a 1ª, a 3ª, a 5ª e a 7ª mãos (${maos(0).join(', ')}), deu ${tracos(0)}: é ${ifa.right}. A coluna da esquerda, com a 2ª, a 4ª, a 6ª e a 8ª (${maos(1).join(', ')}), deu ${tracos(1)}: é ${ifa.left}. As duas juntas formam ${ifa.name}.`,
      `**Os quatro pontos**, que o livro manda abrir antes das mãos: ${odu.pontos.map((n, i) => `${PONTOS[i]}, ${nome(n)}${de(n)}`).join('; ')}. Eles não mudam o seu odù.`,
      'O livro diz também que odù não se tira por data de nascimento nem por conta, e que na casa de Ifá a pessoa conhece o seu no Ìsẹ̀fá, a primeira iniciação, com o babaláwo.',
    ].join('\n\n'),
    regra: `A PESSOA QUER SABER O ODÙ DA VIDA DELA. O livro da casa ensina a achar esse odù, o ọmọ odù, com oito mãos de búzios. O jogo foi feito de verdade, ${novo ? 'agora' : `em ${dia}, e está guardado na conta dela: não se joga outra vez, porque ele rege a vida inteira`}.
O QUE SAIU
- Antes, os quatro pontos: ${odu.pontos.map((n, i) => `${PONTOS[i]}, ${nome(n)}`).join('; ')}. ${ligados.length ? `${[...new Set(ligados)].join('; ')}.` : 'Nenhum deles é ligado a Exu nem a Egún.'}
- As oito mãos deram ${odu.maos.join(', ')} búzios abertos. Par é traço simples (I); ímpar, duplo (II).
- Coluna da direita (1ª, 3ª, 5ª e 7ª mãos): ${lado(0)}. Deu ${ifa.right}, a primeira perna.
- Coluna da esquerda (2ª, 4ª, 6ª e 8ª mãos): ${lado(1)}. Deu ${ifa.left}, a segunda perna.
- O ỌMỌ ODÙ DELA É ${ifa.name}. Não troque nem diga que saiu outro.
COMO RESPONDER
O site já escreveu, antes da sua fala, o nome do odù, as mãos, as colunas, os pontos e o Ìsẹ̀fá. Não repita nada disso: comece direto pelo que ${ifa.name} é e pelo que ele diz desta pessoa. Aqui o que o livro diz dos filhos deste odù vale para ela.
${FIEL_AO_ODU}`,
  };
}

const E_TRABALHO = /\b(trabalhos?|ebos?|amasi|banhos?|ase|amuletos?|segurancas?|segredos?|colar|remedios?|protecao|folhas?)\b/;
/** O Èṣù do odù se assenta, não é ebó: vai pelo nome, e inteiro para quem pedir. */
const E_ASSENTAMENTO = /^\d+ (os |elegba e )?esu( d[eo]|$)/;
const NAO_E_TRABALHO = /^(\d+ )?(\w )?(rezas?|as rezas|o que|itans?|preceitos?(?! e trabalhos)|resumo|fundamentos?|o misterio|codigo)\b/;
/** O perigo que o livro não explica vai dito no fim, uma vez. */
const CUIDADOS: Array<[RegExp, string]> = [
  [/p[oó]lvora/i, 'Pólvora queima e explode: não se acende dentro de casa, nem perto de criança ou bicho.'],
  [/azougue|merc[uú]rio/i, 'Azougue é mercúrio e envenena, ainda mais no fogo: não acenda, não respire o vapor e não toque com a mão.'],
  [/osso[^.]*humano|cr[aâ]nio humano|(osso|p[oó]) de (leri )?egun|leri egun|terra d[ae] sepultura/i, 'Mexer em sepultura ou tirar osso ou terra dela é crime: isso é parte do awo que assenta, não se faz por conta própria.'],
  [/vidro mo[ií]do/i, 'Vidro moído corta por dentro: não encoste na boca, no olho nem na comida.'],
  [/comigo-ningu|mamona|trombeta|espirradeira|cr[oó]ton|cansan[cç][aã]o|aristolochia/i, 'Tem planta aí que queima a pele ou envenena: não se bebe e não se põe em olho nem em ferida.'],
  [/(comida|bebida|caf[eé]|suco|vinho|sopa)[^.;]{0,40}\b(d[aeo]s? (pessoa|homem|mulher|marido|esposa|rival|inimig[oa]|amad[oa])|del[ea])\b|d[eê](-lhe)? (de|para el[ea]|[àa]o? (pessoa|homem|marido|mulher))[^.;]{0,12} (beber|comer|tomar)/i, 'Não ponha nada na comida nem na bebida de outra pessoa sem ela saber: pode fazer mal a ela, e é crime.'],
  [/\bbeb(e|er|ida)\b|toma(m)?-se (?!banho)|\btomar (?!banho)|tomad[oa]|para comer|comid[oa] pel|ch[aá]\b|sopa|garrafada|doses/i, 'O que for de beber ou comer, mostre antes a um médico, ainda mais se for grávida, criança ou quem toma remédio.'],
];
/** Os avisos que cabem nestes textos do livro, sem repetir. */
export const avisosDe = (textos: string[]) => CUIDADOS.filter(([rx]) => textos.some((t) => rx.test(t))).map(([, aviso]) => aviso);
const FRACAS = new Set('para com sem dos das deste desta odu trabalho trabalhos ebo pelo pela uma que contra quando atras dar das dos nao por com sem seu sua este'.split(' '));

export interface Trabalho { titulo: string; texto: string; assentamento?: boolean }

/** O livro foi guardado em pedaços, e o começo de um repete o fim do outro: a emenda tira a repetição. */
function juntar(antes: string, texto: string, entre = ' '): string {
  const a = antes.replace(/…$/, '').trimEnd();
  const t = texto.replace(/^•?\s*…/, '').trimStart();
  for (let n = Math.min(260, a.length, t.length); n >= 15; n--) if (a.endsWith(t.slice(0, n))) return a + t.slice(n);
  return a ? `${a}${entre}${t}` : t;
}

/** As partes pedidas do capítulo deste odù, cada uma inteira e na ordem do livro.
 * O mesmo trecho pode vir com o autor e a tradição na etiqueta, antes do capítulo: por isso o começo dela se repete na busca. */
function secoesDoCapitulo(livro: string, odu: string, quer: (secao: string) => boolean, entre = ' '): Map<string, string> {
  const alvo = plano(odu);
  const secoes = new Map<string, string>();
  // Num capítulo o livro abre um subtítulo no meio, e o resto fica debaixo dele: quem diz de quem é, é "O que … diz na consulta".
  const seus = new Set([...livro.matchAll(/^\d+\. \[(?:[^|\]]*\| )+?([^|\]]*?) › \d+\. O que ([^|\]]*?) diz na consulta \|/gm)].filter((m) => plano(m[2]) === alvo).map((m) => m[1]));
  for (const linha of livro.split('\n')) {
    const m = /^\d+\. \[(?:[^|\]]*\| )+?([^|\]]*?) › ([^|\]]*?) \| [^\]]*\]: "([\s\S]*)"$/.exec(linha);
    if (!m) continue;
    // Em dois Méjì do livro as partes viraram capítulos numerados: "8. Trabalhos de Ọ̀ṣẹ́ Méjì".
    const partido = /^\d+(-\w)?\.\s/.test(m[1]);
    const secao = partido ? m[1] : m[2];
    // Nesses dois, a parte dos preceitos veio sem o nome do odù: "5. Preceitos e proibições".
    if (partido ? !(` ${plano(m[1])} `.includes(` ${alvo} `) || (/^\d+\. Preceitos( e proibições)?$/.test(m[1]) && /Parte I — Ifá/.test(linha.slice(0, 120)) && / meji$/.test(alvo))) : plano(m[1].replace(/\(.*$/, '')) !== alvo && !seus.has(m[1])) continue;
    if (!quer(plano(secao))) continue;
    const texto = (entre === ' ' ? m[3].replace(/\s*¶\s*/g, ' ') : m[3]).replace(/\[Página \d+\]\s*/g, '');
    const antes = secoes.get(secao);
    secoes.set(secao, antes ? juntar(antes, texto, entre) : texto);
  }
  return secoes;
}

/** Os trabalhos do capítulo deste odù que vieram nos trechos do livro, um por um. */
export function trabalhosDoCapitulo(livro: string, odu: string): Trabalho[] {
  const secoes = secoesDoCapitulo(livro, odu, (secao) => E_ASSENTAMENTO.test(secao) || (E_TRABALHO.test(secao) && !NAO_E_TRABALHO.test(secao)));
  return [...secoes].flatMap(([secao, texto]) => {
    if (E_ASSENTAMENTO.test(plano(secao))) return [{ titulo: secao.replace(/^\d+(-\w)?\.\s*/, '').trim(), texto: texto.trim(), assentamento: true }];
    // "1. Banho. Banhos com…  2. Para agradar Ọ̀ṣun. Dezesseis…": cada número é um trabalho.
    const inicios: number[] = [];
    for (let n = 1, de = 0; ; n++) {
      const achou = new RegExp(`(^|\\s)${n}\\. (?=\\p{Lu}|“)`, 'u').exec(texto.slice(de));
      if (!achou) break;
      inicios.push(de + achou.index);
      de += achou.index + achou[0].length;
    }
    if (!inicios.length) return [{ titulo: secao.replace(/^\d+(-\w)?\.\s*/, '').trim(), texto: texto.trim() }];
    // O que o livro explica antes do primeiro número também vai.
    const abre = texto.slice(0, inicios[0]).trim();
    const itens = inicios.map((i, k) => {
      const item = texto.slice(i, inicios[k + 1]).trim().replace(/^\d+\.\s*/, '');
      const fim = item.search(/[.:]\s/);
      return fim > 0 && fim < 110 ? { titulo: item.slice(0, fim), texto: item.slice(fim + 1).trim() } : { titulo: item.slice(0, 80).replace(/\s\S*$/, ''), texto: item };
    });
    return abre ? [{ titulo: secao.replace(/^\d+(-\w)?\.\s*/, '').trim(), texto: abre }, ...itens] : itens;
  });
}

/** Pediu ebó, banho, amuleto, trabalho? "Meu trabalho" e "arrumar trabalho" são emprego; reza não é trabalho. */
export const pedeTrabalho = (pergunta: string) => {
  const f = plano(pergunta);
  return /\b(ebos?|oferendas?|despachos?|banhos?|amuletos?|segurancas?|patuas?|amasi|sacudimentos?|assentar|assentamentos?|simpatias?|feiticos?|amarrac\w+|magias?|descarrego|trabalhos (?!escolar)|trabalhos$|trabalhos? (de|para|pra|espiritual))\b/.test(f)
    || /^trabalho\b/.test(f) || /\b(ensin\w+|receita|faz|faco|fazer|passa)\b[a-z ]{0,20}\btrabalho\b/.test(f);
};

const palavrasDe = (t: string) => [...new Set(plano(t.replace(/\(.*?\)/g, ' ')).split(' ').filter((w) => w.length > 3 && !FRACAS.has(w)))];
/** Palavras inteiras do título: "encontrar" não vale por "encontrou", senão um trabalho esquecido passa por citado. */
const pediu = (pergunta: string, titulo: string) => {
  const p = new Set(plano(pergunta).replace(/\bexu\b/g, 'esu').split(' '));
  const t = plano(titulo.replace(/\(.*?\)/g, ' ').replace(/^.*?:\s*(?=Èṣù )/, '')).replace(/\bexu\b/g, 'esu').split(' ').filter((w) => w.length > 2 && !FRACAS.has(w));
  return t.length > 0 && t.filter((w) => p.has(w)).length / t.length >= 0.6;
};
/** A resposta fecha com pergunta? Ela continua sendo a última linha. */
function antesDaPergunta(texto: string, bloco: string): string {
  const paragrafos = texto.trimEnd().split(/\n{2,}/);
  const fecho = paragrafos.length > 1 && /\?\s*\**\s*$/.test(paragrafos[paragrafos.length - 1]) ? paragrafos.pop() : undefined;
  return [...paragrafos, bloco, ...(fecho ? [fecho] : [])].join('\n\n');
}

/** No odù da vida os preceitos são de quem pergunta: vão todos, com as palavras do livro. */
export function escreverPreceitos(texto: string, livro: string, odu: string, comTrabalhos = false): string {
  // Num capítulo o livro junta "Preceitos e trabalhos": se os trabalhos já vão, essa parte vai com eles.
  const secoes = secoesDoCapitulo(livro, odu, (secao) => /^(\d+ )?(\w )?preceitos?\b/.test(secao) && !(comTrabalhos && /trabalhos/.test(secao)));
  const itens = [...secoes.values()].flatMap((t) => t.split(/\s*•\s*|\s+(?=Código de ética)/)).map((t) => t.trim()).filter(Boolean);
  if (!itens.length) return texto;
  return antesDaPergunta(texto, `**Os preceitos de ${odu}, como está no livro**\n${itens.map((t) => (/^[^.]{1,40}:$/.test(t) ? `- **${t}**` : `- ${t}`)).join('\n')}`);
}

/** Se o livro liga este Méjì ao jogo de búzios, há também os ebós numerados dele, na Parte IX. */
function numerados(odu: string): string {
  const abertos = Object.keys(MEJI_DOS_BUZIOS).map(Number).find((n) => ifaOdu(MEJI_DOS_BUZIOS[n], MEJI_DOS_BUZIOS[n]).name === odu);
  const n = abertos ? numerosDoOdu(abertos) : [];
  return n.length ? `Entre os 666 ebós do livro, os deste odù são do ${n[0]} ao ${n[n.length - 1]}: para ver todos, peça "ebós do odu ${abertos}".` : '';
}

/** O livro deu só o número e a receita: o começo dela serve de nome na lista, mas não se escreve duas vezes. */
const semNome = (t: Trabalho) => t.texto.startsWith(t.titulo);
const rotulo = (t: Trabalho) => (semNome(t) ? `${t.titulo.replace(/[,;:\s]+$/, '').replace(/;/g, ',')}…` : t.titulo);
const ESPACO = 5_000;
/** Pediu ebó: os trabalhos do capítulo saem todos, com as palavras do livro. Se ela disse o nome de um, vem esse inteiro e os outros pelo nome. */
export function escreverTrabalhos(texto: string, livro: string, odu: string, pergunta = '', nomes: string[] = []): string {
  const todos = trabalhosDoCapitulo(livro, odu);
  if (!todos.length) return texto;
  const semOdu = plano(pergunta).replace(plano(odu), ' ');
  const escolhidos = nomes.length ? todos.filter((t) => nomes.includes(t.titulo)) : todos.filter((t) => pediu(semOdu, t.titulo.replace(odu, ' ')));
  let usado = 0;
  const inteiros = (escolhidos.length ? escolhidos : todos.filter((t) => !t.assentamento)).filter((t, i) => (usado += t.titulo.length + t.texto.length) <= ESPACO || i === 0);
  const soNome = todos.filter((t) => !inteiros.includes(t));
  const cuidados = avisosDe(inteiros.map((t) => `${t.titulo}. ${t.texto}`));
  return antesDaPergunta(texto, [
    !inteiros.length ? '' : `**${inteiros.length === 1 ? 'O trabalho' : 'Os trabalhos'} de ${odu}, como está no livro**\n${inteiros.map((t) => (semNome(t) ? `- ${t.texto}` : `- **${t.titulo}:** ${t.texto}`)).join('\n')}`,
    cuidados.length ? `**Cuidado:** ${cuidados.join(' ')}` : '',
    soNome.length ? `**O livro traz ainda em ${odu}:** ${soNome.map((t) => rotulo(t)).join('; ')}. Para receber um deles inteiro, escreva a palavra trabalho, o nome dele e o odù.` : '',
    escolhidos.length ? '' : numerados(odu),
  ].filter(Boolean).join('\n\n'));
}

const DA_MULHER = /prostitui|esterilidade|aborto|menstru|[uú]tero|vagina|gravid|parto/i;

/** `fato`: linha de "O que aconteceu neste odù", sem a história inteira. */
export interface Itan { titulo: string; texto: string; fato?: boolean }
/** Verbo no passado conta a história, não dá nome a ela: "Ele fez e venceu". */
const CONTA = /(?<!\p{L})(?:foi|foram|fez|era|disse|deu|veio|pôs|quis|pediu|(?!escrava)\p{L}{2,}(?:ou|eu|iu|aram|eram|iram|ava|avam|iam))(?!\p{L})/iu;
const DO_ODU = /^(?:Aqui|Neste (?:odù|caminho|signo)|Foi (?:aqui|neste))(?!\p{L})|^.{0,120}(?:foi jogado|jogou para|consultou Ifá)/u;
function tituloDoItan(paragrafo: string, fatos: boolean): string {
  const doisPontos = fatos || paragrafo.startsWith('-') ? /^[-•]\s*([^:.“]{3,90}):\s/u.exec(paragrafo) : null;
  if (doisPontos) return doisPontos[1].trim();
  const m = /^(?:[-•]\s*)?(\p{Lu}[^.!?“]{2,110}[.!?])\s+(?=[\p{Lu}“"(])/u.exec(paragrafo);
  if (!m || /^(?:Assim|Então|Depois|Isso|Ele|Ela|Daí|Desde|A quem|Significado|Aqui|Neste|Nesse|Por este|Foi|Nasc\p{L}+|É)(?!\p{L})/u.test(m[1])) return '';
  // "O bicho que quis saber…" é nome; "Ele quis saber" já é a história.
  const semRelativa = m[1].replace(/(?<!\p{L})(?:que|quem|como|por que|onde)(?!\p{L}).*$/iu, '');
  return !CONTA.test(semRelativa) || DO_ODU.test(paragrafo.slice(m[0].length)) ? m[1].replace(/\.$/, '') : '';
}
/** As histórias do capítulo, uma por uma e inteiras. "¶" é a quebra de parágrafo do livro; a página nova também quebra, no meio da história. */
export function itansDoCapitulo(livro: string, odu: string): Itan[] {
  const secoes = secoesDoCapitulo(livro, odu, (secao) => /\bitans?\b|\baconteceu\b/.test(secao), ' ¶ ');
  const itans: Itan[] = [];
  const ordem = [...secoes].sort(([a], [b]) => Number(/aconteceu/i.test(a)) - Number(/aconteceu/i.test(b)));
  for (const [secao, texto] of ordem) {
    const fatos = /aconteceu/i.test(secao);
    let atual: Itan | undefined;
    for (const p of texto.split(/\s*¶\s*/).map((t) => t.trim()).filter(Boolean)) {
      if (/^Os versos do Oráculo[^.]*:$/.test(p)) { atual = undefined; continue; }
      const acabou = !atual || !atual.texto || /[.!?…”"»)]$/.test(atual.texto);
      const soTitulo = acabou && /^\D*\d*\W*Dois itans/i.test(secao) && /^\p{Lu}[^.]{5,100}\.$/u.test(p);
      const titulo = soTitulo ? p.slice(0, -1) : acabou && !/^\p{Ll}/u.test(p) ? tituloDoItan(p, fatos) : '';
      if (titulo) itans.push((atual = { titulo, texto: soTitulo ? '' : p.replace(/^[-•]\s*/, '').slice(titulo.length).replace(/^[.:]\s*/, '').trim(), ...(fatos ? { fato: true } : {}) }));
      else if (!atual || (fatos && p.startsWith('•'))) itans.push((atual = { titulo: '', texto: p.replace(/^[-•]\s*/, ''), ...(fatos ? { fato: true } : {}) }));
      else atual.texto += !atual.texto ? p : /[.!?…:”"»)]$/.test(atual.texto) && !/^\p{Ll}/u.test(p) ? `\n\n${p}` : ` ${p}`;
    }
  }
  return itans;
}
const TAMANHO_DO_ITAN = 6_000;
/** Os que podem ser escolhidos: história inteira, que caiba na resposta. */
function paraEscolher(itans: Itan[]): Itan[] {
  const cabem = itans.filter((i) => !i.fato && i.texto.length <= TAMANHO_DO_ITAN);
  const contados = cabem.filter((i) => i.titulo && i.texto.length >= 150);
  return contados.length ? contados : cabem;
}
/** Em alguns capítulos o livro não conta história: lista o que aconteceu no odù. Vai a lista toda. */
const blocoDosFatos = (itans: Itan[], odu: string) => `**O que aconteceu em ${odu}, como está no livro**\n${itans.map((i) => `- ${i.titulo ? `**${i.titulo}:** ` : ''}${i.texto}`).join('\n')}`;
const nomeDoItan = (i: Itan) => i.titulo || `${i.texto.split(/\s+/).slice(0, 9).join(' ')}…`;

/** "Natureza: …", "Folhas: …": na abertura do capítulo o livro põe um campo atrás do outro no mesmo parágrafo. */
const CAMPO = /(?<=[.!?)”]\s)(?=(?:Família|Natureza|Orixás e forças|Lugar na ordem de Ifá|Mistério|Governa no corpo|Padrinho|Regente|Dia de força|Cor(?:es)?|Quem fala|Proteção|Ponto cardeal|Domínio|Força|Ervas do signo|Missão(?: do odù)?|Símbolo esotérico|Morada simbólica|Sentido(?: do sinal)?|Planta do odù|Pássaro do odù|Donos do odù|Èṣù do odù|Caminho de [^:.]{2,30}|Folhas?(?: [^:.]{2,15})?|(?:Outros? )?[Nn]omes?(?: [^:.]{2,30})?|Título(?: [^:.]{2,25})?): )/u;
/** Os parágrafos de uma parte do capítulo. A página nova quebra no meio da frase: aí o pedaço continua o de antes. */
function paragrafosDe(texto: string): string[] {
  const saida: string[] = [];
  const comMarca = /•\s/.test(texto);
  for (const p of texto.split(/\s*¶\s*|\s*(?=•\s)/).flatMap((t) => (comMarca ? [t] : t.split(CAMPO))).map((t) => t.trim()).filter(Boolean)) {
    const antes = saida[saida.length - 1];
    // O desenho do sinal, linha por linha, fica junto de "Sinal no opelê".
    if (antes && /^(?:I{1,2} ){7}I{1,2}$/.test(p)) { saida[saida.length - 1] = `${antes} (${p.split(' ').reduce((a, t, i) => a + (i ? (i % 2 ? ' ' : ' / ') : '') + t, '')})`; continue; }
    // Parágrafo sem marca e sem nome, numa lista marcada, continua o item de cima.
    if (antes && comMarca && !/^[•-]/.test(p) && !/^[^:.!?“]{2,95}:\s/u.test(p)) { saida[saida.length - 1] = `${antes} ${p}`; continue; }
    if (antes && !/^[•-]/.test(p) && (p.startsWith('—') || !/[.!?…:;”"»)]$/.test(antes) || /^\p{Ll}/u.test(p))) saida[saida.length - 1] = `${antes} ${p}`;
    else saida.push(p);
  }
  return saida;
}
const emLista = (texto: string) => paragrafosDe(texto).map((p) => {
  const t = p.replace(/^[•-]\s*/, '');
  const m = /^([^:.!?“]{2,95}):\s+(?=\S)/u.exec(t);
  return /^[^.!?]{2,95}:$/.test(t) ? `- **${t}**` : m ? `- **${m[1]}:** ${t.slice(m[0].length)}` : `- ${t}`;
}).join('\n');
const AVISO = 'O que há de perigo aí é aviso, não sentença.';
const E_CONSULTA = /\bdiz\b.*\bconsulta\b/;
/** O que o odù diz: é a leitura em si, e por isso sai inteira. */
export function blocoDaConsulta(livro: string, odu: string): string {
  const texto = [...secoesDoCapitulo(livro, odu, (s) => E_CONSULTA.test(s), ' ¶ ').values()].join(' ¶ ');
  return texto ? `**O que ${odu} diz na consulta, como está no livro**\n${emLista(texto)}\n\n${AVISO}` : '';
}
/** Reza, mistério, o que nasceu: as partes que não vão na leitura, cada uma pelo nome. */
export function outrasPartes(livro: string, odu: string): Array<{ nome: string; texto: string }> {
  const fora = (s: string) => E_CONSULTA.test(s) || /\bresumo\b|\bitans?\b|\baconteceu\b|\bpreceitos?\b/.test(s) || E_ASSENTAMENTO.test(s) || (E_TRABALHO.test(s) && !NAO_E_TRABALHO.test(s));
  return [...secoesDoCapitulo(livro, odu, (s) => !fora(s), ' ¶ ')].map(([secao, texto]) => ({ nome: secao.replace(/^\d+(-\w)?\.\s*/, '').trim(), texto }));
}
const nomeDaParte = (nome: string, odu: string) => plano(nome.replace(/\(.*?\)/g, ' ').replace(/:.*$/, '')).replace(plano(odu), ' ').split(/\s+/).filter((w) => w.length > 3 && !/^(neste|deste)$/.test(w));
/** "Reza de Ọ̀sá Méjì", "o que nasceu em Ọ̀sá Méjì": a parte vem inteira, com as palavras do livro. Pedido de jogo não é pedido de parte. */
function partePedida(partes: Array<{ nome: string; texto: string }>, odu: string, pedido: string) {
  if (/\b(jog|lanc|consult|tir)\w*/.test(pedido) && !/\bconsulta\b/.test(pedido)) return undefined;
  const raiz = (w: string) => w.replace(/s$/, '');
  const p = new Set(pedido.split(' ').map(raiz));
  const nota = (nome: string) => { const t = nomeDaParte(nome, odu); return t.length ? t.filter((w) => p.has(raiz(w))).length / t.length : 0; };
  return [...partes].map((x) => ({ x, n: nota(x.nome) })).filter(({ n }) => n >= 0.5).sort((a, b) => b.n - a.n)[0]?.x;
}

/** O ire, o osogbo e o conselho do capítulo, como o livro resume. */
export function blocoDoResumo(livro: string, odu: string): string {
  const alvo = plano(odu);
  const resumos = livro.split('\n').flatMap((l) => {
    const m = /^\d+\. \[(?:[^|\]]*\| )+?([^|\]]*?) › ([^|\]]*?) \|/.exec(l);
    if (!m || !/resumo/i.test(`${m[1]} ${m[2]}`)) return [];
    return [{ dele: ` ${plano(m[1])} `.includes(` ${alvo} `), nota: l.slice(l.indexOf(']: "') + 4).replace(/"$/, '').replace(/\[Página \d+\]\s*/g, '') }];
  });
  // Em três capítulos o título do resumo veio sem o nome do odù: sendo o único da mesa, é o dele.
  const dele = resumos.filter((r) => r.dele);
  const resumo = (dele.length || resumos.length !== 1 ? dele : resumos).map((r) => r.nota).reduce((a, t) => juntar(a, t), '');
  /** O que o livro diz só para a mulher, na consulta: a pessoa pode ser homem, e tem de saber de quem se fala. */
  const paraMulher = plano([...livro.matchAll(/•\s*Para (?:a )?mulher\b[^•\n]*/gi)].map((m) => m[0]).join(' '));
  const linhas = resumo.split(/\s*•\s*/).map((t) => t.trim()).filter(Boolean).map((t) => {
    const m = /^([^:]{2,60}):\s*(.+)$/s.exec(t);
    if (!m) return `- ${t}`;
    const itens = m[2].split(/([,;]\s+)(?![^(]*\))/).map((item) => {
      const w = DA_MULHER.exec(item)?.[0];
      return w && /^(ire|osogbo)/i.test(m[1]) && !/mulher|homem|impot|terceiro/i.test(item) && (paraMulher.includes(plano(w)) || palavrasDe(item).some((x) => paraMulher.includes(x))) ? item.replace(/\.?$/, (fim) => ` (na mulher)${fim}`) : item;
    });
    return `- **${m[1]}${/^osogbo/i.test(m[1]) ? ', aviso e não sentença' : ''}:** ${itens.join('')}`;
  });
  return linhas.length ? `**O ire e o osogbo de ${odu}, como está no livro**\n${linhas.join('\n')}` : '';
}

/** Palavra que aumenta ou enfeita. Se o capítulo não a usa, a frase dela sai. */
const ENFEITE = /iminente|ferrenh|descarad|sombra|invis[ií]ve|vibra[cç]|energia|egr[eé]gora|presen[cç]a viva|assent\p{L}+[^.!?]{0,40}cabe[cç]a|teimosia/iu;
function semEnfeite(fala: string, livro: string): string {
  return fala.split('\n').map((linha) => {
    if (!ENFEITE.test(linha)) return linha;
    return (linha.match(/[^.!?]+[.!?]+["”*]*\s*|[^.!?]+$/g) || [linha]).filter((frase) => {
      const achou = ENFEITE.exec(frase)?.[0];
      return !achou || livro.toLowerCase().includes(achou.toLowerCase());
    }).join('').trimEnd();
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export interface PedidoDoOdu {
  /** Jogo feito para uma pergunta da vida, ou hora de acolher: aí quem fala é o oráculo. No resto o site escreve tudo e ele só escolhe. */
  livre?: boolean;
  /** A frase com que o oráculo abre a leitura. */
  frase?: string;
  /** O convite do fim, já escrito. */
  oferta?: string;
  /** Odù da vida: o que saiu na mesa, já escrito. */
  abertura?: string;
  /** Leitura do odù: leva o resumo e um itan. */
  leitura?: boolean;
  /** Os preceitos são de quem pergunta. */
  vida?: boolean;
  ebo?: boolean;
  pergunta?: string;
}
/** Entre títulos parecidos, o que tem mais palavras do pedido. */
const ditasNoTitulo = (pedido: string, titulo: string) => {
  const p = new Set(pedido.split(' '));
  const t = plano(titulo).split(' ');
  return t.filter((w) => p.has(w)).length / t.length;
};
/** O itan que a pessoa pediu pelo nome. Se o livro traz dois com o mesmo nome, vão os dois. */
function itanPeloNome(itans: Itan[], pedido: string): Itan | undefined {
  if (!/\b(itans?|historias?)\b/.test(pedido)) return undefined;
  const melhor = itans.filter((i) => i.titulo && pediu(pedido, i.titulo)).sort((a, b) => ditasNoTitulo(pedido, b.titulo) - ditasNoTitulo(pedido, a.titulo))[0];
  return melhor && { ...melhor, texto: itans.filter((i) => i.titulo === melhor.titulo).map((i) => i.texto).join('\n\n') };
}
/** O Èṣù do odù se assenta: sozinho no capítulo, não é ebó para escolher. */
const paraComecar = (trabalhos: Trabalho[]) => trabalhos.filter((t) => !t.assentamento);
/** "Ebó de Ọ̀sá Méjì para inimigo": vão inteiros só os que servem a isso, e os outros pelo nome. */
const PARA_ISTO = /^ebos? d[eo] .+ para (?=\w)/;
/** "O que mais o livro ensina sobre Ọ̀sá Méjì?": as partes do capítulo que ainda não foram ditas. */
const PEDE_MAIS = /\bmais\b.*\blivro\b|\blivro\b.*\bmais\b/;
function escolhas(livro: string, odu: string, p: PedidoDoOdu) {
  const semOdu = plano(p.pergunta || '').replace(plano(odu), ' ');
  const itans = itansDoCapitulo(livro, odu);
  const itanPedido = itanPeloNome(itans, plano(p.pergunta || ''));
  // "O homem que fez ebó" é o nome do itan, não um pedido de ebó.
  const doNome = new Set(plano(itanPedido?.titulo || '').split(' '));
  const ebo = Boolean(p.ebo) && (!itanPedido || pedeTrabalho(semOdu.split(' ').filter((w) => !doNome.has(w)).join(' ')));
  const trabalhos = ebo ? trabalhosDoCapitulo(livro, odu) : [];
  const trabalhoPedido = trabalhos.some((t) => pediu(semOdu, t.titulo.replace(odu, ' ')));
  // Capítulo sem trabalho: quem pediu ebó recebe o resumo e o itan, que é onde o livro conta o sacrifício.
  const partes = outrasPartes(livro, odu);
  const avulso = !p.vida && !ebo && !itanPedido;
  const aindaNao = avulso && PEDE_MAIS.test(semOdu) ? partes.filter((x) => !/^abertura$/i.test(x.nome)) : [];
  const pedida = avulso && !aindaNao.length ? partePedida(partes, odu, semOdu) : undefined;
  const avulsas = pedida ? [pedida] : aindaNao;
  const paraIsto = ebo && paraComecar(trabalhos).length > 0 && !trabalhoPedido && PARA_ISTO.test(plano(p.pergunta || ''));
  const leva = (p.leitura || (ebo && !paraComecar(trabalhos).length)) && !itanPedido && !trabalhoPedido && !avulsas.length && !paraIsto;
  return { itans, trabalhos, itanPedido, trabalhoPedido, leva, ebo, partes, avulsas, paraIsto };
}

/** O que o odù diz na consulta, ponto por ponto, no tamanho de citar na resposta. */
const pontosDaConsulta = (livro: string, odu: string) =>
  paragrafosDe([...secoesDoCapitulo(livro, odu, (t) => E_CONSULTA.test(t), ' ¶ ').values()].join(' ¶ ')).filter((t) => t.length > 12 && t.length <= 350);
const SEM_ASSUNTO = /^(fala\w*|fale|explica\w*|explique|ensina\w*|ensine|signific\w*|diz|livro|odus?|sobre|mais|quero|quais|qual|saber|conta|conte|tudo|cigano|pablo|padilha|maria|verdadeiro|fazer)$/;
/** Pediu um itan, um trabalho ou uma parte pelo nome: o livro já é a resposta, e não há o que escolher. */
export function dispensaEscolha(livro: string, odu: string, p: PedidoDoOdu): boolean {
  if (p.livre) return false;
  const { itanPedido, trabalhoPedido, avulsas } = escolhas(livro, odu, p);
  return Boolean(itanPedido || trabalhoPedido || avulsas.length) && plano(p.pergunta || '').split(' ').length <= 16;
}
/** O oráculo não escreve sobre o livro: aponta os números, e o site põe o texto de cada um. */
function moldeDaEscolha(livro: string, odu: string, p: PedidoDoOdu): string {
  const { itans, trabalhos, trabalhoPedido, leva, ebo, paraIsto } = escolhas(livro, odu, p);
  const pontos = pontosDaConsulta(livro, odu);
  const candidatos = paraEscolher(itans);
  const receitas = ebo && !trabalhoPedido ? paraComecar(trabalhos) : [];
  return `

NESTA RESPOSTA VOCÊ NÃO ESCREVE TEXTO (isto vale acima de qualquer outra regra desta conversa)
O site escreve a resposta inteira com as palavras do livro. Você só escolhe, pelo número, o que mais serve ao que a pessoa perguntou, à vida que ela contou e ao histórico. Responda SOMENTE com as linhas abaixo, trocando os números, sem mais nenhuma palavra:
[[PONTOS DA CONSULTA 1, 2]]${receitas.length ? '\n[[TRABALHOS 1, 2]]' : ''}${leva && candidatos.length ? '\n[[ITAN 1]]' : ''}

PONTOS DA CONSULTA (escolha dois ou três): ${pontos.map((t, n) => `${n + 1}. ${t.replace(/^•\s*/, '')}`).join(' | ')}${receitas.length ? `
TRABALHOS (escolha ${paraIsto ? 'de um a três; se nenhum serve para isso, escreva [[TRABALHOS 0]]' : 'um ou dois'}): ${receitas.map((t, n) => `${n + 1}. ${t.titulo}: ${t.texto.slice(0, 160)}`).join(' | ')}` : ''}${leva && candidatos.length ? `
ITANS (escolha um): ${candidatos.map((i, n) => `${n + 1}. ${nomeDoItan(i)}`).join(' | ')}` : ''}`;
}

/** Vai no fim do pedido: diz a quem escreve o que já sai do livro, para ele não recontar de cabeça. */
export function moldeDoOdu(livro: string, odu: string, p: PedidoDoOdu): string {
  if (!p.livre) return moldeDaEscolha(livro, odu, p);
  const { itans, trabalhos, itanPedido, trabalhoPedido, leva, ebo, avulsas, paraIsto } = escolhas(livro, odu, p);
  const candidatos = paraEscolher(itans);
  const fatos = !candidatos.length && itans.length > 0;
  const doSite = [
    p.abertura ? 'antes da sua fala: o nome do odù, as oito mãos, as duas colunas, os quatro pontos e o que o livro diz do Ìsẹ̀fá' : '',
    leva ? `tudo o que ${odu} diz na consulta, o ire, o osogbo e o conselho central` : '', ...avulsas.map((x) => `a parte "${x.nome}", inteira`), leva && candidatos.length ? 'um itan inteiro' : '', leva && fatos ? 'tudo o que o livro diz que aconteceu neste odù' : '', itanPedido ? `o itan "${itanPedido.titulo}" inteiro` : '',
    p.vida ? 'todos os preceitos' : '', paraComecar(trabalhos).length || trabalhoPedido ? (trabalhoPedido ? 'o trabalho que a pessoa pediu, inteiro' : paraIsto ? 'inteiros, os trabalhos que você escolher pelo número' : 'todos os trabalhos') : '',
  ].filter(Boolean);
  if (!doSite.length) return '';
  return `

O QUE O SITE ESCREVE E VOCÊ NÃO (isto vale acima de qualquer outra regra desta conversa)
Junto da sua fala o site põe, com as palavras do livro: ${doSite.join('; ')}.
Sua fala é curta: a ponte entre ${odu} e o que a pessoa perguntou. ${itanPedido || trabalhoPedido || avulsas.length || paraIsto ? 'Um parágrafo curto.' : p.vida ? 'De 400 a 900 caracteres, em um ou dois parágrafos.' : 'De 500 a 1.300 caracteres, em um a três parágrafos, respondendo primeiro à pergunta dela.'}
- Pegue dois ou três pontos de "O que ${odu} diz na consulta" que mais servem à pergunta e diga, em palavra simples, o que eles pedem dela. Só o que está escrito lá: não junte outro mal, outro inimigo nem outro parente.
- NÃO repita nem resuma nada do que o site escreve. NÃO conte itan, nem um pedaço, e não diga o que ele ensina.
- Diga cada coisa do tamanho que o livro diz. Não aumente ("iminente", "grave"), não fale em sombra, energia, vibração ou força invisível, e não diga que o odù assenta na cabeça de ninguém.
- ${ebo || p.vida ? 'NÃO feche com pergunta: o site fecha.' : 'Se fechar com pergunta, que seja curta e sobre o que a pessoa contou, sem fazer medo.'}${ebo && !trabalhoPedido ? (paraComecar(trabalhos).length ? `
- NÃO fale de trabalho nem de ebó no texto. Numa linha sozinha, no fim, escreva só os números de ${paraIsto ? 'um a três' : 'um ou dois'} trabalhos que mais servem à pergunta, assim: [[TRABALHOS 1, 2]].${paraIsto ? ' Se nenhum serve para isso, não escreva número e diga com franqueza que o capítulo não traz um só para isso.' : ''} TRABALHOS: ${paraComecar(trabalhos).map((t, n) => `${n + 1}. ${t.titulo}`).join(' | ')}` : `
- O capítulo de ${odu} não traz trabalho com receita. Diga isso com franqueza no último parágrafo: o sacrifício que o livro conta neste odù está ${fatos ? 'no que aconteceu neste odù' : 'no itan'}, logo abaixo.`) : ''}${leva && candidatos.length ? `
- Na última linha, sozinho, escreva só o número do itan que mais serve a esta pessoa, assim: [[ITAN 1]]. ITANS: ${candidatos.map((i, n) => `${n + 1}. ${nomeDoItan(i)}`).join(' | ')}` : ''}`;
}

const PARA_QUE = 'Para que você quer o ebó: dinheiro, amor, saúde, inimigo ou proteção?';
/** Junta a fala com o que é do livro. Tudo o que é do livro sai daqui, palavra por palavra. */
export function montarOdu(texto: string, livro: string, odu: string, p: PedidoDoOdu): string {
  const { itans, trabalhos, itanPedido, trabalhoPedido, leva, ebo, partes, avulsas, paraIsto } = escolhas(livro, odu, p);
  const candidatos = paraEscolher(itans);
  const escolhido = candidatos[Number(/\[\[?\s*ITAN\s*n?[ºo.]?\s*(\d+)/i.exec(texto)?.[1] || 0) - 1];
  const fala = p.livre ? semEnfeite(texto.replace(/^.*\[\[?\s*(?:ITAN|TRABALHO|PONTO|LIVRO)[^\]\n]*\]?\]?.*$/gim, '').replace(/\n{3,}/g, '\n\n').trim(), livro) : '';
  // Sem número, ou com um que não existe: o que mais tem a ver com a pergunta e a fala, entre os que cabem.
  const ditas = new Set(palavrasDe(`${p.pergunta || ''} ${fala}`));
  const nota = (i: Itan) => palavrasDe(i.titulo).filter((w) => ditas.has(w)).length + (i.titulo ? 1 : 0) + (i.texto.length > 300 ? 1 : 0);
  const itan = itanPedido || (leva ? escolhido || [...candidatos].sort((a, b) => nota(b) - nota(a))[0] : undefined);
  const outros = itan ? itans.filter((i) => i.titulo && i.titulo !== itan.titulo && !i.fato).map((i) => i.titulo) : [];
  const fecho = paraIsto ? '' : ebo && paraComecar(trabalhos).length && !trabalhoPedido ? PARA_QUE : p.vida && !ebo && trabalhosDoCapitulo(livro, odu).length ? `Quer ver também os trabalhos do livro? Pergunte: "quais os trabalhos de ${odu}?"` : '';
  // A pergunta fica sempre no fim: a do site, ou a de quem falou quando o site não tem a dele.
  const fim = /(?:^|(?<=[.!…”"*]\s*))[^.!?…\n]*\?["”*]*\s*$/.exec(fala);
  const corpo = fim && fala.slice(0, fim.index).trim() ? fala.slice(0, fim.index).trim() : fala;
  const pergunta = fecho || (!p.vida && !ebo && fim && corpo !== fala ? fim[0].trim() : '');
  const numeros = [...(/\[\[?\s*TRABALHOS?([^\]\n]*)/i.exec(texto)?.[1] || '').matchAll(/\d+/g)].map((m) => Number(m[0]));
  const comecar = ebo && !trabalhoPedido ? [...new Set(numeros)].map((n) => paraComecar(trabalhos)[n - 1]?.titulo).filter(Boolean).slice(0, paraIsto ? 3 : 2) : [];
  // No odù da vida vai também quem é o odù: a natureza, os orixás, as folhas, o que ele rege.
  const quemE = p.vida ? partes.find((x) => /^abertura$/i.test(x.nome)) : undefined;
  const ainda = leva ? partes.filter((x) => x !== quemE && !/^abertura$/i.test(x.nome)).map((x) => x.nome) : [];
  // Os pontos que respondem à pergunta, com as palavras do livro. Sem número, os que têm palavra em comum com ela.
  const pontos = p.livre || avulsas.length || itanPedido ? [] : pontosDaConsulta(livro, odu);
  const daPergunta = palavrasDe((p.pergunta || '').replace(odu, ' ')).filter((w) => !SEM_ASSUNTO.test(w));
  const marcados = [...(/\[\[?\s*PONTOS?([^\]\n]*)/i.exec(texto)?.[1] || '').matchAll(/\d+/g)].map((m) => pontos[Number(m[0]) - 1]).filter(Boolean);
  const comuns = pontos.filter((t) => { const nele = plano(t); return daPergunta.some((w) => nele.includes(w.slice(0, Math.max(4, w.length - 2)))); });
  const reparar = p.vida || ebo || daPergunta.length ? [...new Set(marcados.length ? marcados : comuns)].slice(0, 3) : [];
  const base = [
    p.abertura || '', p.livre ? '' : p.frase || '', corpo,
    reparar.length ? `**Para o que você perguntou, repare nisto que ${odu} diz:**\n${emLista(reparar.join(' ¶ '))}${leva ? '' : `\n\n${AVISO}`}` : '',
    paraIsto && !comecar.length ? `O capítulo de ${odu} não marca um trabalho só para isso. Aqui estão todos os que ele traz.` : '',
    ebo && !p.livre && !trabalhoPedido && !paraComecar(trabalhos).length ? `O capítulo de ${odu} não traz trabalho com receita. O sacrifício que o livro conta neste odù está ${candidatos.length ? 'no itan' : 'no que aconteceu neste odù'}, mais abaixo.` : '',
    comecar.length && !paraIsto ? `**Por onde começar, pela sua pergunta:** ${trabalhos.filter((t) => comecar.includes(t.titulo)).map(rotulo).join('; ')}. ${comecar.length > 1 ? 'Estão' : 'Está'} nos trabalhos do livro, mais abaixo.` : '',
    quemE ? `**Quem é ${odu}, como está no livro**\n${emLista(quemE.texto)}` : '',
    ...avulsas.map((x) => `**${x.nome}${plano(x.nome).includes(plano(odu)) ? '' : `: ${odu}`}, como está no livro**\n${emLista(x.texto)}`),
    leva ? blocoDaConsulta(livro, odu) : '',
    leva ? blocoDoResumo(livro, odu) : '',
    itan ? `**${itan.titulo ? `Itan de ${odu}, como está no livro: ${itan.titulo}` : `Itan de ${odu}, como está no livro`}**\n\n${itan.texto}` : leva && itans.length ? blocoDosFatos(itans, odu) : '',
    outros.length ? `**Outros itans de ${odu} no livro:** ${outros.join('; ')}. Para ouvir um deles inteiro, escreva a palavra itan, o nome dele e o odù.` : '',
    ainda.length ? `**O capítulo traz ainda:** ${ainda.join('; ')}. Para receber uma dessas partes inteira, escreva o nome dela e o odù.` : '',
  ].filter(Boolean).join('\n\n');
  const comPreceitos = p.vida ? escreverPreceitos(base, livro, odu, ebo) : base;
  const tudo = ebo ? escreverTrabalhos(comPreceitos, livro, odu, paraIsto ? '' : p.pergunta, paraIsto ? comecar : []) : comPreceitos;
  return [tudo.trim(), p.oferta || '', pergunta].filter(Boolean).join('\n\n');
}

const FINALIDADE = 'dinheiro|amor|saude|inimigos?|protecao|trabalho|emprego|familia|casamento|caminhos?|justica|prosperidade';
const LIGACAO = 'para|pra|pro|o|a|os|as|e|eu|quero|queria|e|meu|minha|contra|um|uma|ebo|trabalho|itan|do|da|de|no|na|me|ensina|ensine|manda|mande|conta|conte|passa|passe|faz|fazer|por|favor|pablo|cigano|exu|maria|padilha|ze|seu|dona';
const semLigacao = (f: string) => f.replace(new RegExp(`\\b(${LIGACAO})\\b`, 'g'), ' ').trim().split(/\s+/).filter(Boolean);
/** "Inimigo", "Paz na casa", "o que mais o livro ensina sobre isso?": depois de uma resposta de odù, é daquele odù que a pessoa fala.
 * Devolve a pergunta com o nome dele. Se ela mudou de assunto ou pediu jogo, devolve como veio. */
export function continuaOdu(mensagem: string, ultima = ''): string {
  const f = plano(mensagem);
  if (!ultima || f.length > 160 || pedeOduDaVida(mensagem)) return mensagem;
  const dito = /O seu odù é \*\*(.+?)\*\*/.exec(ultima)?.[1] || /\*\*(?:Quem é|O que(?: aconteceu em)?|O ire e o osogbo de|Itan de|Os preceitos de|Os? trabalhos? de) ([^*\n]+?)(?: diz na consulta)?, como está no livro/.exec(ultima)?.[1] || /\*\*[^*\n]+: ([^*\n:]+?), como está no livro\*\*/.exec(ultima)?.[1];
  const odu = dito && namedOdu(dito)?.raw.ifa?.name;
  if (!odu) return mensagem;
  const palavras = semLigacao(f);
  const comOdu = (t: string) => (f.endsWith(plano(odu)) ? t : `${t} ${odu}`);
  // Os nomes que a resposta acabou de mostrar: escrever o nome basta.
  const lista = (rx: RegExp) => (rx.exec(ultima)?.[1] || '').split(/;\s*/).map((t) => t.trim()).filter(Boolean);
  const chamou = (titulo: string) => { const t = plano(titulo).split(' '); return palavras.length > 0 && pediu(f, titulo) && palavras.every((w) => t.includes(w) || /^(itans?|historias?|inteir[oa]|trabalhos?)$/.test(w)); };
  const dosTrabalhos = /\*\*Os? trabalhos? de [^*]+\*\*\n([\s\S]*?)(?:\n\n|$)/.exec(ultima)?.[1] || '';
  if ([...[...dosTrabalhos.matchAll(/^- \*\*(.+?):\*\*/gm)].map((m) => m[1]), ...lista(/\*\*O livro traz ainda em [^*]+\*\* (.+?)\. Para receber/)].some(chamou) && !/\bitans?\b/.test(f)) return comOdu(`trabalho ${mensagem}`);
  if (/^(quais |qual |que )?(o |os )?(outros )?(ebos?|trabalhos?)( do odu| deste odu| desse odu)?( i{1,3})?$/.test(f)) return `quais os trabalhos de ${odu}`;
  if (lista(/\*\*Outros itans de [^*]+\*\* (.+?)\. Para ouvir/).some(chamou)) return comOdu(`itan ${mensagem}`);
  const daParte = (t: string) => { const nome = nomeDaParte(t, odu).map((w) => w.replace(/s$/, '')); const tudo = plano(t).split(' '); return palavras.some((w) => nome.includes(w.replace(/s$/, ''))) && palavras.every((w) => nome.includes(w.replace(/s$/, '')) || tudo.includes(w)); };
  if (lista(/\*\*O capítulo traz ainda:\*\* (.+?)\. Para receber/).some(daParte)) return comOdu(mensagem);
  if (namedOdu(mensagem) || /\b(jog|lanc|consult|tir|taro|buzio|carta)\w*/.test(f)) return mensagem;
  if (/Os? trabalhos? de |Por onde começar|Para que você quer o ebó/.test(ultima) && palavras.length > 0 && palavras.every((w) => new RegExp(`^(${FINALIDADE})$`).test(w))) return `Ebó de ${odu} para ${mensagem}`;
  const desteOdu = /\b(esse|este|desse|deste|nesse|neste|dele|nele) ?(odu)?\b/.test(f) && / odu\b/.test(` ${f}`);
  if (palavras.length <= 8 && (PEDE_MAIS.test(f) || (desteOdu && /\bmais\b/.test(f)))) return `O que mais o livro traz em ${odu}?`;
  if (desteOdu) return `${mensagem} (${odu})`;
  return mensagem;
}
