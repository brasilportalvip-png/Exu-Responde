import type { BuziosResult, NatalData, OracleRawResult, OracleReadingRecord } from '../types/spiritual.js';
import { drawAngel, guardianAngel } from './angelsEngine.js';
import { calculateAstrology } from './astrologyEngine.js';
import { drawBaralhoCigano } from './baralhoCiganoEngine.js';
import { drawBaralhoTradicional } from './baralhoTradicionalEngine.js';
import { MERINDILOGUN_ODUS, throwBuzios } from './buziosEngine.js';
import { calculateCabala } from './cabalaEngine.js';
import { rollThreeDice } from './dadosEngine.js';
import { drawDaimon } from './daimonsEngine.js';
import { drawHebrewLetters } from './hebrewLettersEngine.js';
import { ifaOdu, IFA_ODUS, throwOpele, type IfaResult } from './ifaEngine.js';
import { castThreeCoins } from './moedasEngine.js';
import { calculateNumerology } from './numerologyEngine.js';
import { readSky } from './skyEngine.js';
import { drawTarotCards } from './tarotEngine.js';

type OracleType = OracleReadingRecord['oracleType'];

const plain = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const ODU_BY_NAME = new Map<string, IfaResult>();
IFA_ODUS.forEach((_, r) => IFA_ODUS.forEach((__, l) => {
  const odu = ifaOdu(r, l);
  ODU_BY_NAME.set(plain(odu.name), odu);
  if (odu.isMeji) {
    ODU_BY_NAME.set(`${plain(odu.right)} meji`, odu);
    ODU_BY_NAME.set(`eji ${plain(odu.right)}`, odu);
  }
}));

/** Nomes simples dos odùs do jogo de búzios, em português e em iorubá. */
const BUZIOS_NAMES: ReadonlyArray<[number, string[]]> = [
  [1, ['okanran', 'okaran']], [2, ['ejioko']], [3, ['etaogunda', 'eta ogunda', 'ogunda']], [4, ['irosun', 'irossun', 'iroso']],
  [5, ['oxe', 'ose', 'oshe']], [6, ['obara']], [7, ['odi']], [8, ['ejionile', 'ejionle']], [9, ['ossa', 'osa']], [10, ['ofun']],
  [11, ['owarin', 'owonrin', 'ojuani']], [12, ['ejilaxebora', 'ejila xebora', 'ejila sebora']], [13, ['ejiologbon', 'ologbon', 'oyeku']],
  [14, ['ika']], [15, ['obeogunda', 'obe ogunda']], [16, ['alafia', 'alaafia']],
];

const CARDINAIS = ['', 'um', 'dois', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis'];
const ORDINAIS = ['', '', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'setimo', 'oitavo', 'nono', 'decimo', 'decimo primeiro', 'decimo segundo', 'decimo terceiro', 'decimo quarto', 'decimo quinto', 'decimo sexto'];
const NUMERO = `(\\d{1,2}(?=[oa]? )|${[...ORDINAIS, ...CARDINAIS].filter(Boolean).sort((a, b) => b.length - a.length).join('|')})[oa]?`;
const PELO_NUMERO = [new RegExp(` odu (?:de )?(?:numero |num |n |no )?${NUMERO} `), new RegExp(` ${NUMERO} odu `), new RegExp(` ${NUMERO} (?:buzios )?abertos `)];

/** "Odu 7", "7º odu", "sete búzios abertos": o número de 1 a 16 que a pessoa disse. */
function numeroDoOdu(text: string): number | undefined {
  for (const rx of PELO_NUMERO) {
    const dito = rx.exec(text)?.[1];
    // "Me fala de um odù" não é o odù de número 1.
    if (!dito || (dito === 'um' && rx === PELO_NUMERO[1])) continue;
    const n = /^\d/.test(dito) ? Number(dito) : Math.max(CARDINAIS.indexOf(dito), ORDINAIS.indexOf(dito));
    if (n >= 1 && n <= 16) return n;
  }
  return undefined;
}

export interface AskedOdu {
  name: string;
  raw: OracleRawResult;
  /** Pediu pelo número: o que explicar sobre as duas contagens do livro. */
  contagem?: string;
  /** A mesma conta, já escrita para quem perguntou. */
  contaDita?: string;
}

export const PEDE_ITAN = /\bitans?\b/;
/** Odù que a pessoa citou: "Òdí Méjì", "oyeku irosun", "o que é Obará?", "fala do odù Ogbè". */
export function namedOdu(message: string): AskedOdu | undefined {
  const text = ` ${plain(message)} `;
  if (PEDE_ITAN.test(text)) {
    // "itan Fulano visita Ọ̀bàrà Ògúndá Ọ̀bàrà": o nome do itan pode citar outro odù. O dele é o último dito.
    const ditos = [...ODU_BY_NAME].map(([name, odu]) => ({ name, odu, fim: text.lastIndexOf(` ${name} `) + name.length })).filter((d) => text.includes(` ${d.name} `)).sort((a, b) => b.fim - a.fim || b.name.length - a.name.length);
    if (ditos.length) return { name: ditos[0].odu.name, raw: { ifa: ditos[0].odu } };
  }
  for (const [name, odu] of ODU_BY_NAME) if (text.includes(` ${name} `)) return { name: odu.name, raw: { ifa: odu } };
  const explains = /\b(o que (e|significa|quer dizer|diz)|fal[ae]|quem e|expli\w+|sobre|ensin\w+|ebos?|trabalhos?|oferendas?|banhos?|rezas?|itans?|preceitos?|proibic\w+|filh[oa]s?|conselhos?)\b/.test(text);
  // "Odi" sozinho, ou "Exu, Obará?", também é pergunta sobre o odù.
  const so = text.replace(/\b(exu|o|a|me|de|do|da)\b/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [open, names] of BUZIOS_NAMES) {
    // "Oxe" também é interjeição: sozinho, só vale depois da palavra odù.
    const hit = names.map(plain).some((n) => text.includes(` odu ${n} `) || (explains && n !== 'oxe' && text.includes(` ${n} `)) || (n === 'oxe' && /\b(ebos?|trabalhos?|filh[oa]s?|significado) d[eo] oxe\b/.test(text)) || (n !== 'oxe' && so === n));
    if (hit) return { name: MERINDILOGUN_ODUS[open].name, raw: { buzios: { openCount: open, oduName: MERINDILOGUN_ODUS[open].name } as BuziosResult } };
  }
  const single = IFA_ODUS.findIndex((o) => text.includes(` odu ${plain(o.name)} `));
  if (single >= 0) return { name: ifaOdu(single, single).name, raw: { ifa: ifaOdu(single, single) } };
  const n = numeroDoOdu(text);
  if (n) {
    // O livro tem duas contagens: búzios abertos no jogo (que numera os ebós) e ordem de chegada de Ifá.
    const buzios = MERINDILOGUN_ODUS[n].name;
    const ifa = ifaOdu(n - 1, n - 1);
    const deIfa = /\b(ifa|ordem de chegada|opele)\b/.test(text);
    const name = deIfa ? ifa.name : buzios;
    return {
      name,
      raw: deIfa ? { ifa } : { buzios: { openCount: n, oduName: buzios } as BuziosResult },
      contagem: `A pessoa pediu pelo número ${n}. Pelos búzios abertos, que é como o livro numera o jogo e os ebós, o ${n} é ${buzios}; na ordem de chegada de Ifá, o ${n}º é ${ifa.name}. Diga essa diferença em uma frase e ensine ${name}, do começo ao fim. Uma lista do livro, de outra casa, troca alguns números: siga esta contagem.`,
      contaDita: `Pelos búzios abertos, que é como o livro numera o jogo e os ebós, o ${n} é **${buzios}**. Na ordem de chegada de Ifá, o ${n}º é **${ifa.name}**. Aqui vai ${name}.`,
    };
  }
  return undefined;
}

/** Qual jogo a pessoa pediu. Sem pedido claro, continua sendo o tarot. */
export function requestedOracle(message: string): OracleType {
  const t = plain(message);
  if (/\btaro(t|s)?\b/.test(t)) return 'tarot';
  if (/\b(daimon|daimons|daemon|daemons|goetia)\b/.test(t)) return 'daimons_72';
  if (/\bbuzios?\b|\bmerindilogun\b|\bodus?\b.*\b(cai|caiu|cairam|caida|caidas)\b|\b(cai|caiu|cairam|caida|caidas)\b.*\bodus?\b/.test(t)) return 'buzios_completo';
  if (/\b(ifa|odu|odus|opele)\b/.test(t)) return 'ifa_256';
  if (/\bcigan[oa]\b.*\b(baralho|cartas?)\b|\b(baralho|cartas?)\b.*\bcigan[oa]\b/.test(t)) return 'baralho_cigano';
  if (/\bbaralho (comum|tradicional|normal)\b/.test(t)) return 'baralho_tradicional';
  if (/\bletras? (hebraicas?|sagradas?|da cabala)\b/.test(t)) return 'cabala_letras';
  if (/\b(anjo da guarda|72 anjos|meus anjos|os anjos|qual (o )?(meu )?anjo)\b/.test(t)) return 'anjos_72';
  if (/\b(cabala|sefirot)\b/.test(t)) return 'cabala';
  if (/\b(numerologia|caminho de vida)\b/.test(t)) return 'numerology';
  if (/\b(fases? da lua|lua (de )?hoje|ceu (de )?(hoje|agora))\b/.test(t)) return 'lua_ceu';
  if (/\b(astrologia|mapa astral|meu signo)\b/.test(t)) return 'astrology';
  if (/\b(jog\w*|lanc\w*|oraculo d[ae]s) (as |os )?(3 |tres )?moedas\b/.test(t)) return 'moedas';
  if (/\b(jog\w*|lanc\w*|oraculo d[ae]s|oraculo dos) (os )?(3 |tres )?dados\b/.test(t)) return 'dados';
  return 'tarot';
}

export interface ChatDraw { type: OracleType; raw: OracleRawResult; label?: string }

/** Faz de verdade o jogo pedido no chat. */
export function drawForChat(message: string, natal: NatalData, timezone: string): ChatDraw {
  const type = requestedOracle(message);
  switch (type) {
    case 'ifa_256': {
      const ifa = throwOpele();
      return { type, raw: { ifa }, label: ifa.name };
    }
    case 'buzios_completo': {
      const buzios = throwBuzios();
      const buziosSegundaCaida = throwBuzios();
      return { type, raw: { buzios, buziosSegundaCaida }, label: `${buzios.oduName} e ${buziosSegundaCaida.oduName}` };
    }
    case 'baralho_cigano': {
      const baralhoCigano = drawBaralhoCigano(3);
      return { type, raw: { baralhoCigano }, label: baralhoCigano.cards.map((c) => c.card.name).join(', ') };
    }
    case 'baralho_tradicional': {
      const baralhoTradicional = drawBaralhoTradicional(3);
      return { type, raw: { baralhoTradicional }, label: baralhoTradicional.cards.map((c) => c.card.name).join(', ') };
    }
    case 'cabala_letras': {
      const letras = drawHebrewLetters();
      return { type, raw: { letras }, label: letras.map((l) => l.letter.name).join(', ') };
    }
    case 'anjos_72': {
      const anjos = { guardiao: guardianAngel(natal.birthDate, natal.birthTime), mensageiro: drawAngel() };
      return { type, raw: { anjos }, label: `${anjos.guardiao.name} e ${anjos.mensageiro.name}` };
    }
    case 'daimons_72': {
      const daimon = drawDaimon();
      return { type, raw: { daimon }, label: daimon.name };
    }
    case 'cabala': return { type, raw: { cabala: calculateCabala(natal.birthDate, natal.birthTime) } };
    case 'numerology': return { type, raw: { numerology: calculateNumerology(natal.fullName, natal.birthDate) } };
    case 'astrology': return { type, raw: { astrology: calculateAstrology(natal.birthDate, natal.birthTime, timezone) } };
    case 'lua_ceu': return { type, raw: { ceu: readSky(new Date(), timezone) } };
    case 'moedas': return { type, raw: { moedas: castThreeCoins() } };
    case 'dados': return { type, raw: { dados: rollThreeDice() } };
    default: {
      // "três cartas", "um jogo", "passado, presente e futuro": três. "uma carta": uma.
      const t = plain(message);
      const tres = /\b(tres|3|passado|futuro|jogo|tiragem|as cartas|minhas cartas|jogue|joga|jogar)\b/.test(t) && !/\b(uma|1) carta\b/.test(t);
      const tarotSpread = drawTarotCards(tres ? 3 : 1, { positionLabels: tres ? ['Passado', 'Presente', 'Futuro'] : ['A carta'] });
      return { type: 'tarot', raw: { tarotSpread }, label: tarotSpread.map((c) => c.card.name).join(', ') };
    }
  }
}
