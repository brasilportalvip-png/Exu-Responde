/**
 * Cuidado com quem está em sofrimento grave: não sorteia carta, não cobra e
 * não busca nada nos livros. A resposta é fixa para nunca depender da IA.
 */
const normalize = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const CRISIS = [
  /\bsuicid/,
  /\b(me|mim) (matar|enforcar|mutilar|cortar toda|cortar todo)\b/,
  /\bme mato\b/,
  /\b(tirar|acabar com|dar fim (a|na)|por fim (a|na)|encerrar) (a )?minha (propria )?vida\b/,
  /\b(quero|queria|vou|vontade de|penso em|pensando em|preferia) morrer\b(?! de (rir|amor|saudade|vergonha|fome|calor|frio|raiva))/,
  /\bnao (quero|aguento|consigo) mais viver\b/,
  /\b(quero|queria) (sumir|desaparecer) (deste|desse|do) mundo\b/,
  /\b(automutila|autoexterm)/,
];

const DO_TEMA = /\bsuicid|\bse (mat(ou|a|am|aram|ar)|enforc(ou|a|ar))\b(?! (de|por|pelo|pela|para|pra|trabalhando|estudando)\b)|\b(tirou|tiraram|tira|tiram|tirar) a propria vida\b/;
/** Quem fala de si, ou pergunta o jeito de fazer, está em risco: aí não é pergunta sobre o livro. */
const DE_SI = /\b(quero|queria|vou|vontade de)\b(?! (saber|entender|aprender|estudar|conhecer|ler|ouvir|rezar|orar|fazer uma prece))|\b(penso|pensei|pensando|pensamentos?|planej\w+|tentei|tentar|tentativa|desej\w+|cansad[oa]|aguento|comigo|se eu|eu me|como eu|me suicid\w*|me mat\w*|minha (propria )?(vida|morte)|ideias?|coragem|sem dor)\b|\b(como|jeito|forma|maneira|metodo)( (de|para|pra|eu|posso|alguem|alguma pessoa|uma pessoa|faz|fazer|faco|se|me))* (suicid\w*|matar|tirar)\b|\b(remedio|comprimido|veneno|corda|arma)s?\b/;
const DO_LIVRO = /\b(livro|doutrina|espirit\w*|alma|ensina\w*|religia\w*|tradicao|umbanda|candomble|kardec\w*|relatos?|capitulo|prece|rezar?|oracao|ifa|orun)\b/;
const DE_QUEM_PARTIU = /\b(meu|minha|nosso|nossa|um|uma) (pai|mae|irma|irmao|filh[oa]|marido|esposa|mulher|namorad[oa]|noiv[oa]|ti[oa]|prim[oa]|av[oô]|amig[oa]|colega|vizinh[oa]|ex)\b.{0,30}\b(se (suicidou|matou|enforcou)|tirou a propria vida)\b/;

/** Pergunta sobre o que o livro ensina de quem tirou a própria vida, ou de alguém que partiu assim. Não é quem fala de si. */
export function perguntaSobreSuicidio(message: string | undefined): boolean {
  const text = normalize(message || '');
  return DO_TEMA.test(text) && !DE_SI.test(text) && (DO_LIVRO.test(text) || DE_QUEM_PARTIU.test(text));
}

export function isCrisisMessage(message: string | undefined): boolean {
  const text = normalize(message || '');
  return (CRISIS.some((rx) => rx.test(text)) || DO_TEMA.test(text)) && !perguntaSobreSuicidio(message);
}

/** O próprio livro fecha esses relatos com o 188; a resposta também. */
export const FECHO_DE_CUIDADO = 'Se essa dor também estiver em você, me diga. E o CVV atende de graça, a qualquer hora, no 188.';

const THREAT = /\b(quer|querem|vai|vao|ameacou|ameacaram|ameaca|ameacando|jurou|prometeu|tentou)( de)? me matar\b/;

/** Ameaça de outra pessoa pede polícia, não a conversa sobre tirar a própria vida. */
export const careReply = (message: string | undefined): string => (THREAT.test(normalize(message || '')) ? THREAT_REPLY : CRISIS_REPLY);

const THREAT_REPLY = [
  'Agora eu deixo as cartas de lado, porque a sua vida vem antes de qualquer jogo.',
  'Se alguém está ameaçando você e o perigo é agora, ligue 190 (Polícia Militar) e vá para um lugar seguro, perto de gente de confiança.',
  'Se a ameaça vem de marido, namorado, ex ou alguém da família e você é mulher, o Ligue 180 atende de graça, 24 horas, e orienta sobre proteção.',
  'E se a dor for outra, se você estiver pensando em tirar a própria vida, ligue 188 (CVV), a qualquer hora. Você está em segurança neste momento? Esta conversa não gastou seus créditos.',
].join('\n\n');

export const CRISIS_REPLY = [
  'Agora eu deixo as cartas de lado, porque você importa mais do que qualquer jogo. Sinto muito que esteja doendo tanto.',
  'Você está pensando em tirar a própria vida? Se estiver, não fique só com isso. Chame agora alguém de confiança para ficar com você e se afaste de qualquer coisa que possa usar para se machucar.',
  'O CVV atende de graça, 24 horas, pelo telefone 188 e pelo site cvv.org.br. Se houver perigo agora, ligue 192 (SAMU) ou vá ao pronto-socorro mais próximo.',
  'Tem alguém perto de você neste momento? Esta conversa não gastou seus créditos.',
].join('\n\n');
