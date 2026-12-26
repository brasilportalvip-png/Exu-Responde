import { guardianAngel } from './angelsEngine.js';
import { parseAndValidateDate } from '../utils/dateNormalizer.js';

export interface GuardianAngel {
  number: number;
  name: string;
  choir: string;
  archangel: string;
  period: string;
}

export interface CabalaResult {
  methodVersion: string;
  sephirahNumber: number;
  sephirahName: string;
  divineAttribute: string;
  rulingArchangel: string;
  guardianAngel: GuardianAngel;
  angelicChoir: string;
  spiritualGuidance: string;
}

const SEPHIROTH = [
  { number: 1, name: 'Kether (Coroa)', attribute: 'Vontade Divina e Propósito Primordial', archangel: 'Metatron', choir: 'Serafins' },
  { number: 2, name: 'Chokmah (Sabedoria)', attribute: 'Intuição Pura e Sabedoria Criativa', archangel: 'Raziel', choir: 'Querubins' },
  { number: 3, name: 'Binah (Entendimento)', attribute: 'Discernimento, Estrutura e Compreensão Profunda', archangel: 'Tzaphkiel', choir: 'Tronos' },
  { number: 4, name: 'Chesed (Misericórdia)', attribute: 'Generosidade, Expansão e Amor Incondicional', archangel: 'Tzadkiel', choir: 'Dominações' },
  { number: 5, name: 'Geburah (Fortaleza)', attribute: 'Coragem, Firmeza, Disciplina e Proteção', archangel: 'Kamael', choir: 'Potências' },
  { number: 6, name: 'Tiphareth (Beleza)', attribute: 'Harmonia, Equilíbrio do Coração e Conexão Superior', archangel: 'Raphael', choir: 'Virtudes' },
  { number: 7, name: 'Netzach (Vitória)', attribute: 'Perseverança, Paixão e Superação das Provações', archangel: 'Haniel', choir: 'Principados' },
  { number: 8, name: 'Hod (Glória)', attribute: 'Comunicação Clara, Verdade e Intelecto Espiritual', archangel: 'Michael', choir: 'Arcanjos' },
  { number: 9, name: 'Yesod (Fundamento)', attribute: 'Sensibilidade Astral, Imaginação e Alicerce', archangel: 'Gabriel', choir: 'Anjos' },
  { number: 10, name: 'Malkuth (Reino)', attribute: 'Materialização, Realização Terrena e Força no Mundo', archangel: 'Sandalphon', choir: 'Ishim' },
];

export function calculateCabala(birthDateStr: string, birthTimeStr?: string | null): CabalaResult {
  const { day, month, year } = parseAndValidateDate(birthDateStr);

  // 1. Sephirah calculation (reduction of full birth date digits to 1..10)
  const digits = `${day}${month}${year}`.split('').map(Number);
  let sum = digits.reduce((acc, d) => acc + d, 0);
  while (sum > 10) {
    sum = String(sum).split('').map(Number).reduce((acc, d) => acc + d, 0);
  }
  const sephirahIndex = Math.max(1, Math.min(10, sum)) - 1;
  const sephirah = SEPHIROTH[sephirahIndex];

  // 2. Anjo da guarda: a faixa de 5 graus onde o Sol estava no nascimento
  const foundAngel: GuardianAngel = guardianAngel(birthDateStr, birthTimeStr);

  const spiritualGuidance = `Pela sagrada Tradição da Árvore da Vida, a sua centelha vibra sob a esfera de ${sephirah.name}, regida pelo Arcanjo ${sephirah.archangel}. O seu Anjo Guardião é ${foundAngel.name}, do Coro dos ${foundAngel.choir}. Para abrir caminhos, aja com a dignidade da sua esfera e não se desvie da sua retidão moral.`;

  return {
    methodVersion: 'Cabala-Hermetica-72-Anjos-v2',
    sephirahNumber: sephirah.number,
    sephirahName: sephirah.name,
    divineAttribute: sephirah.attribute,
    rulingArchangel: sephirah.archangel,
    guardianAngel: foundAngel,
    angelicChoir: foundAngel.choir,
    spiritualGuidance,
  };
}
