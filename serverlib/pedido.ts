/** Banho é banho, reza é reza: o tipo de coisa que a pessoa pediu, e onde o livro guarda essa coisa para cada assunto. */
import type { BookQuestion } from './services/bookContextService.js';
import { comNomesDoLivro } from './services/bookSubjects.js';

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export type Tipo = 'banho' | 'defumação' | 'vela' | 'reza' | 'simpatia' | 'amarração' | 'padê' | 'oferenda' | 'pó' | 'patuá';
interface Regra {
  /** Como a pessoa fala, sem acento. */
  pede: string;
  /** O título do trecho é disto. */
  titulo: RegExp;
  /** O título não diz, mas o que se faz é isto. */
  texto: RegExp;
  um: string;
}
const REGRAS: Record<Tipo, Regra> = {
  banho: { pede: 'banhos?|amasi|abo', titulo: /\b(banhos?|amasi|abo)\b/, texto: /\b(tom\w*|d[aeo]\w*|faz\w*|prepar\w*|no|o|um) banhos?\b|\bbanhe\b/, um: 'um banho' },
  'defumação': { pede: 'defuma\\w*|incensos?', titulo: /\bdefuma\w*|\bincensos?\b/, texto: /\bdefum\w+/, um: 'uma defumação' },
  vela: { pede: 'velas?', titulo: /\bvelas?\b/, texto: /\bacend\w+[a-z0-9 ]{0,60}\bvelas?\b|\bvelas? [a-z0-9 ]{0,40}acend/, um: 'um trabalho de vela' },
  reza: { pede: 'rezas?|orac(?:ao|oes)|preces?|orikis?|adura|salmos?', titulo: /\b(rezas?|orac(ao|oes)|preces?|orikis?|adura|salmos?|cantigas?|louvor\w*|invocac\w+)\b/, texto: /\b(reza|oracao|prece|oriki|adura): /, um: 'uma reza' },
  simpatia: { pede: 'simpatias?', titulo: /\bsimpatias? (?:para|de|do|dos|contra|com|que)\b/, texto: /\bsimpatias? (?:para|de|contra)\b/, um: 'uma simpatia' },
  'amarração': { pede: 'amarrac(?:ao|oes)', titulo: /\bamarra(?:r|cao|coes)\b|\bunir um casal|\buniao (de|do) casal/, texto: /\bamarrac(ao|oes)\b/, um: 'uma amarração' },
  'padê': { pede: 'pades?', titulo: /\bpades?\b/, texto: /\bpades?\b/, um: 'um padê' },
  oferenda: { pede: 'oferendas?|agrados?|presentes?', titulo: /\b(oferendas?|agrados?|presentes?|obrigac\w+|cesta)\b/, texto: /\b(ofere[cç]\w*|oferendas?|arri\w+|entreg\w+)\b/, um: 'uma oferenda' },
  'pó': { pede: 'po(?= (?:de|do|da|para|pra|magico|encantado|com)\\b)|atins?', titulo: /\b(pos?|atins?)\b/, texto: /\bpo (de|magico|para)\b/, um: 'um pó' },
  'patuá': { pede: 'patuas?|amuletos?|talisma\\w*|figas?', titulo: /\b(patuas?|amuletos?|talisma\w*|figas?)\b/, texto: /\b(patuas?|amuletos?|talisma\w*)\b/, um: 'um patuá ou amuleto' },
};
/** "qual banho", "me ensina uma reza", "e um banho com", "quero vela": pedido. "Minha reza foi ouvida?" não é. */
const PEDIR = '(?:qual|quais|que|quero|queria|ensin\\w+|mand\\w+|precis\\w+|faco|faz|fazer|faca|da|de|passa|passe|indi\\w+|receit\\w+|recomend\\w+|um|uma|uns|umas|algum|alguma|algo|e|ou|com|tem|existe|como|tomar|tomo|acender|acendo|rezar|usar|uso|outro|outra)';
const pedidoDe = (r: Regra) => new RegExp(`(?:^|\\b${PEDIR} (?:(?!meu|minha|meus|minhas|sua|seu)\\w+ ){0,2})(?:${r.pede})(?![a-z0-9])`);
const PEDIDOS = (Object.keys(REGRAS) as Tipo[]).map((t) => [t, pedidoDe(REGRAS[t])] as const);

/** Os tipos de coisa que a pessoa pediu, na ordem em que ela falou. */
export function tiposPedidos(mensagem = ''): Tipo[] {
  const f = plano(mensagem);
  return PEDIDOS.map(([t, rx]) => ({ t, i: f.search(rx) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).map((x) => x.t).slice(0, 3);
}
export const nomeDoTipo = (t: Tipo) => REGRAS[t].um;
/** 2: o título é disto. 1: o que se faz é isto. 0: é outra coisa. */
export function serveAoTipo(t: Tipo, titulo: string, texto: string): 0 | 1 | 2 {
  return REGRAS[t].titulo.test(plano(titulo)) ? 2 : REGRAS[t].texto.test(t === 'reza' ? texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : plano(texto)) ? 1 : 0;
}

/** "Exu, qual banho…" chama quem responde; "banho de Exu" é pedido. */
const CHAMADO = /^(?:(?:oi|ola|opa|salve|laroye|bom dia|boa tarde|boa noite|meu|minha|seu|sua|senhor|senhora|rainha|pai) )*(?:cigano pablo|pablo|cigano|exu|maria padilha|padilha|ze pelintra(?: carioca)?|ze)(?= (?!das? |dos? |para |pra ))/;
/** Quem a pessoa citou, em português, e como o livro escreve. Palavra inteira: Ogum não é Ògúndá. */
const NOMES: Array<[RegExp, string]> = ([
  ['ogum|ogun', 'ogum ogun'], ['oxum|osun', 'oxum osun'], ['iemanja|yemanja|yemoja', 'iemanja yemoja'], ['xango|sango', 'xango sango'], ['iansa|oya', 'iansa oya'],
  ['oxossi|osoosi|ososi', 'oxossi osoosi'], ['oxala|obatala|osala', 'oxala obatala'], ['omulu|omolu|obaluaie|obaluae|obaluaye', 'omulu obaluaye'], ['nana', 'nana'], ['ossain|ossaim|osanyin', 'ossain osanyin'],
  ['oxumare|osumare', 'oxumare osumare'], ['oba', 'oba'], ['ewa|yewa', 'ewa'], ['logunede|logun ede', 'logunede'], ['ibejis?|eres?|cosme', 'ibeji'], ['iroko', 'iroko'], ['orunmila', 'orunmila'], ['oxaguia|oxaguian|osagiyan', 'oxaguia osagiyan'],
  ['(?:maria )?padilha', 'maria padilha'], ['(?:maria )?mulambo', 'maria mulambo'], ['tranca ruas?', 'tranca rua'], ['caveira', 'caveira'], ['tiriri', 'tiriri'], ['exu|esu', 'exu esu'], ['pombagiras?|pomba gira|pombo gira', 'pombagira'],
  ['cigan[oa]s?', 'cigano cigana'], ['pret[oa]s? velh[oa]s?', 'preto velho'], ['caboclos?', 'caboclo'], ['santo antonio', 'santo antonio'], ['sao jorge', 'sao jorge'], ['cipriano', 'sao cipriano'], ['sao bento', 'sao bento'], ['anjos? da guarda', 'anjo da guarda'],
] as const).map(([rx, livro]) => [new RegExp(`\\b(?:${rx})\\b`), livro]);
const citados = (mensagem: string) => { const f = plano(mensagem).replace(CHAMADO, ' '); return NOMES.filter(([rx]) => rx.test(f)); };

type Assunto = 'dinheiro' | 'protecao' | 'limpeza' | 'caminho' | 'saude' | 'paz' | 'esquecer' | 'amor' | 'brilho' | 'geral';
const ASSUNTOS: Array<[Assunto, RegExp]> = [
  ['dinheiro', /\b(dinheiro|empreg\w*|(no|meu|um|o) trabalho|negocios?|comercio|prosper\w*|fartura|vend\w+|clientes?|dividas?|loja|financ\w*|riqueza|salario|ganhar)\b/],
  ['protecao', /\b(invej\w*|olho|olhado|quebranto|inimig\w*|demandas?|proteg\w*|protec\w*|defesa|defender|feitic\w*|macumba\w*|magia negra|pragas?|maldic\w*|mandinga)\b/],
  ['limpeza', /\b(descarreg\w*|limp\w+|energias?|carreg\w+|egu[mn]s?|encost\w+|obsess\w*|peso|pesad[oa])\b/],
  ['caminho', /\b(caminhos?|destrav\w*|abrir|abertura|tranc\w+|amarrad\w+|azar|parad[oa])\b/],
  ['saude', /\b(saude|doen\w+|cura\w*|dor|dores|enferm\w*|asma|febre|impotencia|verminoses)\b/],
  ['paz', /\b(calma\w*|acalm\w*|paz|ansie\w*|nerv\w+|dormir|sono|insonia|harmonia|familia|brigas?|lar|minha casa|filh[oa]s?|angusti\w*|triste\w*)\b/],
  ['esquecer', /\b(esquec\w*)\b/],
  ['amor', /\b(amor\w*|amo|amad[oa]|namor\w*|marido|esposa|mulher|homem|casa(r|mento)|casal|paix\w*|apaixon\w*|relacion\w*|conquist\w*|seduz\w*|seduc\w*|meu ex|minha ex|volt\w+|trazer|traga|uniao|parceir\w*|solid\w*|atra\w+|fri[oa] comigo)\b/],
  ['brilho', /\b(brilh\w*|belez\w*|bonit\w*|atraente|sorte|autoestima|encant\w*)\b/],
];
const assuntosDe = (mensagem: string): Assunto[] => {
  const f = plano(mensagem);
  return ASSUNTOS.filter(([, rx]) => rx.test(f)).map(([a]) => a);
};

/** Onde o livro guarda: o nome da seção, por tipo e por assunto. */
const NO_LIVRO: Record<Tipo, Partial<Record<Assunto, string[]>>> = {
  banho: {
    amor: ['Banho mágico para atrair o amor', 'Banhos para atrair a pessoa que se quer', '65. Banho de atração', 'Banho para ficar mais atraente'],
    esquecer: ['Banho para fazer um homem esquecer uma mulher'],
    dinheiro: ['Banho para melhorar a situação financeira', '62. Banho para chamar dinheiro', 'Banho de Maria Padilha para fartura e prosperidade'],
    protecao: ['Banho de defesa contra o mau-olhado e contra inimigos gratuitos', 'Banho de Maria Padilha das Sete Encruzilhadas para tirar olho gordo, inveja, quebranto ou demanda', '66. Banho para desmanchar magia', 'Banho de Maria Padilha do Cabaré para se livrar de inimigos'],
    limpeza: ['Banho de descarrego', 'Banho para afastar energias de pessoas negativas', 'Banho de ervas para afastar egun (espíritos obsessores)'],
    caminho: ['61. Banho para abrir caminho', 'Banho de descarrego'],
    saude: ['64. Banho para a saúde'],
    paz: ['63. Banho para acalmar', 'Banho para fortalecer o ori'],
    brilho: ['Banho para ficar mais atraente', 'Banho para brilhar no carnaval, ensinado por Dona Maria Padilha do Cabaré'],
    geral: ['Banho de descarrego', '61. Banho para abrir caminho', 'Banho de defesa contra o mau-olhado e contra inimigos gratuitos'],
  },
  'defumação': {
    dinheiro: ['Defumação para trazer bons fluidos e fartura à casa ou ao comércio', 'Defumação com cachimbo para atrair prosperidade ao comércio'],
    protecao: ['Defumação para afastar olho grande e trazer bons fluidos', 'Defumação para quebrar demanda e destruir forças maléficas', 'Oração para defumar uma casa e cortar o mau-olhado'],
    limpeza: ['Defumação de limpeza e para quebrar feitiços', 'Defumação para limpar a aura e acabar com as larvas astrais'],
    paz: ['Defumação para consagrar uma casa a Deus', 'Defumação para trazer bons fluidos e fartura à casa ou ao comércio'],
    geral: ['Defumação de limpeza e para quebrar feitiços', 'Defumação para afastar olho grande e trazer bons fluidos', 'Defumação para trazer bons fluidos e fartura à casa ou ao comércio'],
  },
  vela: {
    amor: ['Feitiço de amor (com treze velas)', 'Amarração amorosa poderosa (nove dias de vela)', 'Vela de amarração com Dona Maria Padilha das Almas'],
    paz: ['7. Para trazer paz ao ambiente (com vela de sete dias)'],
    geral: ['7. Para trazer paz ao ambiente (com vela de sete dias)', 'A consagração das velas'],
  },
  reza: {
    amor: ['Uma oração de amor e um salmo', 'Poderosa oração a Santo Antônio', 'A oração dos treze para amansar'],
    dinheiro: ['Oração para ter bom resultado num negócio e quebrar o olho grande dos invejosos', 'Antiga prece para melhorar de vida e cortar o olho grande'],
    protecao: ['Oração para proteger de todo e qualquer perigo', 'Prece contra o mau-olhado', 'Grande oração pelos inimigos e por quem nos deseja mal', 'Oração de corte e libertação de maldições, feitiços e magias'],
    limpeza: ['Oração contra Espíritos obsessores e inimigos invisíveis', 'Oração de corte e libertação de maldições, feitiços e magias'],
    caminho: ['Antiga prece para melhorar de vida e cortar o olho grande', 'Oração contra todos os males'],
    saude: ['Prece do doente', 'Prece por um doente'],
    paz: ['Oração diária para pacificar o espírito', 'Oração para proteger o lar'],
    geral: ['Oração para proteger de todo e qualquer perigo', 'Oração contra todos os males', 'Poderosa oração ao anjo da guarda para fortalecer o espírito'],
  },
  simpatia: {
    amor: ['Simpatia para unir um casal', 'Simpatia para afastar rival ou amante'],
    protecao: ['Simpatia para afastar pessoas indesejáveis (a vassoura)', 'Outras simpatias contra o olho grande'],
    geral: ['Simpatias dos santos e outras', 'Simpatia para afastar pessoas indesejáveis (a vassoura)', 'Simpatia para unir um casal'],
  },
  'amarração': {
    amor: ['Amarração para a Cigana: “união e amor”', 'Amarração de união com Oxum', 'Amarração para Maria Padilha das Sete Encruzilhadas', 'Amarração do coração'],
    geral: ['Amarração para a Cigana: “união e amor”', 'Amarração de união com Oxum', 'Amarração forte para Pombagira'],
  },
  'padê': { geral: ['Os padês de Exu e Pombagira'] },
  oferenda: {
    amor: ['Oferenda a Oxalá para encontrar um amor', 'Oferenda para a união (atrair positividade)', 'Oferenda para amansar, acalmar e adoçar o coração do amor'],
    dinheiro: ['Oferenda a Ọ̀ṣàlá para prosperidade', 'Oferenda a Ọya Onírá para bons negócios'],
    protecao: ['Oferenda a Ọbalúayé contra inveja e olho-grande'],
    caminho: ['Oferenda a Exu Tranca-Rua das Almas para abrir caminhos'],
    geral: ['Oferenda a Exu Tranca-Rua das Almas para abrir caminhos', 'Oferenda a Ọ̀ṣàlá para prosperidade', 'Oferenda para a união (atrair positividade)'],
  },
  'pó': {
    amor: ['Pó mágico do amor', 'Pó encantado de amor', '60. Pó para encantar a pessoa desejada'],
    dinheiro: ['Pó mágico para dinheiro', '56. Pó para trazer dinheiro'],
    caminho: ['Pó de Exu para abrir caminho'],
    limpeza: ['Pó para afastar os seres do astral inferior'],
    protecao: ['Pó para afastar os seres do astral inferior'],
    paz: ['55. Pó para trazer paz'],
    geral: ['Pó de Exu para abrir caminho', '55. Pó para trazer paz', 'Pó mágico para dinheiro'],
  },
  'patuá': { geral: ['Os talismãs da figa de azeviche', 'A magia dos pantáculos, amuletos e talismãs'] },
};

const LIGACAO = /\b(oi|ola|bom dia|boa tarde|boa noite|com|no|na|do|da|de|dos|das|em|se|meu|minha|algum|alguma|outro|outra|hoje|agora|sobre|ele|ela|tem|ter|livro|diz|usar|tomar|acender|rezar|magico|forte|bom|boa|melhor|receita|sete|qual|quais|que|o|a|os|as|e|eu|manda|mandam|me|para|pra|mim|tire|tira|jogue|joga|cartas?|tarot?|buzios|baralho|ensin\w+|faco|faz|fazer|quero|preciso|um|uma|por favor)\b/g;
/** As perguntas ao livro para o tipo que a pessoa pediu. Vazio quando ela não pediu um tipo certo. */
export function doTipoPedido(mensagem: string, pedida = tiposPedidos(mensagem)): BookQuestion[] {
  const assuntos = assuntosDe(mensagem);
  return pedida.flatMap((t) => {
    const casa = NO_LIVRO[t];
    const nomes = [...new Set(assuntos.flatMap((a) => casa[a] || []))].slice(0, 6);
    const certos = [...new Set([...nomes, ...(nomes.length > 1 ? [] : casa.geral || [])])];
    const deQuem = citados(mensagem).map(([, livro]) => livro);
    return [
      // O livro traz numa seção só a oferenda de cada orixá.
      ...(t === 'oferenda' && deQuem.length ? [{ query: 'As oferendas de cada orixá oferenda onde e como', names: ['As oferendas de cada orixá'], exato: true, take: 3 }] : []),
      ...deQuem.map((n): BookQuestion => ({ query: `${t} ${n} ${assuntos.join(' ')}`.trim(), take: 6 })),
      ...certos.map((n): BookQuestion => ({ query: n, names: [n.replace(/^\d+\.\s/, '')], exato: true, take: 2 })),
      { query: `${t} ${plano(mensagem).replace(CHAMADO, ' ').replace(LIGACAO, ' ').replace(/\s+/g, ' ').trim()} material como se faz`, take: 4 },
    ];
  });
}

const semNumero = (t: string) => plano(t.replace(/^\s*\d+\.\s/, ''));
const naCasa = (t: Tipo, assunto: Assunto, titulo: string) => (NO_LIVRO[t][assunto] || []).some((n) => semNumero(n) === semNumero(titulo.replace(/ \(reza\)$/, '')));
/** A finalidade é a que ela disse? 2: está no nome. 1: está no que se faz. 0: é para outra coisa. Quem não disse para quê aceita qualquer uma. */
export function serveAoAssunto(mensagem: string, t: Tipo, titulo: string, texto: string): 0 | 1 | 2 {
  const assuntos = assuntosDe(mensagem);
  const nome = plano(titulo);
  const faz = plano(texto);
  // Citou alguém: banho de outro não é o que ela pediu.
  const dele = citados(mensagem);
  if (dele.length) {
    const noNome = dele.some(([rx]) => rx.test(nome));
    if (!noNome && !dele.some(([rx]) => rx.test(faz))) return 0;
    return !assuntos.length || assuntos.some((a) => naCasa(t, a, titulo)) || ASSUNTOS.some(([a, r]) => assuntos.includes(a) && r.test(nome)) ? (noNome ? 2 : 1) : noNome ? 1 : 0;
  }
  if (assuntos.length) {
    if (assuntos.some((a) => naCasa(t, a, titulo))) return 2;
    // "Para unir um casal" não serve a "ganhar dinheiro" só porque o texto fala em ganhar: o nome já diz para que é.
    const rx = ASSUNTOS.filter(([a]) => assuntos.includes(a)).map(([, r]) => r);
    if (rx.some((r) => r.test(nome))) return 2;
    return !ASSUNTOS.some(([, r]) => r.test(nome)) && rx.some((r) => r.test(faz)) ? 1 : 0;
  }
  const dela = plano(comNomesDoLivro(mensagem)).replace(new RegExp(`\\b(?:${Object.values(REGRAS).map((r) => r.pede).join('|')})(?![a-z0-9])`, 'g'), ' ').replace(LIGACAO, ' ').split(' ').filter((w) => w.length > 3).map((w) => w.slice(0, 6));
  if (!dela.length) return 2;
  return dela.some((w) => ` ${nome}`.includes(` ${w}`)) ? 2 : dela.some((w) => ` ${faz}`.includes(` ${w}`)) ? 1 : 0;
}
/** Quanto o trecho serve ao pedido: o tipo e a finalidade juntos. 0: não é do tipo. */
export function quantoServe(mensagem: string, t: Tipo, titulo: string, texto: string): number {
  const tipo = serveAoTipo(t, titulo, texto);
  if (!tipo) return 0;
  const fim = serveAoAssunto(mensagem, t, titulo, texto);
  // Banho que também acende vela continua sendo banho: só vale como "vela" se não houver outro.
  if (tipo === 1 && (Object.keys(REGRAS) as Tipo[]).some((o) => o !== t && serveAoTipo(o, titulo, '') === 2)) return fim ? 30 : 10;
  return tipo === 2 ? (fim === 2 ? 100 : fim ? 80 : naCasa(t, 'geral', titulo) ? 70 : 40) : fim === 2 ? 75 : fim ? 50 : 20;
}
