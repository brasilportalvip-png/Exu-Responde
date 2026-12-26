import crypto from 'crypto';

export interface CiganoCard {
  number: number;
  name: string;
  polarity: 'positiva' | 'neutra' | 'atencao';
  keyword: string;
  meaning: string;
  advice: string;
}

export interface CiganoDrawPosition {
  position: number;
  label: string;
  card: CiganoCard;
}

export interface BaralhoCiganoResult {
  cards: CiganoDrawPosition[];
  summary: string;
  method: 'baralho_cigano_3_cartas';
}

export const LENORMAND_DECK: CiganoCard[] = [
  { number: 1, name: 'O Cavaleiro', polarity: 'positiva', keyword: 'Movimento e notícias', meaning: 'Chegada de novidades, recado rápido ou decisão que coloca as coisas em marcha.', advice: 'Esteja pronto para responder sem precipitação.' },
  { number: 2, name: 'O Trevo', polarity: 'positiva', keyword: 'Pequena sorte', meaning: 'Oportunidade pontual e alívio passageiro no meio da rotina.', advice: 'Aproveite a brecha aberta com atenção aos detalhes.' },
  { number: 3, name: 'O Navio', polarity: 'positiva', keyword: 'Travessia e mudança', meaning: 'Deslocamento, viagem, transição de fase ou projeto que exige tempo.', advice: 'Respeite o ritmo da travessia e revise o rumo.' },
  { number: 4, name: 'A Casa', polarity: 'positiva', keyword: 'Base e estabilidade', meaning: 'Segurança, família, estrutura emocional ou questões ligadas ao lar.', advice: 'Cuide primeiro daquilo que sustenta os seus passos.' },
  { number: 5, name: 'A Árvore', polarity: 'positiva', keyword: 'Raízes e constância', meaning: 'Crescimento gradual, bem-estar, paciência e amadurecimento.', advice: 'Não cobre fruto no mesmo dia em que plantou.' },
  { number: 6, name: 'As Nuvens', polarity: 'atencao', keyword: 'Confusão temporária', meaning: 'Dúvidas, ruído na comunicação ou falta de clareza passageira.', advice: 'Evite decisões definitivas até a neblina baixar.' },
  { number: 7, name: 'A Serpente', polarity: 'atencao', keyword: 'Cautela e estratégia', meaning: 'Situação que pede jogo de cintura, olho aberto e discrição.', advice: 'Observe atitudes antes de confiar em promessas.' },
  { number: 8, name: 'O Caixão', polarity: 'atencao', keyword: 'Encerramento de ciclo', meaning: 'Algo chegou ao limite e precisa ser finalizado para dar espaço ao novo.', advice: 'Aceitar um fim evita prolongar desgaste.' },
  { number: 9, name: 'O Buquê', polarity: 'positiva', keyword: 'Gratidão e leveza', meaning: 'Reconhecimento, gesto gentil, harmonia e boa receptividade.', advice: 'Valorize quem soma sinceramente ao seu redor.' },
  { number: 10, name: 'A Foice', polarity: 'atencao', keyword: 'Corte rápido', meaning: 'Decisão súbita, ruptura necessária ou ajuste firme de rumo.', advice: 'Corte o excesso com lucidez, sem agir na raiva.' },
  { number: 11, name: 'O Chicote', polarity: 'atencao', keyword: 'Conflito e repetição', meaning: 'Discussões, cobrança interna ou padrão insistente que cansa.', advice: 'Escolha quais batalhas realmente merecem sua energia.' },
  { number: 12, name: 'Os Pássaros', polarity: 'neutra', keyword: 'Conversa e agitação', meaning: 'Diálogo intenso, troca de ideias, telefonema ou pequena ansiedade.', advice: 'Fale com clareza e evite alimentar boatos.' },
  { number: 13, name: 'A Criança', polarity: 'positiva', keyword: 'Início e simplicidade', meaning: 'Começo novo, curiosidade ou fase que ainda pede maturidade.', advice: 'Dê o primeiro passo sem carregar orgulho desnecessário.' },
  { number: 14, name: 'A Raposa', polarity: 'atencao', keyword: 'Esperteza e prudência', meaning: 'Ambiente que exige leitura fina, cuidado com acordos e atenção ao trabalho.', advice: 'Verifique fatos e leia as entrelinhas.' },
  { number: 15, name: 'O Urso', polarity: 'neutra', keyword: 'Força e proteção', meaning: 'Autoridade, firmeza, finanças sob controle ou excesso de ciúme/apego.', advice: 'Use sua firmeza para proteger, não para sufocar.' },
  { number: 16, name: 'A Estrela', polarity: 'positiva', keyword: 'Clareza e propósito', meaning: 'Esperança realista, boa orientação, inspiração e direção nítida.', advice: 'Organize o plano e siga um passo de cada vez.' },
  { number: 17, name: 'A Cegonha', polarity: 'positiva', keyword: 'Renovação', meaning: 'Mudança benéfica, melhoria de rotina ou nova etapa em andamento.', advice: 'Abra espaço para o diferente em vez de travar no hábito.' },
  { number: 18, name: 'O Cão', polarity: 'positiva', keyword: 'Lealdade e apoio', meaning: 'Amizade verdadeira, parceria confiável e presença constante.', advice: 'Invista nas relações onde o respeito é mútuo.' },
  { number: 19, name: 'A Torre', polarity: 'neutra', keyword: 'Distância e visão ampla', meaning: 'Isolamento, reflexão solitária, instituições ou necessidade de limites.', advice: 'Recuar um pouco pode ajudar a enxergar melhor.' },
  { number: 20, name: 'O Jardim', polarity: 'positiva', keyword: 'Convívio social', meaning: 'Encontros, exposição pública, networking e vida em grupo.', advice: 'Cuide da imagem que projeta e ouça diferentes pontos de vista.' },
  { number: 21, name: 'A Montanha', polarity: 'atencao', keyword: 'Obstáculo e atraso', meaning: 'Resistência, bloqueio prático ou demora que testa paciência.', advice: 'Contorne com estratégia em vez de forçar a parede.' },
  { number: 22, name: 'Os Caminhos', polarity: 'neutra', keyword: 'Escolha e bifurcação', meaning: 'Duas ou mais alternativas reais abertas à sua frente.', advice: 'Decida assumindo as consequências de cada opção.' },
  { number: 23, name: 'Os Ratos', polarity: 'atencao', keyword: 'Desgaste e perda pequena', meaning: 'Cansaço mental, gasto invisível ou preocupação que corrói energia.', advice: 'Estanque vazamentos de tempo, atenção e dinheiro.' },
  { number: 24, name: 'O Coração', polarity: 'positiva', keyword: 'Afeto e sinceridade', meaning: 'Sentimento genuíno, carinho, desejo de paz emocional.', advice: 'Equilibre o que sente com o que observa na prática.' },
  { number: 25, name: 'O Anel', polarity: 'positiva', keyword: 'Acordo e compromisso', meaning: 'Parceria, contrato, pacto sério ou ciclo que se firma.', advice: 'Deixe combinados claros para evitar frustrações.' },
  { number: 26, name: 'O Livro', polarity: 'neutra', keyword: 'Segredo e estudo', meaning: 'Informação ainda não revelada, pesquisa ou conhecimento necessário.', advice: 'Aprenda mais antes de fechar sua opinião.' },
  { number: 27, name: 'A Carta', polarity: 'neutra', keyword: 'Mensagem e documento', meaning: 'Aviso formal, conversa escrita, resposta oficial ou convite.', advice: 'Comunique-se de forma objetiva e guarde registros.' },
  { number: 28, name: 'O Cigano', polarity: 'neutra', keyword: 'Ação e presença masculina', meaning: 'Energia ativa, iniciativa racional ou pessoa de papel central na situação.', advice: 'Combine firmeza com escuta atenta.' },
  { number: 29, name: 'A Cigana', polarity: 'neutra', keyword: 'Intuição e presença feminina', meaning: 'Sensibilidade, percepção fina ou pessoa relevante no contexto.', advice: 'Observe o que se diz e o que se cala.' },
  { number: 30, name: 'Os Lírios', polarity: 'positiva', keyword: 'Paz e maturidade', meaning: 'Serenidade, sabedoria de vida, harmonia e ética.', advice: 'Aja com elegância e evite atalhos que tiram sua paz.' },
  { number: 31, name: 'O Sol', polarity: 'positiva', keyword: 'Sucesso e visibilidade', meaning: 'Vitalidade, lucidez, energia favorável e conquista merecida.', advice: 'Mantenha a humildade enquanto aproveita o bom momento.' },
  { number: 32, name: 'A Lua', polarity: 'neutra', keyword: 'Emoção e reconhecimento', meaning: 'Sensibilidade à flor da pele, sonhos, reputação e intuição.', advice: 'Separe sentimento genuíno de fantasia.' },
  { number: 33, name: 'A Chave', polarity: 'positiva', keyword: 'Solução e abertura', meaning: 'Resposta prática, acesso a uma saída ou chance real de resolver o impasse.', advice: 'Use a chave que está nas suas mãos: agir.' },
  { number: 34, name: 'Os Peixes', polarity: 'positiva', keyword: 'Fluxo e recursos', meaning: 'Movimento financeiro, negócios, trocas materiais e abundância possível.', advice: 'Administre com disciplina para o ganho durar.' },
  { number: 35, name: 'A Âncora', polarity: 'positiva', keyword: 'Firmeza e foco', meaning: 'Estabilidade no trabalho, constância e comprometimento sério.', advice: 'Segure firme no essencial, mas não se prenda ao que pesa.' },
  { number: 36, name: 'A Cruz', polarity: 'atencao', keyword: 'Prova e responsabilidade', meaning: 'Aprendizado exigente, peso emocional ou compromisso de peso.', advice: 'Encare o desafio com coragem e peça apoio se precisar.' },
];

function secureShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function drawBaralhoCigano(count: number = 3): BaralhoCiganoResult {
  const labels = ['Cenário Atual', 'Ponto de Atenção / Movimento', 'Tendência e Direção'];
  const picked = secureShuffle(LENORMAND_DECK).slice(0, Math.max(1, Math.min(3, count)));
  const cards: CiganoDrawPosition[] = picked.map((card, idx) => ({
    position: idx + 1,
    label: labels[idx] || `Carta ${idx + 1}`,
    card,
  }));

  const positive = cards.filter((c) => c.card.polarity === 'positiva').length;
  const caution = cards.filter((c) => c.card.polarity === 'atencao').length;

  let tone = 'equilíbrio entre ação e cautela';
  if (positive >= 2) tone = 'boas aberturas, desde que você faça sua parte';
  else if (caution >= 2) tone = 'alerta para revisar passos e evitar decisões no impulso';

  return {
    cards,
    summary: `Tiragem de ${cards.length} cartas do Baralho Cigano indicando ${tone}.`,
    method: 'baralho_cigano_3_cartas',
  };
}
