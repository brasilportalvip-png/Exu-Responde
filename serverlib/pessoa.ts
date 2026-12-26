/** Dados de nascimento por conta de verdade: numerologia do livro e posição real dos astros. Nada sorteado. */
import { anoDoCicloPessoal, calculateNumerology, parseBirthDateParts, reduceToSingleOrMaster } from '../src/oraculos/numerologyEngine.js';
import { calculateAstrology } from '../src/oraculos/astrologyEngine.js';
import { readSky, type SkyResult } from '../src/oraculos/skyEngine.js';

export type Elemento = 'Fogo' | 'Terra' | 'Ar' | 'Água';

export const ELEMENTO_DO_SIGNO: Record<string, Elemento> = {
  Áries: 'Fogo', Touro: 'Terra', Gêmeos: 'Ar', Câncer: 'Água', Leão: 'Fogo', Virgem: 'Terra',
  Libra: 'Ar', Escorpião: 'Água', Sagitário: 'Fogo', Capricórnio: 'Terra', Aquário: 'Ar', Peixes: 'Água',
};
export const REGENTE_DO_SIGNO: Record<string, string> = {
  Áries: 'Marte', Touro: 'Vênus', Gêmeos: 'Mercúrio', Câncer: 'Lua', Leão: 'Sol', Virgem: 'Mercúrio',
  Libra: 'Vênus', Escorpião: 'Plutão/Marte', Sagitário: 'Júpiter', Capricórnio: 'Saturno', Aquário: 'Urano/Saturno', Peixes: 'Netuno/Júpiter',
};

export interface PerfilNatal {
  signoSolar: string;
  elementoSigno: Elemento;
  planetaRegente: string;
  /** Vazio quando a Lua trocou de signo no dia e a hora não foi informada. */
  luaNatal: string;
  faseLua: string;
  planetasNatais: Array<{ astro: string; signo: string }>;
  elementoDominante: string;
  /** Parte dos astros do nascimento em cada elemento, em porcentagem. */
  mapaVibracional: { Fogo: number; Terra: number; Ar: number; Agua: number };
  destinyNumber: number;
  soulNumber: number;
  expressionNumber: number;
  personalityNumber: number;
  personalYear: number;
  karmicLessons: number[];
}

const FUSO = 'America/Sao_Paulo';

/** O instante do nascimento no horário de Brasília, com o horário de verão da época. */
export function instanteDoNascimento(birthDate: string, hora: number, minuto = 0): Date {
  const { day, month, year } = parseBirthDateParts(birthDate);
  const comoUtc = Date.UTC(year, month - 1, day, hora, minuto);
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: FUSO, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(new Date(comoUtc)).map((p) => [p.type, Number(p.value)]),
  );
  const local = Date.UTC(partes.year, partes.month - 1, partes.day, partes.hour, partes.minute, partes.second);
  return new Date(comoUtc + (comoUtc - local));
}

const lerHora = (h?: string | null) => {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(String(h || '').trim());
  return m ? { hora: Number(m[1]), minuto: Number(m[2]) } : null;
};

const CONSOANTES: Record<string, number> = { B: 2, C: 3, D: 4, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, Q: 8, R: 9, S: 1, T: 2, V: 4, W: 5, X: 6, Y: 7, Z: 8 };
function personalidade(nome: string): number {
  const letras = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  return reduceToSingleOrMaster([...letras].reduce((s, l) => s + (CONSOANTES[l] || 0), 0) || 1);
}

export function perfilNatal(birthName: string, birthDate: string, birthTime?: string | null, agora = new Date()): PerfilNatal {
  const hora = lerHora(birthTime);
  const hhmm = hora ? `${String(hora.hora).padStart(2, '0')}:${String(hora.minuto).padStart(2, '0')}` : null;
  const numeros = calculateNumerology(birthName, birthDate, anoDoCicloPessoal(birthDate, agora));
  const ceu: SkyResult = readSky(instanteDoNascimento(birthDate, hora?.hora ?? 12, hora?.minuto ?? 0));
  const luaCerta = Boolean(hora) || readSky(instanteDoNascimento(birthDate, 0)).moonSign === readSky(instanteDoNascimento(birthDate, 23, 59)).moonSign;

  const astros = [
    { astro: 'Sol', signo: ceu.sunSign },
    ...(luaCerta ? [{ astro: 'Lua', signo: ceu.moonSign }] : []),
    ...ceu.planets.map((p) => ({ astro: p.name, signo: p.sign })),
  ];
  const conta: Record<Elemento, number> = { Fogo: 0, Terra: 0, Ar: 0, Água: 0 };
  for (const a of astros) conta[ELEMENTO_DO_SIGNO[a.signo]]++;
  const parte = (e: Elemento) => Math.round((conta[e] / astros.length) * 100);
  const maior = Math.max(...Object.values(conta));

  return {
    signoSolar: ceu.sunSign,
    elementoSigno: ELEMENTO_DO_SIGNO[ceu.sunSign],
    planetaRegente: REGENTE_DO_SIGNO[ceu.sunSign],
    luaNatal: luaCerta ? ceu.moonSign : '',
    faseLua: calculateAstrology(birthDate, hhmm).lunarPhase,
    planetasNatais: astros,
    elementoDominante: (Object.keys(conta) as Elemento[]).filter((e) => conta[e] === maior).join(' e '),
    mapaVibracional: { Fogo: parte('Fogo'), Terra: parte('Terra'), Ar: parte('Ar'), Agua: parte('Água') },
    destinyNumber: numeros.lifePathNumber,
    soulNumber: numeros.soulUrgeNumber,
    expressionNumber: numeros.expressionNumber,
    personalityNumber: personalidade(birthName),
    personalYear: numeros.personalYear,
    karmicLessons: numeros.karmicLessons ?? [],
  };
}

const NOME_COMPOSTO = /\p{Lu}[\p{L}'’-]+(?:(?:\s+(?:d[aeo]s?|e))?\s+\p{Lu}[\p{L}'’-]+)+/gu;
/** Palavras que começam frase ou chamam a casa, e não são nome de gente. */
const NAO_E_NOME = /^(?:(?:exu|laroy[eê]|oi|ol[aá]|salve|bom|boa|dia|tarde|noite|quero|queria|gostaria|saber|jogue|joga|tire|tira|fa[cç]a|fale|veja|leia|consulte|calcule|tarot?|tar[oô]|b[uú]zios|if[aá]|para|pra|sobre|como|qual|quem|ser[aá]|que|meu|minha|nosso|nossa|marido|esposa|esposo|namorad[oa]|noiv[oa]|ex|amor|chefe|s[oó]ci[oa]|amig[oa]|irm[aã]o?|filh[oa]|pai|m[aã]e|ele|ela|nome|completo|dele|dela|nascid[oa]|nasceu|data|sr|sra|senhor|senhora|seu|dona|de|do|da|e)\.?\s+)+/iu;
const DEPOIS_DO_NOME = /\s*(?:\d|\(|\b(?:nascid[oa]|nasceu|nasc|data|dn|signo|hor[aá]rio|às|as|em|no dia|dia)\b).*$/iu;

/** O nome de quem nasceu na data citada: inteiro, sem engolir o resto da frase. */
export function nomeDaOutraPessoa(texto: string): string {
  const limpa = (t: string) => `${t.trim()} `.replace(NAO_E_NOME, '').trim();
  const rotulo = texto.match(/\bnome[^:\n]{0,25}:\s*([^\n\r,;]+)/i)?.[1];
  if (rotulo) {
    const n = limpa(rotulo.replace(DEPOIS_DO_NOME, ''));
    if (n) return n;
  }
  const data = texto.search(/\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{4}-\d{2}-\d{2}/);
  const nomes = [...texto.matchAll(NOME_COMPOSTO)]
    .map((m) => ({ onde: m.index ?? 0, nome: limpa(m[0]) }))
    .filter((m) => m.nome.split(/\s+/).length > 1);
  // Vale o nome mais perto da data, de preferência o que vem antes dela.
  const antes = nomes.filter((m) => data < 0 || m.onde < data);
  return (antes[antes.length - 1] ?? nomes[0])?.nome ?? '';
}
