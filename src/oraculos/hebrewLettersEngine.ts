import crypto from 'crypto';

export interface HebrewLetter {
  letter: string;
  name: string;
  value: number;
  meaning: string;
  /** Caminho entre as sefirot (11 a 32) e arcano, na tradição da Golden Dawn. */
  path: number;
  between: string;
  arcanum: string;
}

const row = (letter: string, name: string, value: number, meaning: string, path: number, between: string, arcanum: string): HebrewLetter => ({
  letter, name, value, meaning, path, between, arcanum,
});

export const HEBREW_LETTERS: readonly HebrewLetter[] = [
  row('א', 'Aleph', 1, 'boi', 11, 'Keter e Chokhmah', 'O Louco'),
  row('ב', 'Beth', 2, 'casa', 12, 'Keter e Binah', 'O Mago'),
  row('ג', 'Gimel', 3, 'camelo', 13, 'Keter e Tiferet', 'A Sacerdotisa'),
  row('ד', 'Daleth', 4, 'porta', 14, 'Chokhmah e Binah', 'A Imperatriz'),
  row('ה', 'Heh', 5, 'janela', 15, 'Chokhmah e Tiferet', 'O Imperador'),
  row('ו', 'Vav', 6, 'prego, gancho', 16, 'Chokhmah e Chesed', 'O Hierofante'),
  row('ז', 'Zayin', 7, 'espada', 17, 'Binah e Tiferet', 'Os Enamorados'),
  row('ח', 'Cheth', 8, 'cerca', 18, 'Binah e Geburah', 'O Carro'),
  row('ט', 'Teth', 9, 'serpente', 19, 'Chesed e Geburah', 'A Força'),
  row('י', 'Yod', 10, 'mão', 20, 'Chesed e Tiferet', 'O Eremita'),
  row('כ', 'Kaph', 20, 'palma da mão', 21, 'Chesed e Netzach', 'A Roda da Fortuna'),
  row('ל', 'Lamed', 30, 'aguilhão', 22, 'Geburah e Tiferet', 'A Justiça'),
  row('מ', 'Mem', 40, 'água', 23, 'Geburah e Hod', 'O Enforcado'),
  row('נ', 'Nun', 50, 'peixe', 24, 'Tiferet e Netzach', 'A Morte'),
  row('ס', 'Samekh', 60, 'suporte', 25, 'Tiferet e Yesod', 'A Temperança'),
  row('ע', 'Ayin', 70, 'olho', 26, 'Tiferet e Hod', 'O Diabo'),
  row('פ', 'Peh', 80, 'boca', 27, 'Netzach e Hod', 'A Torre'),
  row('צ', 'Tzaddi', 90, 'anzol', 28, 'Netzach e Yesod', 'A Estrela'),
  row('ק', 'Qoph', 100, 'nuca', 29, 'Netzach e Malkhut', 'A Lua'),
  row('ר', 'Resh', 200, 'cabeça', 30, 'Hod e Yesod', 'O Sol'),
  row('ש', 'Shin', 300, 'dente', 31, 'Hod e Malkhut', 'O Julgamento'),
  row('ת', 'Tav', 400, 'sinal, marca', 32, 'Yesod e Malkhut', 'O Mundo'),
];

export interface LetterDraw { label: string; letter: HebrewLetter }

/** Sorteia três letras diferentes: situação, desafio e direção. */
export function drawHebrewLetters(): LetterDraw[] {
  const deck = [...HEBREW_LETTERS];
  return ['Situação', 'Desafio', 'Direção'].map((label) => ({ label, letter: deck.splice(crypto.randomInt(0, deck.length), 1)[0] }));
}
