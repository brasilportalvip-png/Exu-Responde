import crypto from 'crypto';

/** Os três dados: a soma, pela tabela dos antigos livros de sorte de que o livro fala. */
export interface DadosResult {
  dice: [number, number, number];
  total: number;
  meaning: string;
  /** O mesmo número em mais de um dado: notícia de longe. */
  repeated: number | null;
  method: 'oraculo_3_dados';
}

/** Tabela tradicional do século XIX (Fontaine, The Golden Wheel, 1862; Steinmetz, The Gaming Table, 1870), traduzida. */
export const DICE_TABLE: Record<number, string> = {
  3: 'uma surpresa boa',
  4: 'uma surpresa desagradável',
  5: 'um estranho que vai se mostrar amigo',
  6: 'perda de bens',
  7: 'falatório injusto',
  8: 'uma crítica merecida',
  9: 'casamento',
  10: 'batizado, onde acontece algo importante',
  11: 'aviso de morte que toca a pessoa',
  12: 'carta ou notícia que chega logo',
  13: 'lágrimas e suspiros',
  14: 'cuidado para não ser puxado para encrenca ou trama de inimigo secreto',
  15: 'prosperidade e felicidade imediatas',
  16: 'uma viagem agradável',
  17: 'viagem pela água, ou negócio com gente ligada à água, a favor da pessoa',
  18: 'grande lucro, subida na vida ou outro bem muito desejado, em até nove dias',
};

export function readDice(dice: [number, number, number]): DadosResult {
  const total = dice[0] + dice[1] + dice[2];
  return { dice, total, meaning: DICE_TABLE[total], repeated: dice.find((d, i) => dice.indexOf(d) !== i) ?? null, method: 'oraculo_3_dados' };
}

export function rollThreeDice(): DadosResult {
  const roll = () => crypto.randomInt(1, 7);
  return readDice([roll(), roll(), roll()]);
}

/** O jogo escrito para a leitura (refaz a conta pelos dados: serve também para o histórico antigo). */
export function diceText(saved: { dice?: number[] }): string {
  if (saved?.dice?.length !== 3) return '';
  const j = readDice(saved.dice as [number, number, number]);
  return [
    `Dados: ${j.dice.join(', ')} (soma ${j.total})`,
    `Sentido da soma ${j.total} na tabela dos antigos livros de sorte: ${j.meaning}.`,
    j.repeated ? `O número ${j.repeated} se repetiu: notícia de longe.` : '',
    j.total === 11 ? 'A soma 11 é aviso, não sentença: diga o aviso e não afirme como certo que alguém vai morrer.' : '',
    'Leia só pela soma e pela repetição; não dê sentido separado a cada dado.',
  ].filter(Boolean).join('\n');
}
