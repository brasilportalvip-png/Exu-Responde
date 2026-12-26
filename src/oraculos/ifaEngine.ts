import crypto from 'crypto';

/** Os 16 odùs na ordem de Ifá e o sinal de cada um, de cima para baixo (1 = traço simples, 2 = duplo). */
export const IFA_ODUS: ReadonlyArray<{ name: string; marks: readonly [number, number, number, number] }> = [
  { name: 'Ogbè', marks: [1, 1, 1, 1] },
  { name: 'Ọ̀yẹ̀kú', marks: [2, 2, 2, 2] },
  { name: 'Ìwòrì', marks: [2, 1, 1, 2] },
  { name: 'Òdí', marks: [1, 2, 2, 1] },
  { name: 'Ìrosùn', marks: [1, 1, 2, 2] },
  { name: 'Ọ̀wọ́nrín', marks: [2, 2, 1, 1] },
  { name: 'Ọ̀bàrà', marks: [1, 2, 2, 2] },
  { name: 'Ọ̀kànràn', marks: [2, 2, 2, 1] },
  { name: 'Ògúndá', marks: [1, 1, 1, 2] },
  { name: 'Ọ̀sá', marks: [2, 1, 1, 1] },
  { name: 'Ìká', marks: [2, 1, 2, 2] },
  { name: 'Òtúrúpọ̀n', marks: [2, 2, 1, 2] },
  { name: 'Òtúrá', marks: [1, 2, 1, 1] },
  { name: 'Ìrẹtẹ̀', marks: [1, 1, 2, 1] },
  { name: 'Ọ̀ṣẹ́', marks: [1, 2, 1, 2] },
  { name: 'Òfún', marks: [2, 1, 2, 1] },
];

export interface IfaResult {
  /** Nome completo entre os 256, como nos livros: "Ọ̀yẹ̀kú Ìrosùn", "Òdí Méjì". */
  name: string;
  right: string;
  left: string;
  isMeji: boolean;
  /** Quatro linhas do opelê: [perna esquerda, perna direita]. */
  signal: Array<[string, string]>;
}

const mark = (n: number) => (n === 1 ? 'I' : 'II');

export function ifaOdu(rightIndex: number, leftIndex: number): IfaResult {
  const right = IFA_ODUS[rightIndex];
  const left = IFA_ODUS[leftIndex];
  const isMeji = rightIndex === leftIndex;
  return {
    name: isMeji ? (rightIndex === 0 ? 'Èjì Ogbè' : `${right.name} Méjì`) : `${right.name} ${left.name}`,
    right: right.name,
    left: left.name,
    isMeji,
    signal: right.marks.map((m, i) => [mark(left.marks[i]), mark(m)]),
  };
}

/** Lança o opelê: 8 metades, cada uma aberta ou fechada. Os 256 odùs têm a mesma chance. */
export function throwOpele(): IfaResult {
  const leg = () => {
    const marks = Array.from({ length: 4 }, () => crypto.randomInt(1, 3));
    return IFA_ODUS.findIndex((o) => o.marks.every((m, i) => m === marks[i]));
  };
  return ifaOdu(leg(), leg());
}
