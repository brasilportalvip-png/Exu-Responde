import crypto from 'crypto';

export type PlayingSuit = 'Copas' | 'Ouros' | 'Espadas' | 'Paus';

export interface PlayingCard {
  rank: string;
  suit: PlayingSuit;
  name: string;
  domain: string;
  meaning: string;
  advice: string;
}

export interface TraditionalDrawPosition {
  position: number;
  label: string;
  card: PlayingCard;
}

export interface BaralhoTradicionalResult {
  cards: TraditionalDrawPosition[];
  dominantSuit: PlayingSuit;
  summary: string;
  method: 'baralho_tradicional_3_cartas';
}

const SUIT_INFO: Record<PlayingSuit, { domain: string; theme: string }> = {
  Copas: { domain: 'Emoções e afetos', theme: 'sentimentos, vínculos e verdade emocional' },
  Ouros: { domain: 'Recursos e estabilidade', theme: 'dinheiro, trabalho, acordos e resultados concretos' },
  Espadas: { domain: 'Mente e verdade', theme: 'cortes necessários, conflitos, lucidez e limites' },
  Paus: { domain: 'Ação e iniciativa', theme: 'coragem, movimento, projetos e esforço prático' },
};

const RANK_MEANINGS: Record<string, { label: string; hint: string; advice: string }> = {
  'Ás': { label: 'Ás', hint: 'Novo começo e potencial forte', advice: 'Aproveite a abertura inicial com foco.' },
  '2': { label: '2', hint: 'Parceria, troca ou decisão a dois', advice: 'Busque equilíbrio e diálogo franco.' },
  '3': { label: '3', hint: 'Crescimento e movimentação', advice: 'Compartilhe ideias, mas mantenha metas claras.' },
  '4': { label: '4', hint: 'Base, pausa ou acomodação', advice: 'Consolide o que já construiu antes de arriscar mais.' },
  '5': { label: '5', hint: 'Ajuste, instabilidade ou desafio', advice: 'Não confunda desconforto momentâneo com derrota.' },
  '6': { label: '6', hint: 'Harmonia, transição ou conciliação', advice: 'Use a diplomacia sem abrir mão do seu valor.' },
  '7': { label: '7', hint: 'Reflexão, teste ou estratégia', advice: 'Pense duas vezes e cheque os detalhes.' },
  '8': { label: '8', hint: 'Ritmo acelerado e dedicação', advice: 'Mantenha consistência no que importa.' },
  '9': { label: '9', hint: 'Aproximação de resultado ou alerta de excesso', advice: 'Feche pendências antes de abrir outra frente.' },
  '10': { label: '10', hint: 'Ciclo cheio e conclusão próxima', advice: 'Reconheça o peso carregado e organize prioridades.' },
  Valete: { label: 'Valete', hint: 'Mensagem, aprendizado ou atitude jovem', advice: 'Ouça com atenção, mas avalie a maturidade de quem promete.' },
  Dama: { label: 'Dama', hint: 'Sensibilidade firme e percepção apurada', advice: 'Combine acolhimento com limites bem definidos.' },
  Rei: { label: 'Rei', hint: 'Autoridade, responsabilidade e liderança', advice: 'Aja com palavra firme e visão de longo prazo.' },
};

function buildDeck(): PlayingCard[] {
  const suits: PlayingSuit[] = ['Copas', 'Ouros', 'Espadas', 'Paus'];
  const ranks = Object.keys(RANK_MEANINGS);
  const deck: PlayingCard[] = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      const rm = RANK_MEANINGS[rank];
      const si = SUIT_INFO[suit];
      deck.push({
        rank,
        suit,
        name: `${rm.label} de ${suit}`,
        domain: si.domain,
        meaning: `${rm.hint} no campo de ${si.theme}.`,
        advice: rm.advice,
      });
    }
  }
  return deck;
}

const FULL_DECK = buildDeck();

export function drawBaralhoTradicional(count: number = 3): BaralhoTradicionalResult {
  const pool = [...FULL_DECK];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const labels = ['Mesa Atual', 'O Que Está em Jogo', 'Saída Recomendada'];
  const picked = pool.slice(0, Math.max(1, Math.min(3, count)));
  const cards: TraditionalDrawPosition[] = picked.map((card, idx) => ({
    position: idx + 1,
    label: labels[idx] || `Carta ${idx + 1}`,
    card,
  }));

  const suitCounts: Record<PlayingSuit, number> = { Copas: 0, Ouros: 0, Espadas: 0, Paus: 0 };
  for (const c of cards) suitCounts[c.card.suit] += 1;
  const dominantSuit = (Object.entries(suitCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Paus') as PlayingSuit;

  return {
    cards,
    dominantSuit,
    summary: `Mesa de 52 cartas com predominância de ${dominantSuit} (${SUIT_INFO[dominantSuit].domain.toLowerCase()}).`,
    method: 'baralho_tradicional_3_cartas',
  };
}
