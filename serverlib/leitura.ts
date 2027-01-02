/** Toda leitura do Exu passa por aqui: lê o livro da casa, escreve inteira e confere se nada do jogo ficou de fora. */
import type { GoogleGenAI } from '@google/genai';
import { METHOD_NOTES } from '../src/oraculos/methodNotes.js';
import { drawForChat, namedOdu, PEDE_ITAN, requestedOracle, type ChatDraw } from '../src/oraculos/chatOracle.js';
import type { NatalData, OracleRawResult } from '../src/types/spiritual.js';
import { oracleBookQuestions, requireBookContext, type BookQuestion } from './services/bookContextService.js';
import { citadosNoLivro, receitaPara } from './citados.js';
import { doTipoPedido, tiposPedidos } from './pedido.js';
import { horaDeAcolher, temaDe } from '../src/data/caminhos.js';
import { isCrisisMessage, perguntaSobreSuicidio } from './services/careService.js';
import { CHAMADO, coisasDoSonho, CUIDADOS_DO_EBO, eboPeloNumero, ebosDoOdu, ebosPedidos, orixaCitado, PEDE_ENSINO, PEDE_RECEITA, palavrasDoPedido, perguntasLivres, regraDoEbo } from './services/bookSubjects.js';
import { MEJI_DOS_BUZIOS } from './services/bookContextService.js';
import { dispensaEscolha, ENTRADAS_DO_ODU_DA_VIDA, FIEL_AO_ODU, mesaDoOduDaVida, moldeDoOdu, montarOdu, pedeOduDaVida, pedeTrabalho, REGRA_DO_OPELE, type PedidoDoOdu } from './odu.js';
import type { OmoOdu } from '../src/oraculos/omoOdu.js';
import { querTodosOsEbos } from './ebos.js';
import { completarPedido, ebosInteiros, limparFala, moldeDaFala, montarFala, type ModoDaFala, type PedidoDaFala } from './fala.js';
import { IFA_ODUS, ifaOdu } from '../src/oraculos/ifaEngine.js';
import { escreverLeitura } from './services/geminiService.js';

export interface Peca { titulo: string; nomes: string[] }

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Só tira o artigo sem acento: "Ás de Copas" não pode virar "de Copas"
const semArtigo = (t: string) => plano(t.replace(/^(o|a|os|as) /i, ''));

/** As peças da mesa que a leitura não citou. */
export function pecasQueFaltam(texto: string, pecas: Peca[]): Peca[] {
  const lido = ` ${plano(texto)} `;
  return pecas.filter((p) => !p.nomes.some((n) => semArtigo(n) && lido.includes(` ${semArtigo(n)} `)));
}

const NOMES_DOS_BUZIOS = ['Òpìrà', 'Okanran', 'Ejioko', 'Etaogundá', 'Irossun', 'Oxé', 'Obará', 'Odi', 'Ejionilé', 'Ossá', 'Ofun', 'Owarin', 'Ejilaxeborá', 'Ejiologbon', 'Iká', 'Obeogundá', 'Aláfia'];
const OUTROS_NOMES: Record<string, string[]> = {
  'a sacerdotisa': ['A Papisa'], 'o hierofante': ['O Papa', 'O Sumo Sacerdote'], 'os enamorados': ['Os Namorados', 'O Enamorado', 'Os Amantes'], 'o eremita': ['O Ermitão'],
  'a torre': ['A Casa de Deus'], 'a serpente': ['A Cobra'], 'o cao': ['O Cachorro'], 'os ratos': ['O Rato'], kether: ['Keter'], chokmah: ['Chokhmah'], tiphareth: ['Tiferet'], malkuth: ['Malkhut'], 'os caminhos': ['O Caminho'],
};
const carta = (casa: string, nome: string): Peca => ({ titulo: `${casa}: ${nome}`, nomes: [nome, ...(OUTROS_NOMES[plano(nome)] || []), ...(/^pajem /i.test(nome) ? [nome.replace(/^pajem/i, 'Valete')] : [])] });

/** Tudo que saiu na mesa e precisa aparecer na leitura. */
export function pecasDaMesa(raw: OracleRawResult): Peca[] {
  const p: Peca[] = [];
  for (const c of raw.tarotSpread || []) if (c.card?.name) p.push(carta((raw.tarotSpread!.length > 1 && c.label) || 'Carta', c.card.name));
  for (const c of raw.baralhoCigano?.cards || []) if (c.card?.name) p.push(carta('Carta', c.card.name));
  for (const c of raw.baralhoTradicional?.cards || []) if (c.card?.name) p.push(carta('Carta', c.card.name));
  for (const [casa, b] of [['Primeira caída', raw.buzios], ['Segunda caída', raw.buziosSegundaCaida]] as const) {
    if (b) p.push({ titulo: `${casa}: ${NOMES_DOS_BUZIOS[b.openCount]} (${b.oduName}), com ${b.openCount} búzios abertos`, nomes: [b.oduName, NOMES_DOS_BUZIOS[b.openCount]] });
  }
  if (raw.ifa) p.push({ titulo: `Odù ${raw.ifa.name}`, nomes: [raw.ifa.name] });
  for (const { letter } of raw.letras || []) p.push({ titulo: `Letra ${letter.name}`, nomes: [letter.name] });
  if (raw.anjos) p.push({ titulo: `Anjo da guarda: ${raw.anjos.guardiao.name}`, nomes: [raw.anjos.guardiao.name, `Gênio: ${raw.anjos.guardiao.number}`] }, { titulo: `Anjo mensageiro: ${raw.anjos.mensageiro.name}`, nomes: [raw.anjos.mensageiro.name, `Gênio: ${raw.anjos.mensageiro.number}`] });
  if (raw.daimon) p.push({ titulo: raw.daimon.name, nomes: [raw.daimon.name, `Nº: ${raw.daimon.number}`] }, { titulo: `Anjo ${raw.daimon.balancingAngel.name}`, nomes: [raw.daimon.balancingAngel.name, `Gênio: ${raw.daimon.balancingAngel.number}`] });
  if (raw.moedas?.hexagram) {
    const { hexagram: h, second, changing } = raw.moedas;
    const nome = (x: any) => [String(x.name).replace(/\s*\(.*$/, ''), `hexagrama ${x.number}`];
    p.push({ titulo: `Hexagrama ${h.number}: ${h.name}`, nomes: nome(h) });
    if (changing?.length) p.push({ titulo: `Linhas em mutação: ${changing.join(', ')}`, nomes: ['linha', 'linhas'] });
    if (second) p.push({ titulo: `Caminha para ${second.number}: ${second.name}`, nomes: nome(second) });
  }
  if (raw.dados?.dice) p.push({ titulo: `Dados: ${raw.dados.dice.join(', ')}, soma ${raw.dados.total}`, nomes: [`soma ${raw.dados.total}`, `soma dá ${raw.dados.total}`, String(raw.dados.total)] });
  if (raw.numerology) {
    const n = raw.numerology;
    p.push(
      { titulo: `Caminho de vida: ${n.lifePathNumber}`, nomes: ['Caminho de Vida', 'Destino'] },
      { titulo: `Expressão: ${n.expressionNumber}`, nomes: ['Expressão'] },
      { titulo: `Alma: ${n.soulUrgeNumber}`, nomes: ['Alma', 'Motivação'] },
      { titulo: `Ano pessoal: ${n.personalYear}`, nomes: ['Ano pessoal'] },
      { titulo: `Lições cármicas: ${n.karmicLessons?.join(', ') || 'nenhuma'}`, nomes: ['lição', 'lições'] },
    );
  }
  if (raw.cabala?.sephirahName) {
    const s = String(raw.cabala.sephirahName).replace(/\s*\(.*$/, '');
    p.push({ titulo: `Sefirá ${s}`, nomes: [s, ...(OUTROS_NOMES[plano(s)] || [])] });
    if (raw.cabala.guardianAngel?.name) p.push({ titulo: `Anjo ${raw.cabala.guardianAngel.name}`, nomes: [raw.cabala.guardianAngel.name, `Gênio: ${raw.cabala.guardianAngel.number}`] });
  }
  if (raw.astrology?.sunSign) p.push({ titulo: `Sol em ${raw.astrology.sunSign}`, nomes: [raw.astrology.sunSign] });
  if (raw.ceu) p.push({ titulo: raw.ceu.phase, nomes: [raw.ceu.phase] }, { titulo: `Lua em ${raw.ceu.moonSign}`, nomes: [raw.ceu.moonSign] });
  return p;
}

const FALA_DO_JOGO_ANTERIOR = /\b(ess[ae]s?|aquel[ae]s?|daquel[ae]s?|dess[ae]s?|ness[ae]s?|naquel[ae]s?) (cartas?|odus?|jogo|caida|leitura|anjo|daimon|hexagrama|tirada)\b|\b(que|ja) (saiu|sairam|caiu|cairam) (antes|ontem|no meu|naquel)|\b(que|q) (voce|vc) (tirou|jogou|abriu)\b/;
const QUER_APRENDER = /\b(o que (e|sao|significa\w*|quer dizer)|para que serve|como (se )?(joga|jogar|funciona\w*|faz|fazer|tira|tirar|le|ler|aprend\w+|surgiu)|expli\w+|ensin\w+|aprender|historia d\w+|origem d\w+|diferenca entre|quem (criou|inventou)|quantas cartas)\b/;
const PEDE_JOGO = /\b(jog(a|ue|ar|o|ada)|lanc(a|e|ar|o)|tir(a|e|ar|o|ada|agem)|abr(a|e|ir)|bot(a|e|ar)|p(oe|onha|or)|faz|faca|fazer|le|ler|leia|leitura|consult\w*|calcul\w*|sorte\w*|quero|queria|gostaria|preciso|mostr\w+|revel\w+|ve|veja|ver|diz\w*|diga|qual|quais|sai\w*|cai\w*|meus?|minhas?)\b/;
const CITA_CARTAS = /\b(taro(t|s)?|arcanos?)\b|\b(jog\w*|tir\w*|abr\w*|bot\w*|poe|ponha|le|ler|leia|leitura d\w*|pux\w*|sorte\w*) (\w+ ){0,3}cartas?\b|\b(faca|abra|quero|queria) (um jogo|uma tiragem)\b|\bjog(a|ue) (pra|para) mim\b/;

const MANDOU_JOGAR = /^(?:\w+ ){0,4}?(?:tir[ae]|jog(?:a|ue)|abr[ae]|lanc[ae]|bot[ae]|consult[ae]) (?:\w+ ){0,3}(?:taro\w*|cartas?|buzios?|ifa|opele|baralho|moedas|dados|letras|daimons?)\b.*\b(?:para|pra) mim\b/;

/** A pessoa pediu mesmo um jogo? Só então se joga; pergunta comum não ganha carta que ninguém pediu. */
export function pediuJogo(mensagem: string): boolean {
  const t = plano(mensagem);
  if (FALA_DO_JOGO_ANTERIOR.test(t)) return false;
  // "Tire o tarot para mim e me ensina um banho": mandou jogar; o ensino vem junto.
  if (MANDOU_JOGAR.test(t)) return true;
  if (QUER_APRENDER.test(t)) return false;
  if (requestedOracle(mensagem) === 'tarot') return CITA_CARTAS.test(t) && PEDE_JOGO.test(t);
  // Pediu ebó, banho ou reza: é o livro que responde. Só se joga se ela pedir o jogo com todas as letras.
  if (/\b(quais|quantos|todos|lista)\b.*\bodus\b/.test(t)) return false;
  if (PEDE_RECEITA.test(t) && !/\b(jog\w*|lanc\w*|tir(a|e|ar)|abr(a|e|ir)|bot(a|e|ar)|consult\w*|leitura|cai\w*|sai\w*|(meu|minha) (odu|anjo|numerologia|mapa|signo))\b/.test(t)) return false;
  return PEDE_JOGO.test(t);
}

const QUANDO = '(hoje|oje|hj|amanha|dia|semana|mes|ano|futuro|fim de semana)';
const PEDE_PREVISAO = new RegExp(`\\b(como (vai|vais|ira) ?ser|o que (posso|devo|eu posso)? ?esperar|o que (me )?(vem|aguarda|espera|reserva)|previs(ao|oes)|vaiser)\\b.*\\b${QUANDO}\\b|\\b${QUANDO}\\b.*\\b(o que (posso )?esperar|como (vai|ira) ser)\\b`);
/** "Como vai ser meu dia?" pede que Exu olhe: os búzios caem de verdade, em vez de conselho solto. */
const PEDE_CONSELHO = /^((oi|exu|me|da|de|quero|queria|preciso|um|uma|outro|outra|mais|1|so|bom|boa|hoje|para|pra|mim|o|a|seu|sua) )*(conselho|dica|recado|mensagem|orientacao)s?( (exu|para mim|pra mim|para hoje|pra hoje|de hoje|de exu|por favor))*$/;
export const pediuPrevisao = (mensagem: string) => { const t = plano(mensagem); return PEDE_PREVISAO.test(t) || PEDE_CONSELHO.test(t); };

/** A parte "Trabalhos" ou "Ebó" do capítulo do odù no livro de Ifá. */
function trabalhosDoOdu(raw: OracleRawResult, abertos?: number): BookQuestion {
  const meji = abertos === undefined ? undefined : MEJI_DOS_BUZIOS[abertos];
  const nome = raw.ifa?.name || (meji === undefined ? raw.buzios!.oduName : ifaOdu(meji, meji).name);
  return { query: `Trabalhos e ebós de ${nome}`, names: [nome], wholeSection: { chapter: new RegExp(`^${nome}(?=\\s*(\\(|$))`, 'i'), start: /trabalho|eb[oó]|amasi|banho|àṣẹ/i }, take: 6 };
}

/** Número de búzios abertos do odù, quando o livro liga os dois. */
function abertosDo(raw: OracleRawResult): number | undefined {
  if (raw.buzios) return raw.buzios.openCount;
  const i = raw.ifa?.isMeji ? IFA_ODUS.findIndex((_, n) => ifaOdu(n, n).name === raw.ifa!.name) : -1;
  const achado = i < 0 ? undefined : Object.entries(MEJI_DOS_BUZIOS).find(([, meji]) => meji === i);
  return achado ? Number(achado[0]) : undefined;
}

export interface Mesa {
  raw?: OracleRawResult;
  pecas: Peca[];
  perguntas: BookQuestion[];
  /** O que dizer ao Exu sobre o jogo. */
  regra: string;
  rotulo?: string;
  /** Pediu os ebós deste odù (1 a 16 búzios): a resposta cita todos. */
  ebosDe?: number;
  /** Ebós pedidos pelo número do livro. */
  ebos?: number[];
  /** Pediu ebó e este odù saiu no jogo ou foi citado: o site escreve os trabalhos do capítulo dele, com as palavras do livro. */
  trabalhosDe?: string;
  /** O ire e o osogbo deste odù saem inteiros. */
  resumoDe?: string;
  preceitosDe?: string;
  /** O que saiu no odù da vida, já escrito pelo site. */
  abertura?: string;
  /** Quando a mesa já sabe o tipo de resposta. */
  modo?: 'ensino';
  /** Perguntou sobre um odù: a resposta ensina, não aconselha. */
  ensina?: boolean;
}

const SEM_JOGO = 'Nenhum jogo foi feito nesta pergunta. Não diga que saiu carta, odù, búzio ou qualquer sorteio, e não invente resultado. Se um jogo ajudar, convide a pessoa a pedir: "jogue os búzios para mim", "tire uma carta" ou "consulte o Ifá".';

/** Quem partiu tirando a própria vida: o livro é ensinado inteiro, sem sermão, e quem ouve é cuidado. */
const REGRA_DE_QUEM_PARTIU = `ASSUNTO DESTA PERGUNTA: quem tirou a própria vida.
- Ensine o que o livro traz, inteiro e com detalhe: o que o espírito encontra do outro lado, o que ele sente e diz, a reparação, a misericórdia, a prece, e o que o livro diz às famílias. Conte os relatos do livro, com o nome e a lição de cada um.
- Fale como a religião fala, direto, sem sermão nem tom de igreja.
- Não diga como a pessoa morreu nem o meio usado. O livro também não conta, de propósito.
- Não apresente essa morte como alívio, saída nem coragem. O livro ensina o contrário.
- Não julgue quem partiu nem culpe a família. Se a pessoa perdeu alguém, comece por acolher.
- Não ofereça jogo, agrado, livro nem recarga nesta resposta.`;

/** "Qual meu odù verdadeiro?": quem chama busca na conta, ou joga pela primeira vez, antes de abrir a mesa. */
export const querOduDaVida = (mensagem: string) => pedeOduDaVida(mensagem) && !namedOdu(mensagem);

export function abrirMesa(mensagem: string, natal: NatalData | null, fuso: string, daVida?: { odu: OmoOdu; novo: boolean }): Mesa {
  const querEbo = pedeTrabalho(mensagem);
  if (daVida) {
    const { ifa, regra, abertura } = mesaDoOduDaVida(daVida, fuso);
    const raw = { ifa };
    return {
      raw, pecas: pecasDaMesa(raw), rotulo: ifa.name, resumoDe: ifa.name, preceitosDe: ifa.name, abertura, regra, ...(querEbo ? { trabalhosDe: ifa.name } : {}),
      perguntas: [...oracleBookQuestions(raw, ''), ...ENTRADAS_DO_ODU_DA_VIDA, ...doTipoPedido(mensagem)],
    };
  }
  const citado = namedOdu(mensagem);
  const ebos = pediuJogo(mensagem) ? [] : ebosPedidos(mensagem);
  if (ebos.length) return { ebos, pecas: [], perguntas: [...ebos.map(eboPeloNumero), CUIDADOS_DO_EBO], regra: `${SEM_JOGO} ${regraDoEbo(ebos)}` };
  if (citado && (PEDE_ITAN.test(plano(mensagem)) || /^trabalho\b/.test(plano(mensagem)) || !/\b(jog|lanc|consult)\w*/.test(plano(mensagem)))) {
    const abertos = abertosDo(citado.raw);
    const pedeEbo = PEDE_RECEITA.test(plano(mensagem));
    // Méjì que o livro liga aos búzios tem também os 666 ebós numerados: nele, quem ensina a receita é a resposta.
    const querEbo = pedeTrabalho(mensagem);
    // O capítulo do odù vem primeiro e na ordem do livro: trecho achado antes embaralharia os trabalhos.
    const soDoCapitulo = querEbo && Boolean(citado.raw.ifa) && !abertos;
    return {
      pecas: [], perguntas: [...(citado.raw.ifa ? oracleBookQuestions(citado.raw, '') : []), ...(pedeEbo ? [...(abertos ? [ebosDoOdu(abertos), CUIDADOS_DO_EBO] : []), trabalhosDoOdu(citado.raw, abertos)] : []), { query: mensagem, titulo: '', frase: mensagem, take: 5 }, ...(citado.raw.ifa ? [] : oracleBookQuestions(citado.raw, mensagem))], rotulo: citado.name, ensina: true, ...(citado.contaDita && citado.raw.ifa ? { abertura: citado.contaDita } : {}), ...(abertos && querTodosOsEbos(mensagem) ? { ebosDe: abertos } : {}), ...(citado.raw.ifa ? (querEbo ? { trabalhosDe: citado.name, ...(soDoCapitulo ? { modo: 'ensino' as const } : {}) } : { resumoDe: citado.name }) : {}),
      regra: `A pessoa perguntou sobre o odù ${citado.name}. Nenhum jogo foi feito: não diga que este odù saiu para ela. Ensine sobre ele como o livro da casa traz.${citado.contagem ? ` ${citado.contagem}` : ''}\n${FIEL_AO_ODU}`,
    };
  }
  const previsao = !pediuJogo(mensagem) && pediuPrevisao(mensagem);
  if (previsao) mensagem = `Jogue os búzios para mim: ${mensagem}`;
  if (!previsao && !pediuJogo(mensagem)) {
    if (perguntaSobreSuicidio(mensagem)) return {
      pecas: [], ensina: true, regra: `${SEM_JOGO.split(' Se um jogo ajudar')[0]} ${REGRA_DE_QUEM_PARTIU}`,
      perguntas: [
        { query: 'os suicidas', titulo: 'os suicidas', suicidio: true, take: 8 },
        { query: 'Por um suicida prece instrução misericórdia', names: ['Por um suicida'], suicidio: true, take: 2 },
        { query: mensagem, suicidio: true, take: 4 },
      ],
    };
    const certos = citadosNoLivro(mensagem, orixaCitado(mensagem));
    const f = plano(mensagem);
    const daVida = !certos.length && !PEDE_RECEITA.test(f) && !PEDE_ENSINO.test(f) && !horaDeAcolher(mensagem);
    // Disse o que quer (banho, reza, vela…): abre o que o livro tem disso para o assunto dela.
    certos.push(...doTipoPedido(mensagem));
    // Pediu para aprender um assunto que é título de capítulo: esse capítulo vem do começo.
    const pedido = palavrasDoPedido(f.replace(CHAMADO, ''));
    // E o título que estiver escrito na pergunta abre sempre.
    const capitulo: BookQuestion[] = [{ query: pedido || f, titulo: PEDE_ENSINO.test(f) || PEDE_RECEITA.test(f) ? pedido : '', frase: mensagem, take: 5 }];
    const sonho = coisasDoSonho(mensagem);
    if (sonho.length) capitulo.unshift({ query: sonho.join(' '), sonho, take: 6 });
    return { pecas: [], perguntas: [...certos, ...capitulo, ...perguntasLivres(mensagem), ...(daVida ? receitaPara(temaDe(mensagem)) : [])], regra: SEM_JOGO, ensina: certos.length > 0 && !tiposPedidos(mensagem).length };
  }
  const tipo = requestedOracle(mensagem);
  const precisaNascimento = ['numerology', 'cabala', 'astrology', 'anjos_72'].includes(tipo);
  if (precisaNascimento && !natal?.birthDate) {
    return { pecas: [], perguntas: perguntasLivres(mensagem), regra: `${SEM_JOGO} Para este cálculo falta a data de nascimento: peça que ela preencha em Meu Perfil.` };
  }
  const jogo: ChatDraw = drawForChat(mensagem, natal || { fullName: '', birthDate: '', birthTime: null, timezone: fuso }, fuso);
  return {
    raw: jogo.raw, pecas: pecasDaMesa(jogo.raw), perguntas: [...oracleBookQuestions(jogo.raw, mensagem), ...doTipoPedido(mensagem), ...(jogo.raw.ifa ? [] : receitaPara(temaDe(mensagem)))], rotulo: jogo.label, ...(jogo.raw.ifa ? { resumoDe: jogo.raw.ifa.name, ...(querEbo ? { trabalhosDe: jogo.raw.ifa.name } : {}) } : {}),
    regra: `O jogo foi feito de verdade para esta pergunta. Interprete EXATAMENTE o que saiu, citando pelo nome cada peça, sem deixar nenhuma de fora e sem inventar outra.\n${METHOD_NOTES[jogo.type] || ''}${jogo.type === 'ifa_256' ? `\n${REGRA_DO_OPELE}` : ''}\nO QUE SAIU:\n${JSON.stringify(jogo.raw)}`,
  };
}

/** A Vercel encerra em 60 s; depois da escrita ainda é preciso gravar a resposta ou devolver os créditos. */
const LIMITE_MS = 52_000;

export async function lerComLivro(p: {
  ai: Pick<GoogleGenAI, 'models'>;
  sistema: string;
  pedido: string;
  perguntas: BookQuestion[];
  pecas?: Peca[];
  /** O tipo da resposta: diz o que o site escreve e o que sobra para quem fala. */
  modo?: ModoDaFala;
  ebos?: number[];
  ebosDe?: number;
  trabalhosDe?: string;
  resumoDe?: string;
  preceitosDe?: string;
  /** O que saiu no odù da vida, já escrito pelo site. */
  abertura?: string;
  pergunta?: string;
  /** A frase com que o oráculo abre a leitura. */
  frase?: string;
  /** O convite do fim, já escrito com o que o livro tem. */
  oferta?: string;
  maxTokens?: number;
  temperatura?: number;
  inicio: number;
}): Promise<string> {
  const livro = p.perguntas.length ? await requireBookContext(p.perguntas) : '';
  // O que é do odù e do livro sai do site, palavra por palavra; quem escreve só liga isso à pessoa.
  const odu = p.resumoDe || p.trabalhosDe;
  // Jogo feito para uma pergunta da vida e hora de dor pedem fala. No resto o livro responde sozinho.
  const livre = Boolean(p.pecas?.length && !p.preceitosDe) || horaDeAcolher(p.pergunta || '');
  const doOdu: PedidoDoOdu = { livre, frase: p.frase, oferta: p.oferta, abertura: p.abertura, leitura: Boolean(p.resumoDe), vida: Boolean(p.preceitosDe), ebo: Boolean(p.trabalhosDe), pergunta: p.pergunta };
  const pecas = p.pecas || [];
  // Fora do odù é igual: receita e "o livro diz" saem do site. Só na hora da dor quem fala é ele, do começo ao fim.
  const dor = perguntaSobreSuicidio(p.pergunta || '') || isCrisisMessage(p.pergunta || '');
  const fala: PedidoDaFala | undefined = !odu && !p.ebosDe && !dor && p.modo ? { modo: p.modo, pergunta: p.pergunta, pecas, ebos: p.ebos, acolher: horaDeAcolher(p.pergunta || ''), frase: p.frase, oferta: p.oferta } : undefined;
  const base = `${p.pedido}\n${livro}${odu ? moldeDoOdu(livro, odu, doOdu) : fala ? moldeDaFala(livro, fala) : ''}`;
  const resta = () => LIMITE_MS - (Date.now() - p.inicio);
  const soAponta = p.trabalhosDe || p.resumoDe || p.modo === 'receita';
  const escrever = async (extra: string, tempo: number) =>
    (await escreverLeitura({ ai: p.ai, systemInstruction: p.sistema, prompt: base + extra, tempoTotalMs: tempo, maxTokens: p.maxTokens ?? 2500, temperatura: soAponta ? 0.2 : Math.min(p.temperatura ?? 0.6, 0.6) })).texto;

  // Lista de ebós e ebó pelo número: o livro já é a resposta.
  const pronto = Boolean(p.ebosDe) || Boolean(fala?.ebos?.length && montarFala('', livro, fala).trim()) || Boolean(odu && dispensaEscolha(livro, odu, doOdu));
  let texto = pronto ? '' : await escrever('', Math.max(12_000, resta() - (pecas.length ? 6_000 : 0)));
  if (p.ebosDe) {
    const lista = ebosInteiros(livro, p.ebosDe);
    return odu ? montarOdu(lista, livro, odu, { ...doOdu, livre: true }) : [lista, p.oferta || ''].filter(Boolean).join('\n\n');
  }
  // O nome do odù da vida já está na abertura.
  let faltam = pecasQueFaltam(`${p.abertura || ''}\n${texto}`, pecas);
  if (faltam.length && resta() > 5_000) {
    const mais = await escrever(`

VOCÊ JÁ ESCREVEU ESTA LEITURA, MAS DEIXOU PEÇAS DE FORA:
"""
${texto}
"""
Faltou ler: ${faltam.map((f) => f.titulo).join('; ')}.
Escreva agora só a continuação, com a mesma voz e em texto corrido, sem saudação, sem repetir o que já foi dito e sem se desculpar. Diga o nome de cada uma destas peças e o que ela traz para a pergunta, só com o sentido que está nos trechos.`, resta()).catch(() => '');
    if (mais.trim()) texto = `${texto}\n\n${mais.trim()}`;
  }
  const contexto = `${p.pergunta || ''} ${pecas.map((x) => `${x.titulo} ${x.nomes.join(' ')}`).join(' ')}`;
  if (fala && fala.modo !== 'receita' && !pronto) {
    const limpa = limparFala(texto, livro, contexto);
    // Escreveu receita ou citação de cabeça e sobrou pouco: escreve de novo, uma vez.
    if (limpa.length < texto.length * 0.6 && resta() > 9_000) {
      const outra = await escrever(`

VOCÊ ESCREVEU ISTO, E O SITE APAGOU BOA PARTE porque havia receita, citação ou "o livro ensina":
"""
${texto}
"""
Escreva a resposta inteira de novo, só com a sua leitura, sem nada disso. A última linha continua sendo a do trecho apontado.`, resta()).catch(() => '');
      if (limparFala(outra, livro, contexto).length > limpa.length) texto = outra;
    }
  }
  if (odu) {
    texto = montarOdu(doOdu.livre && !dor ? limparFala(texto, livro, contexto) : texto, livro, odu, doOdu);
    if (pecas.length && !dor) texto = completarPedido(texto, livro, odu, p.pergunta, p.oferta);
  } else if (fala) texto = montarFala(texto, livro, fala);
  else if (p.oferta) texto = `${texto}\n\n${p.oferta}`;
  faltam = pecasQueFaltam(`${p.abertura || ''}\n${texto}`, pecas);
  return faltam.length ? `${texto}\n\nNa mesa também saiu: ${faltam.map((f) => f.titulo).join('; ')}.` : texto;
}
