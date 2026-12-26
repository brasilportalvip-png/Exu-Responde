import crypto from 'crypto';
import { angelByNumber, type Angel } from './angelsEngine.js';

/** Os 72 daimons da Goetia, em ordem: [nome, título]. */
const DAIMONS: ReadonlyArray<readonly [string, string]> = [
  ['Bael', 'rei'], ['Agares', 'duque'], ['Vassago', 'príncipe'], ['Samigina', 'marquês'],
  ['Marbas', 'presidente'], ['Valefor', 'duque'], ['Amon', 'marquês'], ['Barbatos', 'duque'],
  ['Paimon', 'rei'], ['Buer', 'presidente'], ['Gusion', 'duque'], ['Sitri', 'príncipe'],
  ['Beleth', 'rei'], ['Leraje', 'marquês'], ['Eligos', 'duque'], ['Zepar', 'duque'],
  ['Botis', 'presidente e conde'], ['Bathin', 'duque'], ['Sallos', 'duque'], ['Purson', 'rei'],
  ['Marax', 'conde e presidente'], ['Ipos', 'conde e príncipe'], ['Aim', 'duque'], ['Naberius', 'marquês'],
  ['Glasya-Labolas', 'presidente e conde'], ['Bune', 'duque'], ['Ronové', 'marquês e conde'], ['Berith', 'duque'],
  ['Astaroth', 'duque'], ['Forneus', 'marquês'], ['Foras', 'presidente'], ['Asmoday', 'rei'],
  ['Gaap', 'presidente e príncipe'], ['Furfur', 'conde'], ['Marchosias', 'marquês'], ['Stolas', 'príncipe'],
  ['Phenex', 'marquês'], ['Halphas', 'conde'], ['Malphas', 'presidente'], ['Räum', 'conde'],
  ['Focalor', 'duque'], ['Vepar', 'duque'], ['Sabnock', 'marquês'], ['Shax', 'marquês'],
  ['Vine', 'rei e conde'], ['Bifrons', 'conde'], ['Uvall', 'duque'], ['Haagenti', 'presidente'],
  ['Crocell', 'duque'], ['Furcas', 'cavaleiro'], ['Balam', 'rei'], ['Alloces', 'duque'],
  ['Camio', 'presidente'], ['Murmur', 'duque e conde'], ['Orobas', 'príncipe'], ['Gremory', 'duque'],
  ['Osé', 'presidente'], ['Amy', 'presidente'], ['Oriax', 'marquês'], ['Vapula', 'duque'],
  ['Zagan', 'rei e presidente'], ['Volac', 'presidente'], ['Andras', 'marquês'], ['Haures', 'duque'],
  ['Andrealphus', 'marquês'], ['Cimejes', 'marquês'], ['Amdusias', 'duque'], ['Belial', 'rei'],
  ['Decarabia', 'marquês'], ['Seere', 'príncipe e rei'], ['Dantalion', 'duque'], ['Andromalius', 'conde'],
];

export interface DaimonResult {
  number: number;
  name: string;
  title: string;
  /** Anjo de mesmo número, que a tradição põe para governar e equilibrar esse daimon. */
  balancingAngel: Angel;
}

export function daimonByNumber(number: number): DaimonResult {
  const [name, title] = DAIMONS[number - 1];
  return { number, name, title, balancingAngel: angelByNumber(number) };
}

export const drawDaimon = (): DaimonResult => daimonByNumber(crypto.randomInt(1, 73));
