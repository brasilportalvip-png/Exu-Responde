/**
 * Os caminhos da conversa: assunto da pergunta, saudação de chegada, jogos e continuações.
 * Tudo que se diz da pessoa aqui saiu do cadastro dela ou do que ela mesma escreveu.
 */
import type { ChatMessage, UserProfile } from '../types.js';
import { isCrisisMessage, perguntaSobreSuicidio } from '../../serverlib/services/careService.js';

export type Tema = 'amor' | 'dinheiro' | 'trabalho' | 'familia' | 'protecao' | 'saude' | 'fe' | 'decisao' | 'geral';
export type FotoAgrado = 'vela' | 'charuto' | 'pimenta' | 'marafo' | 'conhaque' | 'rosas' | 'pade' | 'moedas' | 'mesa' | 'coracao' | 'fumaca' | 'cartas';
export const fotoDe = (foto: FotoAgrado) => `/images/agrados/${foto}.webp`;

export const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const PALAVRAS: Array<[Tema, RegExp]> = [
  ['saude', /\b(saude|doenc\w+|doente|cirurgia|exame|hospital|medic[oa]|cancer|remedio|depress\w+|ansiedade|luto|falec\w+|morreu|faleceu|enterro|velorio|gravid\w+|aborto)\b|\b(mae|pai|filh[oa]|marido|esposa|irmao|irma|avo|amig[oa]) (ja )?(mort[oa]|que morreu)\b/],
  ['protecao', /\b(protec\w+|demanda|macumba|feitic\w+|inveja|olho gordo|mau olhado|inimig\w+|amarra\w+|encosto|descarrego|perseguic\w+)\b/],
  ['trabalho', /\b(trabalho|emprego|entrevista|chefe|carreira|vaga|concurso|demiss\w+|demitid\w+|promocao|profiss\w+)\b/],
  ['dinheiro', /\b(dinheiro|divida\w*|financ\w+|prosperidade|negocio\w*|empresa|loja|vend\w+|client\w+|socio|socia|sociedade|riqueza|pagar|emprestimo|investi\w+)\b/],
  ['amor', /\b(amor|am[ao]|ama|namor\w+|marido|esposa|mulher|ex|casamento|casar|paix\w+|saudade|traic\w+|traindo|relacionamento|ficante|volta(r)?( para mim)?|gosta de mim|separ\w+)\b/],
  ['familia', /\b(familia|mae|pai|filh[oa]s?|irma[os]?|irmao|avo|sogr[ao]|parente\w*)\b/],
  ['fe', /\b(exu|pombagira|pombo gira|orixa\w*|guia\w*|terreiro|umbanda|candomble|ifa|odu\w*|ori|mediunidade|entidade\w*|oferenda\w*|ebo\w*|jurema|padilha|tranca)\b/],
  ['decisao', /\b(devo|decid\w+|decisao|escolh\w+|duvida|qual caminho|mudar|mudanca|viajar|viagem)\b/],
];

/** O assunto da pergunta. Dor de saúde e luto vêm antes de tudo: nesses não se oferece nada. */
export function temaDe(texto: string): Tema {
  // Chamar por ele ("Exu, …") não faz da pergunta um assunto de fundamento
  const t = semAcento(texto || '').replace(/^\W*((oi|ola|laroye|salve)\W+)?exu\b\W*/, '');
  return PALAVRAS.find(([, rx]) => rx.test(t))?.[0] ?? 'geral';
}

/** Assunto em que Exu só acolhe: sem livro, sem agrado, sem recarga. */
export const horaDeAcolher = (texto: string) => temaDe(texto) === 'saude' || isCrisisMessage(texto) || perguntaSobreSuicidio(texto);

export interface Jogo { id: string; nome: string; texto: string; pedido: string; rx: RegExp; espera: string[]; nascimento?: true }
const LIVRO_ABERTO = 'Abrindo o livro da casa no que saiu';
/** Os jogos que Exu faz dentro da conversa. O pedido é a frase que o servidor entende. */
export const JOGOS: Jogo[] = [
  { id: 'buzios', nome: 'Búzios', texto: 'Duas caídas dos 16 búzios e o odù de cada uma', pedido: 'Jogue os búzios para mim sobre ', rx: /buzios?/, espera: ['Os búzios estão nas mãos dele', 'Primeira caída… segunda caída', LIVRO_ABERTO] },
  { id: 'tarot', nome: 'Tarot', texto: 'Três cartas: passado, presente e futuro', pedido: 'Tire três cartas do tarot para mim sobre ', rx: /tarot?s?\b|\bcartas?\b/, espera: ['Exu embaralha as 78 cartas', 'As cartas estão na mesa', LIVRO_ABERTO] },
  { id: 'ifa', nome: 'Ifá', texto: 'Um dos 256 odùs responde', pedido: 'Consulte o Ifá para mim sobre ', rx: /\b(ifa|opele)\b/, espera: ['O òpẹ̀lẹ̀ foi lançado', 'O odù está se mostrando', LIVRO_ABERTO] },
  { id: 'cigano', nome: 'Baralho cigano', texto: 'Três das 36 cartas, do amor ao dinheiro', pedido: 'Jogue o baralho cigano para mim sobre ', rx: /cigan[oa]/, espera: ['Cortando o baralho cigano', 'Três cartas na mesa', LIVRO_ABERTO] },
  { id: 'baralho', nome: 'Baralho comum', texto: 'A cartomancia das 52 cartas', pedido: 'Jogue o baralho comum para mim sobre ', rx: /baralho (comum|tradicional|normal)/, espera: ['Cortando o baralho', 'Três cartas na mesa', LIVRO_ABERTO] },
  { id: 'moedas', nome: 'Moedas do I Ching', texto: 'Seis lançamentos formam o hexagrama', pedido: 'Jogue as três moedas para mim sobre ', rx: /moedas/, espera: ['As moedas estão rolando', 'Linha por linha, o hexagrama aparece', LIVRO_ABERTO] },
  { id: 'anjos', nome: 'Anjo da guarda', texto: 'O seu, entre os 72, pelo dia em que você nasceu', pedido: 'Qual é o meu anjo da guarda?', rx: /\banjos?\b/, nascimento: true, espera: ['Contando o dia em que você nasceu', 'Achando o seu entre os 72', LIVRO_ABERTO] },
  { id: 'numeros', nome: 'Numerologia', texto: 'Os números do seu nome e do seu nascimento', pedido: 'Faça a minha numerologia', rx: /numerologia|meus numeros/, nascimento: true, espera: ['Somando o seu nome, letra por letra', 'Somando o dia em que você nasceu', LIVRO_ABERTO] },
  { id: 'astros', nome: 'Astrologia', texto: 'O céu do dia em que você chegou', pedido: 'Faça o meu mapa astral', rx: /mapa astral|astrologia|meu signo/, nascimento: true, espera: ['Olhando o céu do dia em que você nasceu', 'Vendo onde estavam o Sol e a Lua', LIVRO_ABERTO] },
  { id: 'cabala', nome: 'Cabala', texto: 'A sua Sefirá na Árvore da Vida', pedido: 'Faça a minha cabala', rx: /\b(cabala|sefirot)\b/, nascimento: true, espera: ['Subindo a Árvore da Vida', 'Achando a sua Sefirá', LIVRO_ABERTO] },
  { id: 'letras', nome: 'Letras sagradas', texto: 'As letras hebraicas e o recado de cada uma', pedido: 'Tire as letras hebraicas para mim sobre ', rx: /letras/, espera: ['As letras estão se juntando', LIVRO_ABERTO] },
  { id: 'daimon', nome: 'Os 72 daimons', texto: 'Um espírito de Salomão e o anjo que o equilibra', pedido: 'Consulte os 72 daimons para mim sobre ', rx: /daimon|daemon|goetia/, espera: ['Abrindo a parte de Salomão', LIVRO_ABERTO] },
  { id: 'lua', nome: 'Lua de hoje', texto: 'A fase, o signo e o que ela pede agora', pedido: 'Veja o céu de hoje para mim', rx: /\b(lua|ceu de hoje)\b/, espera: ['Exu está olhando a Lua', LIVRO_ABERTO] },
  { id: 'dados', nome: 'Dados', texto: 'Três dados e a soma que responde', pedido: 'Jogue os três dados para mim sobre ', rx: /\bdados\b/, espera: ['Os dados estão rolando', 'Somando os três'] },
];

/** O que Exu está fazendo enquanto a pessoa espera. */
export function esperaDe(pergunta: string): string[] {
  const t = semAcento(pergunta);
  const jogo = /\b(jog\w*|tir[ae]\w*|consult\w*|lanc\w*|faca|faz|qual|como|veja)\b/.test(t) ? JOGOS.find((j) => j.rx.test(t)) : undefined;
  return [...(jogo?.espera ?? ['Exu ouviu a sua pergunta', 'Procurando no livro da casa', 'Juntando com o que você já contou a ele']), 'A palavra está chegando'];
}

/** As palavras de cada número, como estão no capítulo "O sentido dos números" do livro da casa. */
const NUMERO: Record<number, string> = {
  1: 'começo, liderança e independência', 2: 'parceria, sensibilidade e diplomacia', 3: 'expressão, criatividade e alegria',
  4: 'trabalho, ordem e base', 5: 'liberdade, mudança e movimento', 6: 'família, amor e responsabilidade',
  7: 'sabedoria, espiritualidade e análise', 8: 'poder, dinheiro e realização', 9: 'humanidade, conclusão e compaixão',
  11: 'intuição e inspiração', 22: 'o construtor de grandes obras', 33: 'amor e serviço',
};
/** Os anos pessoais do mesmo capítulo, com a pergunta que Exu puxa de cada um. */
const ANO: Record<number, [string, string]> = {
  1: ['plantar, começar, decidir', 'o que você está adiando começar?'],
  2: ['esperar, associar-se, ter paciência', 'com quem você está caminhando de verdade?'],
  3: ['crescer, comunicar, divertir-se', 'o que você tem para dizer e ainda não disse?'],
  4: ['trabalhar, organizar, construir bases', 'o que na sua vida está sem alicerce?'],
  5: ['mudar, viajar, libertar-se', 'o que você já sabe que precisa soltar?'],
  6: ['família, casamento, responsabilidades', 'de quem você cuida, e quem cuida de você?'],
  7: ['introspecção, estudo, espiritualidade', 'o que o seu silêncio está tentando mostrar?'],
  8: ['colheita material, poder, negócios', 'o que você plantou e ainda não foi buscar?'],
  9: ['encerrar, limpar, perdoar e soltar', 'o que já acabou e você ainda carrega?'],
  // 11, 22 e 33 não se reduzem: estão no capítulo dos significados dos números.
  11: ['ajustar os ideais à realidade, com fé', 'que sonho seu ainda não encostou no chão?'],
  22: ['pensar grande, sem ser só por interesse próprio', 'o que você quer construir que também serve aos outros?'],
  33: ['voltar-se aos outros, com amor, tolerância e simpatia', 'quem está esperando a sua mão, e de quem você espera uma?'],
};

const DE_VOLTA: Record<Tema, string> = {
  amor: 'Essa história andou, ou o silêncio continua no mesmo lugar?',
  dinheiro: 'O dinheiro se mexeu, ou a porta ainda está emperrada?',
  trabalho: 'A porta do trabalho abriu, ou você ainda está do lado de fora?',
  familia: 'Como ficou a sua casa depois disso?',
  protecao: 'O peso aliviou, ou ainda ronda?',
  saude: 'Como você está hoje?',
  fe: 'Você foi mais fundo nisso, ou ficou com a dúvida guardada?',
  decisao: 'Você já escolheu, ou ainda está parado na encruzilhada?',
  geral: 'Isso andou, ou veio outra coisa no lugar?',
};

const horaDo = (agora: Date) => (agora.getHours() < 5 ? 'Boa madrugada' : agora.getHours() < 12 ? 'Bom dia' : agora.getHours() < 18 ? 'Boa tarde' : 'Boa noite');
/** "flavio costa" no cadastro vira "Flavio" na fala de Exu. */
export const primeiroNome = (nome?: string) => { const n = (nome || '').trim().split(/\s+/)[0] || ''; return n === n.toLowerCase() || n === n.toUpperCase() ? n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : n; };
const faz = (dias: number) => (dias <= 0 ? 'Hoje mesmo' : dias === 1 ? 'Ontem' : dias < 30 ? `Faz ${dias} dias que` : dias < 60 ? 'Faz um mês que' : `Faz ${Math.floor(dias / 30)} meses que`);
const encurta = (t: string, n = 110) => { const l = t.replace(/\s+/g, ' ').trim(); return l.length <= n ? l : `${l.slice(0, n).replace(/\s+\S*$/, '')}…`; };
const diaCivil = (d: Date) => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime() / 864e5);
/** Cada pergunta com a sua resposta é uma conversa, e as duas são excluídas juntas. A chave é o número da primeira mensagem. */
export function conversasDe(mensagens: ChatMessage[]): Array<{ chave: string; quando: string; ids: string[] }> {
  const lista: Array<{ chave: string; quando: string; ids: string[]; aberta: boolean }> = [];
  for (const m of mensagens) {
    if (m.id.startsWith('exu_welcome')) { if (lista.length) lista[lista.length - 1].aberta = false; continue; }
    const fim = lista[lista.length - 1];
    if (m.sender === 'exu' && fim?.aberta) fim.ids.push(m.id);
    else lista.push({ chave: m.id, quando: m.timestamp, ids: [m.id], aberta: m.sender === 'user' });
  }
  return lista;
}

export const ultimaPergunta = (mensagens: ChatMessage[]) => [...mensagens].reverse().find((m) => m.sender === 'user' && m.text.trim().length > 12);

export const chamadoDaPorta = (agora = new Date()) =>
  `Laroyê! ${horaDo(agora)}. Diga o dia em que você nasceu, e eu digo quem bateu na minha porteira.`;

/** O que Exu diz a quem ainda não tem conta: só a conta do nascimento que a pessoa informou. */
export function palavraDaPorta(dia: string, p: Pick<UserProfile, 'signoSolar' | 'elementoSigno' | 'planetaRegente' | 'luaNatal' | 'destinyNumber' | 'personalYear'>): { conta: string; pergunta: string } {
  const semana = ['num **domingo**', 'numa **segunda-feira**, que é o meu dia', 'numa **terça-feira**', 'numa **quarta-feira**', 'numa **quinta-feira**', 'numa **sexta-feira**', 'num **sábado**'][new Date(`${dia}T12:00:00Z`).getUTCDay()];
  const ano = p.personalYear ? ANO[p.personalYear] : undefined;
  return {
    conta: [
      `Você nasceu ${semana}, com o Sol em **${p.signoSolar}**, signo de ${p.elementoSigno}, regido por ${(p.planetaRegente || '').replace('/', ' e ')}.${p.luaNatal ? ` A Lua estava em **${p.luaNatal}**.` : ''}`,
      `O seu número de destino é o **${p.destinyNumber}**: ${NUMERO[p.destinyNumber || 0]}.`,
      ano ? `Você está no seu ano pessoal **${p.personalYear}**: ${ano[0]}.` : '',
    ].filter(Boolean).join('\n\n'),
    pergunta: ano ? `Agora me responda: ${ano[1]}` : 'Agora me responda: o que trouxe você até a porteira?',
  };
}

/** A primeira palavra de Exu na visita, feita só com o que a pessoa cadastrou ou já perguntou. */
export function saudacaoDeExu(user: UserProfile, mensagens: ChatMessage[], agora = new Date()): string {
  const nome = primeiroNome(user.name);
  const abre = `Laroyê! ${horaDo(agora)}${nome ? `, ${nome}` : ''}.`;
  const segunda = agora.getDay() === 1 ? ' Hoje é segunda, o meu dia.' : '';
  const antes = ultimaPergunta(mensagens);
  if (antes) {
    const dias = diaCivil(agora) - diaCivil(new Date(antes.timestamp));
    if (horaDeAcolher(antes.text)) return `${abre}${segunda} Você voltou, e eu não esqueci da nossa última conversa.\n\nComo você está hoje?`;
    return `${abre}${segunda} Você voltou.\n\n${faz(dias)} você me perguntou: **“${encurta(antes.text)}”**\n\n${DE_VOLTA[temaDe(antes.text)]}`;
  }
  if (user.birthDate && user.signoSolar && user.destinyNumber && NUMERO[user.destinyNumber]) {
    const ano = user.personalYear ? ANO[user.personalYear] : undefined;
    return [
      `${abre}${segunda} Pode chegar. Antes de você falar, eu já fiz a sua conta.`,
      `Sol em **${user.signoSolar}**${user.luaNatal ? `, Lua em **${user.luaNatal}**` : ''}. O seu número de destino é o **${user.destinyNumber}**, e o livro da casa dá a ele estas palavras: ${NUMERO[user.destinyNumber]}.`,
      ano ? `Você está no seu ano pessoal **${user.personalYear}**: ${ano[0]}.\n\nEntão me responda sem enfeite: ${ano[1]}` : 'Então fale sem enfeite: o que trouxe você até a porteira?',
    ].join('\n\n');
  }
  return `${abre}${segunda} Pode chegar, a porteira está aberta.\n\nEu ainda não sei o dia em que você nasceu. Toque em **Perfil** e me conte: aí eu faço a sua conta de verdade, com o Sol, a Lua e os seus números.\n\nMas não precisa esperar por isso. O que trouxe você até aqui?`;
}

export interface Continuacao { rotulo: string; texto: string }
/** Para onde a conversa pode ir. Tocar só escreve no campo; quem envia é a pessoa. */
export function continuacoes(pergunta: string | undefined): Continuacao[] {
  if (!pergunta) return [
    { rotulo: 'É sobre amor', texto: 'Exu, quero falar de amor. ' },
    { rotulo: 'É sobre dinheiro', texto: 'Exu, quero falar de dinheiro. ' },
    { rotulo: 'Sinto o caminho fechado', texto: 'Exu, sinto o meu caminho fechado. ' },
  ];
  const jogou = JOGOS.some((j) => j.rx.test(semAcento(pergunta)) && /\b(jog|tir|consult|faca|qual|como)/.test(semAcento(pergunta)));
  const jogo = (id: string, sobre: string): Continuacao => { const j = JOGOS.find((x) => x.id === id)!; return { rotulo: `Pedir ${j.nome} sobre isso`, texto: `${j.pedido}${sobre}` }; };
  const POR_TEMA: Record<Tema, Continuacao[]> = {
    amor: [{ rotulo: 'O que essa pessoa não me diz?', texto: 'Exu, o que essa pessoa sente e não me diz?' }, jogo('cigano', 'essa pessoa e eu')],
    dinheiro: [{ rotulo: 'O que prende o meu dinheiro?', texto: 'Exu, o que está prendendo o meu dinheiro?' }, jogo('buzios', 'a minha vida financeira')],
    trabalho: [{ rotulo: 'Qual é o próximo passo?', texto: 'Exu, qual deve ser o meu próximo passo no trabalho?' }, jogo('tarot', 'o meu trabalho')],
    familia: [{ rotulo: 'Como trazer paz para casa?', texto: 'Exu, o que eu posso fazer para trazer paz para a minha casa?' }, jogo('buzios', 'a minha família')],
    protecao: [{ rotulo: 'Como eu me firmo?', texto: 'Exu, o que o livro ensina para eu me firmar e me proteger?' }, jogo('ifa', 'a minha proteção')],
    fe: [{ rotulo: 'O que o livro diz mais?', texto: 'Exu, o que mais o livro ensina sobre isso?' }, jogo('ifa', 'o meu caminho espiritual')],
    decisao: [{ rotulo: 'E se eu não fizer nada?', texto: 'Exu, o que acontece se eu não fizer nada agora?' }, jogo('moedas', 'essa decisão')],
    saude: [{ rotulo: 'Me ajude a ter força', texto: 'Exu, me ajude a ter força para passar por isso.' }],
    geral: [{ rotulo: 'O que eu não estou vendo?', texto: 'Exu, o que eu não estou vendo nessa história?' }, jogo('tarot', 'esse momento')],
  };
  const lista = POR_TEMA[temaDe(pergunta)];
  return jogou ? [{ rotulo: 'O que eu faço com isso?', texto: 'Exu, o que eu faço agora com o que saiu nesse jogo?' }, ...lista.slice(0, 1)] : lista;
}
