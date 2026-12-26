import { MoonPhase, SunPosition } from '../vendor/astronomy.js';
import { parseAndValidateDate } from '../utils/dateNormalizer.js';

export interface AstrologyResult {
  methodVersion: string;
  sunSign: string;
  element: 'Fogo' | 'Terra' | 'Ar' | 'Água';
  modality: 'Cardinal' | 'Fixo' | 'Mutável';
  planetaryHourRuler: string | null;
  hourKnown: boolean;
  lunarPhase: string; // Fase Lunar do Nascimento
  lunarPhaseDescription: string;
  cosmicAdvice: string;
}

const CHALDEAN_PLANETS = ['Saturno', 'Júpiter', 'Marte', 'Sol', 'Vênus', 'Mercúrio', 'Lua'];

const SIGNS: ReadonlyArray<{ sign: string; element: AstrologyResult['element']; modality: AstrologyResult['modality'] }> = [
  { sign: 'Áries', element: 'Fogo', modality: 'Cardinal' }, { sign: 'Touro', element: 'Terra', modality: 'Fixo' },
  { sign: 'Gêmeos', element: 'Ar', modality: 'Mutável' }, { sign: 'Câncer', element: 'Água', modality: 'Cardinal' },
  { sign: 'Leão', element: 'Fogo', modality: 'Fixo' }, { sign: 'Virgem', element: 'Terra', modality: 'Mutável' },
  { sign: 'Libra', element: 'Ar', modality: 'Cardinal' }, { sign: 'Escorpião', element: 'Água', modality: 'Fixo' },
  { sign: 'Sagitário', element: 'Fogo', modality: 'Mutável' }, { sign: 'Capricórnio', element: 'Terra', modality: 'Cardinal' },
  { sign: 'Aquário', element: 'Ar', modality: 'Fixo' }, { sign: 'Peixes', element: 'Água', modality: 'Mutável' },
];

export function calculateAstrology(birthDateStr: string, birthTimeStr?: string | null, timezone: string = 'America/Sao_Paulo'): AstrologyResult {
  const { year, month, day } = parseAndValidateDate(birthDateStr);

  let hour: number | null = null;
  let hourKnown = false;

  if (birthTimeStr && typeof birthTimeStr === 'string' && birthTimeStr.trim() !== '') {
    const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(birthTimeStr.trim());
    if (timeMatch) {
      hour = parseInt(timeMatch[1], 10);
      hourKnown = true;
    }
  }

  // 1. Signo: onde o Sol estava de verdade no nascimento (nos dias de virada, a tabela fixa erra).
  // Horário de Brasília; sem a hora, usa o meio do dia só para esta conta.
  const birthInstant = (h: number) => new Date(Date.UTC(year, month - 1, day, h + 3));
  const sun = SIGNS[Math.floor(SunPosition(birthInstant(hour ?? 12)).elon / 30) % 12];
  const { sign: sunSign, element, modality } = sun;

  // 2. Planetary Hour Ruler (STRICTLY when birth time is authentically known; NEVER default to 12:00)
  let planetaryHourRuler: string | null = null;
  if (hourKnown && hour !== null) {
    // O dia planetário começa ao nascer do Sol (6h): a primeira hora é do planeta do dia.
    // Antes das 6h ainda vale o dia anterior.
    const dayOfWeek = new Date(Date.UTC(year, month - 1, day - (hour < 6 ? 1 : 0))).getUTCDay();
    const dayRulers = [3, 6, 2, 5, 1, 4, 0]; // domingo Sol, segunda Lua, terça Marte, quarta Mercúrio, quinta Júpiter, sexta Vênus, sábado Saturno
    const hourIndex = (dayRulers[dayOfWeek] + ((hour + 18) % 24)) % 7;
    planetaryHourRuler = CHALDEAN_PLANETS[hourIndex];
  }

  // 3. Fase da Lua no nascimento, pelo ângulo real entre a Lua e o Sol.
  // Sem a hora, compara o começo e o fim do dia: se a fase mudou, diz que mudou.
  const getPhaseData = (angle: number) => {
    if (angle < 22.5 || angle >= 337.5) {
      return { phase: 'Lua Nova', desc: 'Momento sagrado de plantar sementes silenciosas e focar nos desejos essenciais.' };
    } else if (angle < 67.5) {
      return { phase: 'Lua Crescente', desc: 'Fase de expansão, força de vontade, coragem e superação dos primeiros obstáculos.' };
    } else if (angle < 157.5) {
      return { phase: 'Quarto Crescente', desc: 'Momento de decisão firme, alinhamento de compromissos e consolidação de planos.' };
    } else if (angle < 202.5) {
      return { phase: 'Lua Cheia', desc: 'Apogeu de luz e magnetismo, clareza total, fertilidade e realização de propósitos.' };
    } else if (angle < 247.5) {
      return { phase: 'Lua Disseminadora / Minguante', desc: 'Fase de colheita consciente, partilha de sabedoria e limpeza do que já não serve.' };
    } else if (angle < 292.5) {
      return { phase: 'Quarto Minguante', desc: 'Tempo de purificação profunda, corte de amarras e liberação de pesos espirituais.' };
    } else {
      return { phase: 'Lua Balsâmica', desc: 'Ciclo de renovação da alma, descanso sagrado e preparação para o novo ciclo.' };
    }
  };

  let lunarPhase: string;
  let lunarPhaseDescription: string;

  if (hourKnown && hour !== null) {
    const data = getPhaseData(MoonPhase(birthInstant(hour)));
    lunarPhase = data.phase;
    lunarPhaseDescription = data.desc;
  } else {
    const startData = getPhaseData(MoonPhase(birthInstant(0)));
    const endData = getPhaseData(MoonPhase(birthInstant(24)));

    if (startData.phase === endData.phase) {
      lunarPhase = startData.phase;
      lunarPhaseDescription = `${startData.desc} (Fase constante ao longo de todo o dia de nascimento).`;
    } else {
      lunarPhase = `Transição Lunar (${startData.phase} para ${endData.phase})`;
      lunarPhaseDescription = `No dia do seu nascimento a Lua transitou de ${startData.phase} para ${endData.phase}. Como o horário exato de nascimento não foi informado, a vibração lunar integra essa transição sagrada.`;
    }
  }

  const hourText = planetaryHourRuler
    ? `hora planetária natal de ${planetaryHourRuler}`
    : 'hora planetária não calculada (hora de nascimento não informada)';

  const cosmicAdvice = `Nascido(a) sob a força do Sol em ${sunSign} (Elemento ${element}, Modo ${modality}), com vibração natal da ${lunarPhase} e ${hourText}. Para que seus caminhos fluam com a força de Seu Zé Pelintra, use a energia do seu elemento ${element} com sabedoria e honre os ritmos da Lua em suas decisões.`;

  return {
    methodVersion: 'Astrologia-Horaria-Calc-v2',
    sunSign,
    element,
    modality,
    planetaryHourRuler,
    hourKnown,
    lunarPhase,
    lunarPhaseDescription,
    cosmicAdvice,
  };
}
