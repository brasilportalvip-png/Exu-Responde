import crypto from 'crypto';
import { SearchSunLongitude, SunPosition } from '../vendor/astronomy.js';
import { parseAndValidateDate } from '../utils/dateNormalizer.js';

/** Os 72 anjos do Shem ha-Mephorash, em ordem. Cada um rege 5 graus do Sol, a partir de 0° de Áries. */
const ANGEL_NAMES = [
  'Vehuiah', 'Jeliel', 'Sitael', 'Elemiah', 'Mahasiah', 'Lelahel', 'Achaiah', 'Cahethel',
  'Haziel', 'Aladiah', 'Laoviah', 'Hahahiah', 'Yezalel', 'Mebahel', 'Hariel', 'Hakamiah',
  'Lauviah', 'Caliel', 'Leuviah', 'Pahaliah', 'Nelchael', 'Yeiayel', 'Melahel', 'Haheuiah',
  'Nith-Haiah', 'Haaiah', 'Yerathel', 'Seheiah', 'Reiyel', 'Omael', 'Lecabel', 'Vasariah',
  'Yehuiah', 'Lehahiah', 'Chavakiah', 'Menadel', 'Aniel', 'Haamiah', 'Rehael', 'Ieiazel',
  'Hahahel', 'Mikael', 'Veuliah', 'Yelahiah', 'Sealiah', 'Ariel', 'Asaliah', 'Mihael',
  'Vehuel', 'Daniel', 'Hahasiah', 'Imamiah', 'Nanael', 'Nithael', 'Mebahiah', 'Poyel',
  'Nemamiah', 'Yeialel', 'Harahel', 'Mitzrael', 'Umabel', 'Iah-Hel', 'Anauel', 'Mehiel',
  'Damabiah', 'Manakel', 'Eiael', 'Habuhiah', 'Rochel', 'Jabamiah', 'Haiaiel', 'Mumiah',
] as const;

/** Nove coros de oito anjos, cada um com o seu arcanjo. */
const CHOIRS = [
  { choir: 'Serafins', archangel: 'Metatron' },
  { choir: 'Querubins', archangel: 'Raziel' },
  { choir: 'Tronos', archangel: 'Tzaphkiel' },
  { choir: 'Dominações', archangel: 'Tzadkiel' },
  { choir: 'Potestades', archangel: 'Kamael' },
  { choir: 'Virtudes', archangel: 'Rafael' },
  { choir: 'Principados', archangel: 'Haniel' },
  { choir: 'Arcanjos', archangel: 'Miguel' },
  { choir: 'Anjos', archangel: 'Gabriel' },
] as const;

const SIGNS = ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'];

export interface Angel {
  number: number;
  name: string;
  choir: string;
  archangel: string;
  /** Faixa do Sol: "10° a 15° de Câncer". */
  degrees: string;
}

export function angelByNumber(number: number): Angel {
  const i = number - 1;
  const start = (i % 6) * 5;
  return { number, name: ANGEL_NAMES[i], ...CHOIRS[Math.floor(i / 8)], degrees: `${start}° a ${start + 5}° de ${SIGNS[Math.floor(i / 6)]}` };
}

/** Anjo da guarda pelo nascimento: a faixa de 5° onde o Sol estava. Sem a hora, usa o meio-dia de Brasília. */
export function guardianAngel(birthDate: string, birthTime?: string | null): Angel & { period: string } {
  const { year, month, day } = parseAndValidateDate(birthDate);
  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((birthTime || '').trim());
  const birth = new Date(Date.UTC(year, month - 1, day, time ? Number(time[1]) + 3 : 15, time ? Number(time[2]) : 0));
  const angel = angelByNumber(Math.floor(SunPosition(birth).elon / 5) + 1);
  const limit = (longitude: number, from: number) => SearchSunLongitude(longitude % 360, new Date(birth.getTime() + from * 86_400_000), 14)?.date;
  const format = (d?: Date) => (d ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }).format(d) : '');
  return { ...angel, period: `${format(limit((angel.number - 1) * 5, -7))} a ${format(limit(angel.number * 5, -1))}` };
}

export const drawAngel = (): Angel => angelByNumber(crypto.randomInt(1, 73));
