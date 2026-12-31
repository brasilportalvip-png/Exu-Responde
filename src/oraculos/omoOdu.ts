import { throwBuzios } from './buziosEngine.js';
import { ifaOdu, IFA_ODUS, type IfaResult } from './ifaEngine.js';

/** O ọmọ odù, "o odù de uma vida": o livro acha com oito mãos de búzios (Parte V, O jogo de búzios I). */
export interface OmoOdu {
  /** Búzios abertos em cada uma das oito mãos, na ordem em que foram jogadas. */
  maos: number[];
  /** Antes, os quatro pontos: Norte, Sul, Leste e Oeste. */
  pontos: number[];
  /** Quando foi jogado. Joga-se uma vez só: ele rege a vida inteira. */
  em: string;
}

/** Par é traço simples (1); ímpar, duplo (2). */
const traco = (abertos: number) => (abertos % 2 === 0 ? 1 : 2);
const perna = (maos: number[]) => IFA_ODUS.findIndex((o) => o.marks.every((m, i) => m === traco(maos[i])));

/** 1ª, 3ª, 5ª e 7ª mãos fazem a coluna da direita, que se diz primeiro; 2ª, 4ª, 6ª e 8ª, a da esquerda. */
export const oduDasMaos = (maos: number[]): IfaResult => ifaOdu(perna([maos[0], maos[2], maos[4], maos[6]]), perna([maos[1], maos[3], maos[5], maos[7]]));

/** Os dezesseis fechados não são par nem ímpar na conta do livro, que vai de 1 a 16: joga-se a mão de novo. */
function mao(): number {
  for (;;) {
    const { openCount } = throwBuzios();
    if (openCount > 0) return openCount;
  }
}

export const jogarOmoOdu = (agora = new Date()): OmoOdu => ({
  pontos: Array.from({ length: 4 }, mao),
  maos: Array.from({ length: 8 }, mao),
  em: agora.toISOString(),
});

const deUmADezesseis = (l: unknown, quantos: number) => Array.isArray(l) && l.length === quantos && l.every((n) => Number.isInteger(n) && n >= 1 && n <= 16);
/** O que veio do banco está inteiro? */
export const omoOduValido = (o: any): o is OmoOdu => Boolean(o) && deUmADezesseis(o.maos, 8) && deUmADezesseis(o.pontos, 4) && !Number.isNaN(Date.parse(o.em));
