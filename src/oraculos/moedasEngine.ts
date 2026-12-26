import crypto from 'crypto';

/** As três moedas do I Ching, como o livro ensina: seis lançamentos, de baixo para cima. */
export type CoinFace = 'Cara' | 'Coroa';
export interface CoinThrow { coins: CoinFace[]; value: number }
export interface Hexagram { number: number; name: string; above: string; below: string }
export interface MoedasResult {
  throws: CoinThrow[];
  hexagram: Hexagram;
  /** Linhas em mutação (6 ou 9), de 1 (a de baixo) a 6. */
  changing: number[];
  second: Hexagram | null;
  method: 'i_ching_3_moedas';
}

/** Linhas de baixo para cima (1 = inteira) → trigrama. */
const TRIGRAMS: Record<string, string> = { '111': 'Céu', '100': 'Trovão', '010': 'Água', '001': 'Montanha', '000': 'Terra', '011': 'Vento', '101': 'Fogo', '110': 'Lago' };
const ORDER = ['Céu', 'Trovão', 'Água', 'Montanha', 'Terra', 'Vento', 'Fogo', 'Lago'];
/** Trigrama de baixo → número do hexagrama, na ordem de ORDER para o de cima. */
const TABLE: Record<string, number[]> = {
  'Céu': [1, 34, 5, 26, 11, 9, 14, 43],
  'Trovão': [25, 51, 3, 27, 24, 42, 21, 17],
  'Água': [6, 40, 29, 4, 7, 59, 64, 47],
  'Montanha': [33, 62, 39, 52, 15, 53, 56, 31],
  'Terra': [12, 16, 8, 23, 2, 20, 35, 45],
  'Vento': [44, 32, 48, 18, 46, 57, 50, 28],
  'Fogo': [13, 55, 63, 22, 36, 37, 30, 49],
  'Lago': [10, 54, 60, 41, 19, 61, 38, 58],
};
export const HEXAGRAM_NAMES = [
  '',
  'O Criativo', 'O Receptivo', 'A Dificuldade Inicial', 'A Insensatez Juvenil',
  'A Espera', 'O Conflito', 'O Exército', 'A Solidariedade',
  'O Pequeno Poder de Domar', 'A Conduta (Pisar)', 'A Paz', 'A Estagnação',
  'A Comunidade com os Homens', 'A Grande Posse', 'A Modéstia', 'O Entusiasmo',
  'O Seguir', 'O Trabalho sobre o que se Deteriorou', 'A Aproximação', 'A Contemplação',
  'O Morder', 'A Graciosidade', 'A Desintegração', 'O Retorno',
  'A Inocência', 'O Grande Poder de Domar', 'A Nutrição (Os Cantos da Boca)', 'A Preponderância do Grande',
  'O Abismal (Água)', 'O Aderir (Fogo)', 'A Influência (Atração)', 'A Duração',
  'A Retirada', 'O Grande Poder', 'O Progresso', 'O Obscurecimento da Luz',
  'A Família', 'A Oposição', 'A Obstrução', 'A Libertação',
  'A Diminuição', 'O Aumento', 'O Avanço (A Determinação)', 'O Vir ao Encontro',
  'A Reunião', 'A Ascensão', 'A Opressão (A Exaustão)', 'O Poço',
  'A Revolução (A Muda de Pele)', 'O Caldeirão', 'O Incitar (Trovão)', 'A Quietude (Montanha)',
  'O Desenvolvimento Gradual', 'A Jovem que se Casa', 'A Abundância', 'O Viajante',
  'A Suavidade (Vento)', 'A Alegria (Lago)', 'A Dispersão', 'A Limitação',
  'A Verdade Interior', 'A Preponderância do Pequeno', 'Depois da Conclusão', 'Antes da Conclusão',
];

/** As seis linhas (true = inteira), de baixo para cima, viram um hexagrama. */
export function hexagramOf(lines: boolean[]): Hexagram {
  const key = lines.map((l) => (l ? '1' : '0')).join('');
  const [below, above] = [TRIGRAMS[key.slice(0, 3)], TRIGRAMS[key.slice(3)]];
  const number = TABLE[below][ORDER.indexOf(above)];
  return { number, name: HEXAGRAM_NAMES[number], above, below };
}

/** Cara vale 3 e coroa vale 2. 6 e 9 mudam; 7 e 9 são linhas inteiras. */
export function castThreeCoins(coin: () => CoinFace = () => (crypto.randomInt(0, 2) === 1 ? 'Cara' : 'Coroa')): MoedasResult {
  const throws = Array.from({ length: 6 }, () => {
    const coins = [coin(), coin(), coin()];
    return { coins, value: coins.reduce((s, c) => s + (c === 'Cara' ? 3 : 2), 0) };
  });
  const whole = throws.map((t) => t.value % 2 === 1);
  const changing = throws.flatMap((t, i) => (t.value === 6 || t.value === 9 ? [i + 1] : []));
  return {
    throws,
    hexagram: hexagramOf(whole),
    changing,
    second: changing.length ? hexagramOf(whole.map((l, i) => (changing.includes(i + 1) ? !l : l))) : null,
    method: 'i_ching_3_moedas',
  };
}

export const hexagramTitle = (h: Hexagram) => `${h.number}. ${h.name} (${h.above} sobre ${h.below})`;

/** O que ler, pela regra do livro para o número de linhas que mudaram. */
export function coinsRule({ hexagram, changing, second }: MoedasResult): string {
  if (!second) return 'Nenhuma linha mudou: lê-se só o hexagrama.';
  const toSecond = `O caminho vai para o ${hexagramTitle(second)}.`;
  if (changing.length === 1) return `Só a linha ${changing[0]} mudou: a frase dela é o conselho mais específico. ${toSecond}`;
  if (changing.length === 2) return `Mudaram as linhas ${changing.join(' e ')}: leem-se as duas frases, com peso maior na de cima (${changing[1]}). ${toSecond}`;
  if (changing.length === 6) return `As seis linhas mudaram: lê-se o segundo hexagrama${hexagram.number <= 2 ? ' e a frase especial de "todas as linhas mudando"' : ''}. ${toSecond}`;
  return `Mudaram as linhas ${changing.join(', ')}: leem-se só as frases delas. ${toSecond}`;
}

/** O jogo escrito para a leitura. Aceita também o formato antigo, de um lançamento só, que já está no histórico. */
export function coinsText(j: any): string {
  if (!j?.hexagram) return j?.coins ? `Lançamento antigo, de uma jogada só: ${j.coins.join(', ')}.` : '';
  return [
    'As três moedas foram jogadas seis vezes (I Ching), de baixo para cima:',
    ...(j as MoedasResult).throws.map((t, i) => `Linha ${i + 1}: ${t.coins.join(', ')} = ${t.value}, linha ${t.value % 2 ? 'inteira' : 'partida'}${t.value === 6 || t.value === 9 ? ', em mutação' : ''}`),
    `Hexagrama: ${hexagramTitle(j.hexagram)}`,
    coinsRule(j),
    'Diga à pessoa qual hexagrama saiu. O sentido dele e as frases das linhas são os dos trechos do livro; não leia frase de linha que não mudou.',
  ].join('\n');
}
