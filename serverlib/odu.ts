/** O odù da vida (ọmọ odù), jogado como o livro ensina e guardado na conta, e os trabalhos do odù que saiu, sem deixar nenhum de fora. */
import { MERINDILOGUN_ODUS } from '../src/oraculos/buziosEngine.js';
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
- Conte o itan pelos fatos: quem era, o que mandaram sacrificar, se fez ou não fez, o que aconteceu e como acabou. Uma cena de cada vez, na ordem do livro, sem juntar duas nem mudar quem fez o quê. O ensinamento é o que o livro dá; se ele não dá, pare no fim da história, sem tirar moral.
- Não diga que um trabalho só pode ser feito por babaláwo ou sacerdote, nem que é "maior" ou proibido, se o trecho não disser isso dele.
- Fale simples e direto. Nada de "itan sagrado", "vale firmar", "condutas mandatórias", "rito", "axé da mãe das águas" nem frase de missa. Chame a pessoa só pelo primeiro nome, com letra maiúscula, uma vez.`;

/** Pediu ebó: a receita sai do livro, escrita pelo site; quem fala só aponta qual serve. */
export const REGRA_DOS_TRABALHOS = `OS TRABALHOS DESTE ODÙ
Logo abaixo da sua fala o site escreve todos os trabalhos do capítulo deste odù, um por um, com as palavras do livro. Isto vale acima do tipo de resposta:
- NÃO escreva material, bicho, quantidade, modo de fazer nem lista de trabalhos, mesmo que o itan conte. Não resuma nenhum deles.
- Responda "qual ebó fazer" em um parágrafo curto: diga pelo nome, como está no livro, um ou dois que servem ao que a pessoa contou, e por quê. Se ela não disse para que quer, vá pelo conselho central do odù e diga que a receita e os outros estão logo abaixo. Não chame nenhum de "central" ou "principal": o livro não põe um na frente do outro.
- Se o capítulo não traz trabalho nenhum, diga isso com franqueza e conte o que o itan mandou sacrificar, com a palavra do livro.
- Feche perguntando para que ela quer o ebó: dinheiro, amor, saúde, inimigo ou proteção.`;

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
  return {
    ifa,
    regra: `A PESSOA QUER SABER O ODÙ DA VIDA DELA. O livro da casa ensina a achar esse odù, o ọmọ odù, com oito mãos de búzios. O jogo foi feito de verdade, ${novo ? 'agora' : `em ${dia}, e está guardado na conta dela: não se joga outra vez, porque ele rege a vida inteira`}.
O QUE SAIU
- Antes, os quatro pontos: ${odu.pontos.map((n, i) => `${PONTOS[i]}, ${nome(n)}`).join('; ')}. ${ligados.length ? `${[...new Set(ligados)].join('; ')}.` : 'Nenhum deles é ligado a Exu nem a Egún.'}
- As oito mãos deram ${odu.maos.join(', ')} búzios abertos. Par é traço simples (I); ímpar, duplo (II).
- Coluna da direita (1ª, 3ª, 5ª e 7ª mãos): ${lado(0)}. Deu ${ifa.right}, a primeira perna.
- Coluna da esquerda (2ª, 4ª, 6ª e 8ª mãos): ${lado(1)}. Deu ${ifa.left}, a segunda perna.
- O ỌMỌ ODÙ DELA É ${ifa.name}. Não troque nem diga que saiu outro.
COMO RESPONDER
1. Já no primeiro parágrafo diga com todas as letras: o seu odù é ${ifa.name}. Conte as oito mãos e como as duas colunas deram esse nome.${novo ? ' Diga que ele fica guardado na conta dela, aqui no site, e não muda.' : ` Diga que ele saiu em ${dia} e continua o mesmo.`}
2. Em uma frase, o que caiu nos quatro pontos${ligados.length ? ' e a ligação com Exu ou Egún' : ''}, sem fazer medo: o livro manda olhar isso antes, e não diz que muda o odù.
3. Em uma frase, a verdade inteira: o livro diz que odù não se tira por data de nascimento nem por conta, e que na casa de Ifá a pessoa conhece o seu odù no Ìsẹ̀fá, a primeira iniciação, com o babaláwo.
4. Depois ensine o odù dela pelo capítulo do livro: o que ele diz, o ire e o osogbo inteiros, e um itan. Aqui o que o livro diz dos filhos deste odù vale para ela. Os preceitos NÃO: o site escreve todos logo abaixo da sua fala, com as palavras do livro; não liste nem resuma. Se o capítulo não tiver a parte dos preceitos, diga o que ele proíbe nas outras partes, se proibir.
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
  [/\bbeb(e|er|ida)\b|toma(m)?-se (?!banho)|\btomar (?!banho)|tomad[oa]|para comer|comid[oa] pel|ch[aá]\b|sopa|garrafada|doses/i, 'O que for de beber ou comer, mostre antes a um médico, ainda mais se for grávida, criança ou quem toma remédio.'],
];
const FRACAS = new Set('para com sem dos das deste desta odu trabalho trabalhos ebo pelo pela uma que contra quando atras dar das dos nao por com sem seu sua este'.split(' '));

export interface Trabalho { titulo: string; texto: string; assentamento?: boolean }

/** As partes pedidas do capítulo deste odù, cada uma inteira e na ordem do livro.
 * O mesmo trecho pode vir com o autor e a tradição na etiqueta, antes do capítulo: por isso o começo dela se repete na busca. */
function secoesDoCapitulo(livro: string, odu: string, quer: (secao: string) => boolean): Map<string, string> {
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
    const texto = m[3].replace(/\[Página \d+\]\s*/g, '');
    const antes = secoes.get(secao);
    secoes.set(secao, antes ? `${antes.replace(/…$/, '')} ${texto.replace(/^•?\s*…/, '')}` : texto);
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
  const t = plano(titulo.replace(/\(.*?\)/g, ' ').replace(/^.*?:\s*(?=Èṣù )/, '')).split(' ').filter((w) => w.length > 2 && !FRACAS.has(w));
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

const ESPACO = 5_000;
/** Pediu ebó: os trabalhos do capítulo saem todos, com as palavras do livro. Se ela disse o nome de um, vem esse inteiro e os outros pelo nome. */
export function escreverTrabalhos(texto: string, livro: string, odu: string, pergunta = ''): string {
  const todos = trabalhosDoCapitulo(livro, odu);
  if (!todos.length) return texto;
  const semOdu = plano(pergunta).replace(plano(odu), ' ');
  const escolhidos = todos.filter((t) => pediu(semOdu, t.titulo));
  let usado = 0;
  const inteiros = (escolhidos.length ? escolhidos : todos.filter((t) => !t.assentamento)).filter((t, i) => (usado += t.titulo.length + t.texto.length) <= ESPACO || i === 0);
  const soNome = todos.filter((t) => !inteiros.includes(t));
  const cuidados = CUIDADOS.filter(([rx]) => inteiros.some((t) => rx.test(`${t.titulo}. ${t.texto}`))).map(([, aviso]) => aviso);
  return antesDaPergunta(texto, [
    !inteiros.length ? '' : `**${inteiros.length === 1 ? 'O trabalho' : 'Os trabalhos'} de ${odu}, como está no livro**\n${inteiros.map((t) => `- **${t.titulo}:** ${t.texto}`).join('\n')}`,
    cuidados.length ? `**Cuidado:** ${cuidados.join(' ')}` : '',
    soNome.length ? `**O livro traz ainda em ${odu}:** ${soNome.map((t) => t.titulo).join('; ')}. Para receber um deles inteiro, escreva a palavra trabalho, o nome dele e o odù.` : '',
    escolhidos.length ? '' : numerados(odu),
  ].filter(Boolean).join('\n\n'));
}

const DA_MULHER = /prostitui|esterilidade|aborto|menstru|[uú]tero|vagina|gravid|parto/i;
/** O ire e o osogbo do resumo que a resposta não disse entram no fim, com as palavras do livro. */
export function completarResumo(texto: string, livro: string, odu: string): string {
  const alvo = plano(odu);
  const resumos = livro.split('\n').flatMap((l) => {
    const m = /^\d+\. \[(?:[^|\]]*\| )+?([^|\]]*?) › ([^|\]]*?) \|/.exec(l);
    if (!m || !/resumo/i.test(`${m[1]} ${m[2]}`)) return [];
    return [{ dele: ` ${plano(m[1])} `.includes(` ${alvo} `), nota: l.slice(l.indexOf(']: "') + 4).replace(/"$/, '').replace(/\[Página \d+\]\s*/g, '') }];
  });
  // Em três capítulos o título do resumo veio sem o nome do odù: sendo o único da mesa, é o dele.
  const dele = resumos.filter((r) => r.dele);
  const resumo = (dele.length || resumos.length !== 1 ? dele : resumos).map((r) => r.nota).join(' ');
  /** O que o livro diz só para a mulher, na consulta: a pessoa pode ser homem, e tem de saber de quem se fala. */
  const paraMulher = plano([...livro.matchAll(/•\s*Para (?:a )?mulher\b[^•\n]*/gi)].map((m) => m[0]).join(' '));
  const dito = plano(texto).replace(/\bpesadelos?\b/g, 'sonhos').split(' ').map((w) => w.slice(0, 5));
  const faltam = (nome: string) => {
    const lista = new RegExp(`•\\s*${nome}(?: \\([^)]*\\))?:\\s*([^•]+)`, 'i').exec(resumo)?.[1].trim().replace(/\.$/, '') || '';
    return lista.split(/[,;]\s+(?![^(]*\))/).filter((item) => {
      const p = palavrasDe(item);
      return p.length > 0 && p.filter((w) => dito.includes(w.slice(0, 5))).length / p.length <= 0.5;
    }).map((item) => {
      const w = DA_MULHER.exec(item)?.[0];
      return w && !/mulher|homem|impot|terceiro/i.test(item) && (paraMulher.includes(plano(w)) || palavrasDe(item).some((x) => paraMulher.includes(x))) ? `${item} (na mulher)` : item;
    });
  };
  const [ire, osogbo] = [faltam('Ire'), faltam('Osogbo')];
  if (!ire.length && !osogbo.length) return texto;
  return antesDaPergunta(texto, [`**O livro diz ainda de ${odu}**`, ire.length ? `- No ire: ${ire.join('; ')}.` : '', osogbo.length ? `- No osogbo, como aviso e não como sentença: ${osogbo.join('; ')}.` : ''].filter(Boolean).join('\n'));
}
