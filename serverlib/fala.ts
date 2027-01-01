/** Fora do odù vale a mesma regra: o que é do livro quem escreve é o site, copiado palavra por palavra.
 * O oráculo aponta o número do trecho e lê a vida de quem pergunta. Receita e "o livro diz" escritos por ele não saem. */
import { completarEbos, partesDoEbo } from './ebos.js';
import { avisosDe, trabalhosDoCapitulo } from './odu.js';
import { nomeDoTipo, quantoServe, serveAoAssunto, serveAoTipo, tiposPedidos } from './pedido.js';
import { numerosDoOdu, PEDE_RECEITA } from './services/bookSubjects.js';

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const semArtigo = (t: string) => plano(t.replace(/^(o|a|os|as) /i, ''));
const maiuscula = (t: string) => t.replace(/^([\s*"“(]*)(\p{Ll})/u, (_, a: string, l: string) => a + l.toUpperCase());

export type ModoDaFala = 'jogo' | 'receita' | 'ensino' | 'vida';
export interface Coisa { titulo: string; nomes: string[] }
export interface PedidoDaFala {
  modo: ModoDaFala;
  pergunta?: string;
  /** O que saiu na mesa: o que o livro diz de cada coisa sai do site. */
  pecas?: Coisa[];
  /** Ebós pedidos pelo número: saem inteiros, sem ninguém escolher. */
  ebos?: number[];
  /** Hora de dor ou doença: do livro, só prece e consolo. */
  acolher?: boolean;
  /** A frase com que o oráculo abre a leitura. */
  frase?: string;
  /** O convite do fim, já escrito. */
  oferta?: string;
}
/** Quanto do livro cabe numa resposta. */
const TAMANHO = 9_000;
interface Trecho { capitulo: string; secao: string; texto: string }
/** Um pedaço do livro que se pode pôr na resposta. */
export interface Bloco { titulo: string; texto: string; receita: boolean; ebo?: number; capitulo?: string }

const LINHA = /^\d+\. \[(?:[^|\]]*\| )*?([^|\]]*?)(?: › ([^|\]]*?))? \| [^\]|]*\]: "([\s\S]*)"$/;
/** O livro foi guardado em pedaços, e o começo de um pode repetir o fim do outro. */
function juntar(a: string, b: string): string {
  const antes = a.replace(/…$/, '').trimEnd();
  const depois = b.replace(/^•?\s*…/, '').trimStart();
  for (let n = Math.min(260, antes.length, depois.length); n >= 15; n--) if (antes.endsWith(depois.slice(0, n))) return antes + depois.slice(n);
  return `${antes} ${depois}`;
}
export function trechosDoLivro(livro: string): Trecho[] {
  const saida: Trecho[] = [];
  for (const linha of livro.split('\n')) {
    const m = LINHA.exec(linha);
    if (!m) continue;
    // Página nova não é parágrafo: o que segue em minúscula continua a frase de antes.
    const pulou = m[3].startsWith('[…] ');
    const texto = m[3].replace(/^\[…\] /, '').replace(/\[Página \d+\]\s*/g, '').replace(/\s*¶\s*/g, '\n').replace(/([^.!?:;”»)])\n(?=\p{Ll})/gu, '$1 ').trim();
    const secao = (m[2] ?? 'Abertura').trim();
    const antes = saida[saida.length - 1];
    if (antes && antes.capitulo === m[1].trim() && antes.secao === secao && !pulou && !texto.startsWith('Sonho: ')) antes.texto = juntar(antes.texto, texto);
    else saida.push({ capitulo: m[1].trim(), secao, texto });
  }
  return saida;
}

const RITUAL = /eb[oó]s?\b|trabalho|banho|oferenda|ax[eé]s?\b|servi[cç]o|simpatia|feiti[cç]o|magia|amarra|defuma|pad[eê]|limpeza|descarrego|assentament|encantamento|casamento|caminhos?\b|pedidos?\b|ora[cç]|reza|prece|adura|àdúrà/i;
const semNumero = (t: string) => t.replace(/^\s*(?:\d{1,3}(?:-\w)?\.|\d+\s*—|[IVXLC]+(?:\s*—|\.))\s*/, '').trim();
/** "Trabalhos", "Reza do odù": sozinho não diz de quem é. */
const SEM_DONO = /^(?:trabalhos|rezas?(?: do odù)?|itans?|resumo para a leitura|preceitos(?: e proibi[cç][oõ]es)?|eb[oó]s?|rezas e sauda[cç][oõ]es)$/i;
const tituloDo = (t: Trecho) => {
  const nome = semNumero(/^(abertura|introdu[cç][aã]o)$/i.test(t.secao) ? t.capitulo : t.secao);
  return SEM_DONO.test(nome) && nome !== semNumero(t.capitulo) ? `${nome}: ${semNumero(t.capitulo).replace(/\s*\(.*$/, '')}` : nome;
};

/** Tabela dos 666: "número — para quê | o que se faz". Só vale o número que segue a ordem. */
function linhasDosEbos(texto: string, abertos: number): Bloco[] {
  const t = texto.replace(/Nº (?:— )?Para quê (?:\||—)? ?O que se faz\s*/g, '').replace(/^\s*— \d{4} —\s*/, '');
  const dele = new Set(numerosDoOdu(abertos));
  const cortes: Array<{ n: number; i: number; fim: number; resto: boolean }> = [];
  for (const m of t.matchAll(/(?<![\d,.])(\d{1,3})( \([^)|]{1,40}\))? (?:— |(?=[a-zà-ú(“]))/g)) {
    const n = Number(m[1]);
    const antes = cortes[cortes.length - 1]?.n;
    const conclui = /conclus|continua/i.test(m[2] || '');
    if (!dele.has(n) || (antes !== undefined && !((n > antes && n <= antes + 3) || n === antes))) continue;
    cortes.push({ n, i: m.index!, fim: m.index! + m[0].length, resto: conclui });
  }
  const linhas: Bloco[] = [];
  // O aviso que o caderno põe antes da tabela vale para todos.
  const aviso = cortes.length ? t.slice(0, cortes[0].i).trim() : '';
  if (/^•?\s*Atenção/.test(aviso)) linhas.push({ titulo: 'Atenção', texto: aviso.replace(/^•?\s*/, ''), receita: false });
  cortes.forEach((c, k) => {
    const corpo = t.slice(c.fim, cortes[k + 1]?.i).trim();
    const pronto = linhas.find((l) => l.ebo === c.n);
    if (c.resto && pronto) { pronto.texto = `${pronto.texto.replace(/…$/, '').trimEnd()} ${corpo.replace(/^[^|]*\|\s*/, '').replace(/^…\s*/, '')}`; return; }
    // O livro abriu o número, deixou em branco e voltou a ele na página seguinte.
    if (pronto && /\| … /.test(pronto.texto)) { pronto.texto = `${corpo} ${pronto.texto.replace(/^[^|]*\| …\s*/, '')}`; return; }
    if (!pronto) linhas.push({ titulo: `Ebó ${c.n}`, texto: corpo, receita: true, ebo: c.n });
  });
  return linhas;
}

/** Nome de trabalho ou de prece dentro de uma lista: "• Nome do trabalho: o que se faz". Campo da receita não é nome. */
const CAMPO = /^(material|como se faz|para qu[eê]|o que se faz|quando|onde|nota|cuidados?|dia|cor|reza|observa[cç][aã]o|modo|ire|osogbo|conselho|sa[uú]de|amor|dinheiro)\b/i;
function repartir(t: Trecho): Bloco[] {
  const titulo = tituloDo(t);
  const doOdu = /^(\d+)º Odu/.exec(t.capitulo)?.[1];
  if (doOdu) { const l = linhasDosEbos(t.texto, Number(doOdu)); if (l.length) return l; }
  // Dicionário de sonhos: cada verbete é um trecho, para ir só o que a pessoa sonhou.
  const sonho = /^Sonho: ([^—:]{2,40})\s*[—:]\s*([\s\S]+)$/.exec(t.texto);
  if (sonho) return [{ titulo: `Sonho com ${sonho[1].trim()}`, texto: sonho[2].trim(), receita: false }];
  if (/sonhos/i.test(`${t.capitulo} ${t.secao}`)) {
    const verbetes = t.texto.split(/\s*•\s+/).map((x) => /^([^:—]{2,40})\s*[:—]\s*([\s\S]{12,})$/.exec(x.trim())).filter((m): m is RegExpExecArray => Boolean(m));
    if (verbetes.length > 4) return verbetes.map((m) => ({ titulo: `Sonho com ${m[1].trim()}`, texto: m[2].trim(), receita: false }));
  }
  const receita = RITUAL.test(`${t.capitulo} ${t.secao}`) || /\bMaterial[.:]/.test(t.texto);
  // Vários trabalhos na mesma seção: "Nome. Material. … Outro nome. Material. …"
  const varios = t.texto.split(/(?<=[.!”)]\s)(?=[^.!?•|\n]{4,110}\.\s+Material\.\s)/).map((x) => x.trim()).filter(Boolean);
  const comNome = varios.map((x) => /^([^.!?•|\n]{4,110})\.\s+(Material\.\s[\s\S]+)$/.exec(x));
  if (comNome.filter(Boolean).length > 1) return comNome.flatMap((m, i): Bloco[] => (m ? [{ titulo: m[1].trim(), texto: m[2].trim(), receita: true }] : i ? [] : [{ titulo, texto: varios[i], receita: false }]));
  const itens = t.texto.split(/\s*•\s+/).map((x) => x.trim()).filter(Boolean);
  const nomes = itens.map((x) => /^([^:.!?|]{4,90}):\s+(?=\S)/.exec(x)).map((m) => (m && !CAMPO.test(m[1]) ? m[1] : ''));
  if (receita && itens.length > 1 && nomes.filter(Boolean).length === itens.length && itens.every((x) => x.length > 90)) return itens.map((x, i) => ({ titulo: nomes[i], texto: x.slice(nomes[i].length + 1).trim(), receita: true }));
  return [{ titulo, texto: t.texto, receita }];
}
/** Dentro de "Oríkìs, rezas e cantigas" a seção tem só o nome do orixá: quem diz que é reza é o capítulo. */
const rotulo = (b: Bloco) => `${b.titulo}${/\b(rezas|cantigas|ora[cç][oõ]es|preces|or[ií]k[iì]s?)/i.test((b.capitulo || '').normalize('NFC')) && !/^Mais eb|odù/i.test(b.capitulo || '') ? ' (reza)' : ''}`;
/** Tudo o que veio do livro para esta pergunta, em pedaços inteiros. */
export function blocosDoLivro(livro: string): Bloco[] {
  const vistos = new Set<string>();
  const todos = trechosDoLivro(livro).flatMap((t) => repartir(t).map((b) => ({ ...b, capitulo: t.capitulo }))).filter((b) => (b.ebo || /^Sonho com /.test(b.titulo) || b.texto.length >= 40) && !vistos.has(b.texto) && Boolean(vistos.add(b.texto)));
  // Pedaço que começa no meio da frase não se entrega como se fosse inteiro.
  const inteiros = todos.filter((b) => b.ebo || /^Sonho com /.test(b.titulo) || !/^(?:\p{Ll}|Como se faz\b)/u.test(b.texto));
  return inteiros.length ? inteiros : todos;
}

const PARTES = 'Material|Como se faz|Para quê|O que se faz|O que se diz|Modo de fazer|Quando se faz|Onde se entrega';
/** Só arruma as linhas para a tela: nenhuma palavra do livro muda. */
export function naTela(texto: string): string {
  const t = texto
    .replace(new RegExp(`(^|[.!?”)]\\s+|•\\s*)(${PARTES})([.:])\\s+`, 'g'), (_, antes: string, nome: string) => `${antes.replace(/•\s*$/, '').trimEnd()}\n**${nome}:** `)
    .replace(/\s*•\s+/g, '\n- ');
  return t.split('\n').flatMap((linha) => {
    // Passos numerados, só quando a conta segue: "1. … 2. … 3. …"
    const passos: string[] = [];
    let resto = linha;
    for (let n = 1; ; n++) {
      const achou = new RegExp(`(^|\\s)${n}\\. (?=\\p{Lu}|“)`, 'u').exec(resto);
      if (!achou) { passos.push(resto); break; }
      passos.push(resto.slice(0, achou.index));
      resto = resto.slice(achou.index).trimStart();
      const proximo = new RegExp(`\\s${n + 1}\\. (?=\\p{Lu}|“)`, 'u').exec(resto);
      if (!proximo) { passos.push(resto); break; }
      passos.push(resto.slice(0, proximo.index));
      resto = resto.slice(proximo.index);
    }
    return passos.length > 3 ? passos : [linha];
  }).map((l) => l.trim()).filter((l) => l && l !== '-').map((l) => {
    // "- Campo: valor" ganha o nome em destaque; "Campo: …; Campo: …" vira uma linha por campo.
    const ficha = /^(?:- )?[^:;]{2,40}: [^;]{1,80}; [^:;]{2,60}: /.test(l) ? l.replace(/^- /, '').split(/;\s+(?=[^:;]{2,60}: )/) : [];
    if (ficha.length > 1) return ficha.map((c) => `- ${c.replace(/^([^:]{2,60}): /, '**$1:** ')}`).join('\n');
    const m = /^- ([^:.!?*“]{2,95}):\s+(?=\S)/.exec(l);
    return m ? `- **${m[1]}:** ${l.slice(m[0].length)}` : l;
  }).join('\n');
}
const escreverBloco = (b: Bloco) => {
  const e = b.ebo ? partesDoEbo(b.ebo, b.texto) : null;
  return `**${b.titulo}${e?.resumo ? ` (${e.serve})` : ''}, com as palavras do livro**\n${e ? `${e.serve && !e.resumo ? `**Para quê:** ${e.serve}\n` : ''}**O que se faz:** ${e.faz}` : naTela(b.texto)}`;
};
/** O resguardo e a hora: vale para todo ebó de odù, e o livro diz isso à parte. */
function cuidadosDoEbo(livro: string): string {
  const texto = trechosDoLivro(livro).find((x) => /^Os ebós de odù/i.test(x.secao) && /Os cuidados de todo ebó de odù\./.test(x.texto))?.texto;
  const m = texto && /Os cuidados de todo ebó de odù\.\s+([\s\S]+?)(?=\s\S+ \(12\): o jogo se fecha|$)/.exec(texto)?.[1];
  return m ? `**Os cuidados de todo ebó de odù, com as palavras do livro**\n${naTela(m.slice(0, 1_800))}` : '';
}
/** "Ebós do odu 9": inteiros, na ordem do livro, até onde a resposta aguenta; os outros pelo número e para que servem. */
export function ebosInteiros(livro: string, abertos: number): string {
  const blocos = blocosDoLivro(livro);
  const ebos = blocos.filter((b) => b.ebo && b.ebo > 1);
  const antes = blocos.find((b) => b.titulo === 'Atenção');
  let usado = 0;
  const cabem = ebos.filter((b) => (usado += b.texto.length) <= TAMANHO);
  const avisos = avisosDe(cabem.map((b) => b.texto));
  const texto = [
    `**Os ebós deste odù, com as palavras do livro**\n${antes ? `${antes.texto}\n` : ''}${cabem.map((b) => { const e = partesDoEbo(b.ebo!, b.texto); return `- **${b.titulo}${e.serve ? `, para quê: ${e.serve.replace(/[.;]$/, '')}.` : '.'}** ${e.faz}`; }).join('\n')}`,
    avisos.length ? `**Cuidado:** ${avisos.join(' ')}` : '',
  ].filter(Boolean).join('\n\n');
  const tudo = [completarEbos(texto, livro, abertos), cuidadosDoEbo(livro)].filter(Boolean).join('\n\n');
  return cabem.length === ebos.length ? tudo : `${tudo}\n\nPara receber um destes inteiro, escreva o número. Exemplo: "ebó ${ebos[cabem.length]?.ebo ?? ebos[0]?.ebo ?? 2}".`;
}

const COLUNAS: Array<[RegExp, string[]]> = [
  [/^O Sol, a Lua e o Ascendente/i, ['Sol', 'Lua', 'Ascendente']],
  [/sentido dos n[uú]meros/i, ['Palavras-chave', 'Luz', 'Sombra']],
];
/** O que o livro diz de uma coisa que saiu: a ficha com o nome dela, ou a linha dela numa lista. */
export function sobreAPeca(trechos: Trecho[], p: Coisa): string {
  // Hexagrama: as frases só das linhas que mudaram.
  const linhas = /^Linhas em mutação: (.+)$/.exec(p.titulo)?.[1].split(/,\s*/);
  if (linhas) {
    const frases = trechos.find((t) => /frases das seis linhas/i.test(t.capitulo))?.texto.split(/\s*•\s+/) || [];
    return linhas.flatMap((n) => frases.filter((f) => f.startsWith(`Linha ${n}:`))).map((f) => `- ${f.trim()}`).join('\n');
  }
  const licoes = /^Lições cármicas: ([\d, ]+)$/.exec(p.titulo)?.[1].split(/,\s*/);
  if (licoes) return licoes.map((n) => ({ n, t: sobreAPeca(trechos, { titulo: `Alma: ${n}`, nomes: [] }).split(' • ')[0].replace(/^• Palavras-chave: /, '') })).filter((x) => x.t).map((x) => `- ${x.n} — ${x.t}`).join('\n');
  const conta = /^(Caminho de vida|Expressão|Alma|Ano pessoal): (\d+)$/.exec(p.titulo);
  if (conta) {
    if (conta[1] === 'Ano pessoal') return (trechos.find((t) => /^Os anos pessoais/i.test(t.capitulo))?.texto.split(/\s*•\s+/) || []).find((l) => l.startsWith(`Ano ${conta[2]}:`)) || '';
    for (const t of trechos.filter((x) => /sentido dos n[uú]meros/i.test(x.capitulo))) {
      const m = new RegExp(`(?:^|\\s)${conta[2]} — (.+?)(?=\\s\\d{1,2} — |\\sNúmero — |$)`).exec(t.texto);
      if (m) return emColunas(m[1], COLUNAS[1][1]);
    }
    return '';
  }
  const nomes = p.nomes.map(semArtigo).filter(Boolean);
  const eDele = (t: string) => nomes.includes(semArtigo(t.replace(/[(:].*$/, '').replace(/^\s*(?:\d+|[IVXLC]+)\s*[—–.-]\s*/, '')));
  const inteiro = /^(Hexagrama|Caminha para) /.test(p.titulo) ? undefined : trechos.find((t) => eDele(t.secao) || (/^abertura$/i.test(t.secao) && eDele(t.capitulo)));
  if (inteiro) return inteiro.texto.length <= 2_600 ? inteiro.texto : '';
  const achados: Array<{ linha: string; colunas?: string[] }> = [];
  // Anjo e daimon: o livro escreve alguns nomes de outro jeito, e o número é o que não muda.
  const numero = p.nomes.find((n) => /^(Gênio|Nº): \d+$/.test(n));
  if (numero) return trechos.flatMap((t) => t.texto.split(/\s*•\s+/)).find((l) => l.startsWith(`${numero} —`)) || '';
  for (const t of trechos) for (const item of t.texto.split(/\s*•\s+/)) {
    const comeco = semArtigo(item.slice(0, 110).replace(/^\s*\d{1,2}(?:\.| —)?\s+/, '').replace(/^(?:Gênio|Nº|Letra|Carta|Astro): \S+ — (?:Nome(?: \(no livro\))?|Espírito|Sefirá): /, ''));
    if (item.length > 25 && nomes.some((n) => ` ${comeco} `.startsWith(` ${n.replace(/^lua em /, '')} `)) && !/^As leis|^O tempo/i.test(t.capitulo)) achados.push({ linha: item, colunas: COLUNAS.find(([rx]) => rx.test(t.capitulo))?.[1] });
  }
  const naipe = / de (Copas|Ouros|Paus|Espadas)$/.exec(p.titulo)?.[1];
  if (!achados.length && naipe) {
    const valor = { as: 'Ás', a: 'Ás', rei: 'Rei', rainha: 'Dama', dama: 'Dama', valete: 'Valete', 10: 'Dez', 9: 'Nove', 8: 'Oito', 7: 'Sete', 6: 'Seis', 5: 'Cinco', 4: 'Quatro', 3: 'Três', 2: 'Dois' }[plano(p.titulo.replace(/^.*: /, '').split(' de ')[0])];
    const linha = valor && trechos.filter((t) => t.secao === naipe).flatMap((t) => t.texto.split(/\s*•\s+/)).find((l) => l.startsWith(`${valor}:`));
    return linha || '';
  }
  const daLua = /^Lua em /.test(p.titulo);
  const melhor = achados.find((a) => (daLua ? a.colunas : !a.linha.includes(' | '))) || achados[0];
  if (!melhor) return '';
  if (!melhor.colunas) return melhor.linha.replace(/ \| /g, '; ');
  const depois = melhor.linha.replace(/^[^—]*— /, '');
  return daLua ? `Lua: ${depois.split(' | ')[1] || depois}` : emColunas(depois, melhor.colunas);
}
const emColunas = (t: string, nomes: string[]) => t.split(' | ').map((c, i) => `• ${nomes[i] ? `${nomes[i]}: ` : ''}${c.trim()}`).join(' ');

const FALA_DO_PRODUTO = /R\$|\bPDF\b|p[aá]ginas|tela O livro|cr[eé]ditos?/i;
const DIZ = 'ensina|ensinam|diz|dizem|mostra|avisa|alerta|lembra|conta|explica|revela|aponta|traz|marca|fala|afirma|chama|manda|pede|prescreve|recomenda|orienta|indica|garante|exige|impõe';
const FONTE = '(?:(?:o|este|esse|nosso) livro(?: da casa)?|a tradição|o itan|(?:o|esse|este) fundamento|a sabedoria de Ifá)';
/** "…, o livro ensina que você entra" → "…, você entra": a leitura é dele, e ele não a põe na boca do livro. */
const EM_NOME_DO_LIVRO = new RegExp(`(,?)\\s*(?<!\\p{L})(?:e\\s+|pois\\s+|porque\\s+)?${FONTE}\\s+(?:também\\s+|já\\s+|nos\\s+|te\\s+|lhe\\s+)?(?:${DIZ})\\s+que\\s+`, 'giu');
const CONFORME = new RegExp(`(?:,\\s*)?(?<!\\p{L})(?:segundo|conforme|de acordo com|pelo que (?:ensina|diz)|como (?:ensina|diz|está n))\\s*${FONTE},?\\s*`, 'giu');
const AINDA_ATRIBUI = new RegExp(`(?<!\\p{L})(?:(?:${DIZ})\\s+(?:\\p{L}+\\s+)?${FONTE}|${FONTE}[^.!?]{0,60}?(?<!\\p{L})(?:${DIZ})(?!\\p{L})|(?:n|d|pel)(?:o|esse|este) livro(?!\\p{L})|(?:o|do|no) refrão|tradição (?:chama|ensina|diz|manda)|preceito[^.!?]{0,30} do livro|no odù [^.!?]{2,40} a história)`, 'iu');
const COISA = /(?<!\p{L})(banhos?|velas?|ervas?|folhas?|canjica|mel|azeite|dend[eê]|pad[eê]s?|alguidar\p{L}*|oferendas?|incensos?|defuma\p{L}*|sal grosso|potes?|tigelas?|travessas?|mam[aã]o|fitas?|encruzilhada|pemba|cacha[cç]a|marafo|moedas|manjeric[aã]o|alecrim|arruda|guin[eé]|pano branco|copo|ta[cç]as?|farinha|eb[oó]s?|a[cç][uú]car|canela|charutos?|roupas? (?:clara|branca|escura)s?|fundamento|preceito)(?!\p{L})/iu;
const FAZER = /(?<!\p{L})(tom(e|ar)|fa(ça|zer)|prepar(e|ar)|acend(a|er)|cozinh(e|ar)|ferv(a|er)|macer(e|ar)|co(e|ar)|coloqu(e|em)|colocar|ponha|pôr|despach(e|ar)|enterr(e|ar)|amarr(e|ar)|regu(e|ar)|cubr(a|am)|cobrir|mistur(e|ar)|ofere(ça|cer)|deix(e|ar)|lev(e|ar)|jogu(e|ar)|derram(e|ar)|pass(e|ar)|us(e|ar)|cort(e|ar)|junt(e|ar)|devolv(a|er|e)|escorr(a|er)|mantenha|evite|vista|vestir|peg(ue|ar)|abra)(?!\p{L})/iu;
const PENDURADA = /^(ess[ae]s?|est[ae]s?|isso|depois|em seguida|ent[aã]o|durante|enquanto|ao terminar|por fim|quando terminar|os restos)\b/i;

/** Citação entre aspas vale se estiver no livro ou na boca de quem pergunta. */
const citacoesCertas = (frase: string, fontes: string) => [...frase.matchAll(/["“]([^"”]{12,})["”]/g)].every((m) => fontes.includes(plano(m[1])));
const temCitacao = (frase: string) => /["“][^"”]{12,}["”]/.test(frase);
/** Palavra em iorubá que o livro não trouxe para esta pergunta é invenção. */
const iorubaDeFora = (frase: string, fontes: string) => (frase.normalize('NFC').match(/[\p{L}\p{M}]*[ẹọṣẸỌṢ\u0300\u0301\u0323][\p{L}\p{M}]*/gu) || []).some((w) => plano(w).length > 2 && !` ${fontes} `.includes(` ${plano(w)} `));

const MIUDAS = new Set('para com sem que uma como qual quais meu minha voce quero queria preciso fazer faz ensina ensine livro cigano pablo exu maria padilha sobre fala fale tem ser esse essa isso dos das nos nas pela pelo mais muito'.split(' '));
const palavras = (t: string) => [...new Set(plano(t).split(' ').filter((w) => w.length > 3 && !MIUDAS.has(w)))];

/** A fala do oráculo sem receita, sem citação falsa e sem "o livro diz": isso é o site que escreve. */
export function limparFala(texto: string, livro: string, pergunta = '', estrito = false): string {
  const fontes = plano(`${livro} ${pergunta}`);
  /** O que ele afirma tem apoio nos trechos ou na pergunta? Metade das palavras de peso, pelo menos. */
  const temApoio = (frase: string, minimo = 4, parte = 0.5) => { const w = palavras(frase); return w.length < minimo || w.filter((x) => fontes.includes(x.slice(0, 5))).length / w.length >= parte; };
  const saida: string[] = [];
  for (const paragrafo of texto.split(/\n{2,}/)) {
    if (/\[\[/.test(paragrafo)) { saida.push(paragrafo); continue; }
    const frases = paragrafo.split('\n').flatMap((l, i) => [...(i ? ['\n'] : []), ...(l.match(/[^.!?…]*(?:[.!?…]+["”*)]*(?=\s|$)|$|[.!?…])\s*/g) || [l]).filter(Boolean)]);
    // O ponto dentro de "R$ 1.000" ou "nº 3." não fecha frase: junta o que ficou curto demais.
    const inteiras: string[] = [];
    for (const f of frases) { const a = inteiras[inteiras.length - 1]; if (a !== undefined && a !== '\n' && f !== '\n' && !/[.!?…]["”*)]*\s*$/.test(a)) inteiras[inteiras.length - 1] = a + f; else inteiras.push(f); }
    const boas: string[] = [];
    let caiu = false;
    // Duas instruções no mesmo parágrafo é receita: dali em diante ele sai inteiro.
    const passos = inteiras.map((f) => COISA.test(f) && FAZER.test(f));
    const corte = passos.filter(Boolean).length > 1 ? passos.indexOf(true) : Infinity;
    for (const [i, f] of inteiras.entries()) {
      if (f === '\n') { boas.push(f); continue; }
      let t = f;
      const citou = temCitacao(t) && citacoesCertas(t, fontes);
      if (!citou && !FALA_DO_PRODUTO.test(t)) {
        t = t.replace(EM_NOME_DO_LIVRO, (_, v: string) => (v ? ', ' : ' ')).replace(CONFORME, ' ');
        t = f.startsWith(' ') || boas.length ? t : t.trimStart();
        // "O livro ensina que você…" é leitura dele. Outra coisa posta na boca do livro só fica se estiver nos trechos.
        if (t.trim() !== f.trim() && !new RegExp(`(?:${DIZ})\\s+que\\s+(?:para\\s+)?você`, 'iu').test(f) && !temApoio(t, 1, 0.7)) { caiu = true; continue; }
        if (/^[\s,]*\p{Ll}/u.test(t) && /^[\s*]*\p{Lu}/u.test(f)) t = maiuscula(t.replace(/^[\s,]+/, ''));
      }
      const fora = i >= corte || (COISA.test(t) && FAZER.test(t)) || (temCitacao(t) && !citou) || (!citou && !FALA_DO_PRODUTO.test(t) && AINDA_ATRIBUI.test(t)) || iorubaDeFora(t, fontes) || (estrito && !FALA_DO_PRODUTO.test(t) && !temApoio(t)) || (caiu && PENDURADA.test(t.trim()));
      caiu = fora;
      if (!fora) boas.push(t);
    }
    saida.push(boas.join('').replace(/[ \t]{2,}/g, ' ').replace(/\n{2,}/g, '\n').trim());
  }
  // "Faça assim:" sem o que vinha depois não fica pendurado.
  return saida.filter(Boolean).filter((p, i, a) => !(/:\s*\**$/.test(p) && !(a[i + 1] && /^[-*\d]/.test(a[i + 1])))).join('\n\n');
}

const RESUMO = 130;
const numerada = (blocos: Bloco[]) => blocos.map((b, i) => `${i + 1}. ${b.titulo}: ${b.texto.slice(0, RESUMO)}`).join('\n');
/** O que se pode apontar: no jogo e na vida, só o que se faz; no ensino, tudo. */
const seFaz = (b: Bloco) => b.receita && b.titulo !== b.titulo.toUpperCase() && (/\bMaterial[.:]/.test(b.texto) || /ora[cç]|reza|prece/i.test(b.titulo) || (COISA.test(b.texto) && FAZER.test(b.texto)));
/** Banho é banho: se a pessoa disse o que quer e o livro tem, a lista só traz isso, e o que serve à finalidade dela vem primeiro. */
function doQuePediu(blocos: Bloco[], p: PedidoDaFala): Bloco[] {
  const tipos = tiposPedidos(p.pergunta);
  if (!tipos.length) return blocos;
  const servem = blocos.map((b) => ({ b, n: Math.max(...tipos.map((t) => quantoServe(p.pergunta!, t, rotulo(b), b.texto))) })).filter((x) => x.n).sort((a, b) => b.n - a.n).map((x) => x.b);
  return servem.length ? servem : blocos;
}
function paraEscolher(livro: string, p: PedidoDaFala): Bloco[] {
  if (doSite(p)) return [];
  const blocos = blocosDoLivro(livro);
  const usados = p.pecas?.length ? new Set(trechosDoLivro(livro).filter((t) => p.pecas!.some((x) => sobreAPeca([t], x))).map(tituloDo)) : new Set<string>();
  if (p.acolher && !tiposPedidos(p.pergunta).length && (p.modo === 'jogo' || p.modo === 'vida')) return blocos.filter((b) => /prece|ora[cç]|consol/i.test(b.titulo) && !/\bMaterial[.:]/.test(b.texto)).slice(0, 12);
  if (p.modo === 'jogo') return doQuePediu(blocos.filter((b) => (seFaz(b) || (b.titulo !== b.titulo.toUpperCase() && tiposPedidos(p.pergunta).some((t) => serveAoTipo(t, rotulo(b), '') === 2))) && !b.ebo && !usados.has(b.titulo) && b.texto.length <= (tiposPedidos(p.pergunta).length ? 4_500 : 2_500) && !/^O jogo de b|^Os ebós de odù$|^Preces? p[eo]l[oa]s? (?:mort|agoniz)/i.test(b.titulo)), p).slice(0, 12);
  const livres = blocos.filter((b) => !usados.has(b.titulo));
  return (p.modo === 'receita' ? doQuePediu(livres, p) : livres).slice(0, 60);
}

/** No meio do jogo ela pediu também o que fazer: isso não pode ficar sem resposta. */
const pediuReceita = (p: PedidoDaFala) => p.modo === 'jogo' && (tiposPedidos(p.pergunta).length > 0 || (!p.acolher && PEDE_RECEITA.test(plano(p.pergunta || ''))));

/** Vai no fim do pedido e vale acima de tudo: o que o site escreve e o que sobra para quem fala. */
export function moldeDaFala(livro: string, p: PedidoDaFala): string {
  const lista = paraEscolher(livro, p);
  const trechos = numerada(lista);
  if (p.modo === 'receita' && lista.length) return `

NESTA RESPOSTA VOCÊ NÃO ESCREVE TEXTO (isto vale acima de qualquer outra regra desta conversa)
O site escreve a resposta inteira com as palavras do livro. Você só escolhe, pelo número, de um a quatro trechos que servem ao que a pessoa pediu: a finalidade tem que ser a dela, e o pedido também (banho é banho, reza é reza). Se ela não disse para quê é, escolha finalidades diferentes. Responda SOMENTE com esta linha, trocando os números:
[[LIVRO 1, 2]]
Se nenhum serve, responda [[LIVRO 0]] e, em duas frases, diga com franqueza que não achou isso e em que parte do livro o assunto fica.
TRECHOS:
${trechos}`;
  const regras = `- NÃO escreva "o livro ensina", "o livro diz", "o livro manda", "a tradição diz", nem conte história, refrão ou citação do livro: tudo o que é do livro quem escreve é o site, copiado palavra por palavra, junto da sua fala.
- NÃO passe banho, vela, oferenda, erva, ebó, reza nem nenhuma receita, nem um pedaço, nem de cabeça. ${lista.length ? 'Se um trecho da lista servir, aponte o número, e o site escreve a receita inteira.' : 'Nesta resposta não vai receita.'}
- NÃO use palavra em iorubá que não seja o nome do que saiu ou do que a pessoa citou.
- Não se contradiga: decida o que você aconselha e mantenha do começo ao fim.`;
  if (p.modo === 'ensino' && lista.length) return `

O QUE O SITE ESCREVE E VOCÊ NÃO (isto vale acima de qualquer outra regra desta conversa)
Quem ensina é o livro, com as palavras dele. Você escreve no máximo três frases curtas, respondendo ao que ela perguntou e ligando isso à vida dela, e aponta os trechos.
${regras}
- Na última linha, sozinha, aponte de um a cinco trechos que respondem à pergunta, na ordem em que devem ser lidos: [[LIVRO 1, 2]]. Deixe de fora o que não é do assunto.
TRECHOS:
${trechos}`;
  return `

O QUE O SITE ESCREVE E VOCÊ NÃO (isto vale acima de qualquer outra regra desta conversa)
${p.modo === 'jogo' ? 'O site põe, logo abaixo da sua fala, o que o livro diz de cada coisa que saiu. A sua fala é a leitura: o que isso responde à pergunta dela. Cite pelo nome tudo o que saiu, use só o sentido que está nos trechos, diga o lado bom e o difícil, junte tudo e dê a resposta clara.' : 'A sua fala é a leitura da vida dela: responda na primeira frase, com posição clara, e leia o que ela contou.'}
${regras}
${lista.length ? `${pediuReceita(p) ? '- Ela pediu o que fazer. Na última linha, sozinha, aponte o trecho que serve ao que ela pediu e à finalidade dela, assim: [[LIVRO 1]]. Se pediu mais de uma coisa, aponte um de cada: [[LIVRO 1, 2]].' : '- Na última linha, sozinha, aponte UM trecho que sirva ao caso dela, assim: [[LIVRO 1]]. Se nenhum serve mesmo, escreva [[LIVRO 0]].'}
TRECHOS:
${trechos}` : ''}`;
}

/** Preço, crédito, conta: quem responde é ele; trecho do livro aí não tem lugar. */
const DO_SITE = /\b(quanto (custa|e|sai)|preco|creditos?|comprar?|pagamento|pagar|pix|planos?|recarga|senha|cadastro|minha conta|suporte|reembolso|estorno|aplicativo|site)\b/;
const doSite = (p: PedidoDaFala) => !p.pecas?.length && DO_SITE.test(plano(p.pergunta || ''));
const NADA = 'Não achei no livro um trecho que responda isso do jeito que você perguntou. Escreva de novo com o assunto e o nome da coisa (o orixá, a carta, o trabalho, para que você quer), e eu abro a parte certa.';

/** A fala dele, limpa, com o que é do livro escrito pelo site. */
export function montarFala(texto: string, livro: string, p: PedidoDaFala): string {
  const lista = paraEscolher(livro, p);
  const marca = /\[\[?\s*LIVROS?([^\]\n]*)/i.exec(texto)?.[1];
  const numeros = [...new Set([...(marca || '').matchAll(/\d+/g)].map((m) => Number(m[0])))];
  let escolhidos = numeros.map((n) => lista[n - 1]).filter(Boolean).slice(0, p.modo === 'receita' ? 4 : p.modo === 'ensino' ? 5 : Math.max(1, tiposPedidos(p.pergunta).length));
  if (p.ebos?.length) escolhidos = p.ebos.map((n) => blocosDoLivro(livro).find((b) => b.ebo === n)).filter((b): b is Bloco => Boolean(b));
  // Não apontou nada: o que mais tem a ver com a pergunta. Quem disse "nenhum serve" é respeitado.
  const daPergunta = palavras(p.pergunta || '');
  const nota = (b: Bloco) => { const t = ` ${plano(b.titulo)} `; const x = plano(b.texto); return daPergunta.reduce((s, w) => s + (t.includes(w.slice(0, 6)) ? 3 : x.includes(w.slice(0, 6)) ? 1 : 0), 0); };
  if (!escolhidos.length && !numeros.includes(0)) {
    const ordem = [...lista].map((b) => ({ b, n: nota(b) })).sort((a, b) => b.n - a.n);
    escolhidos = p.modo === 'receita' ? ordem.filter((x) => x.b.receita && (x.n > 0 || !ordem[0].n)).slice(0, 2).map((x) => x.b) : p.modo === 'ensino' ? lista.slice(0, 3) : [];
  }
  // Pediu banho e reza: vai um de cada, mesmo que ele só tenha apontado um, ou nenhum.
  const tipos = p.ebos?.length || doSite(p) || (p.modo !== 'jogo' && p.modo !== 'receita') ? [] : tiposPedidos(p.pergunta);
  if (p.modo === 'jogo' && pediuReceita(p) && !tipos.length && !escolhidos.length && lista[0]) escolhidos = [lista[0]];
  for (const t of tipos) {
    if (escolhidos.some((b) => serveAoTipo(t, rotulo(b), b.texto))) continue;
    const falta = lista.map((b) => ({ b, n: quantoServe(p.pergunta!, t, rotulo(b), b.texto) })).filter((x) => x.n).sort((a, b) => b.n - a.n)[0]?.b;
    if (falta) escolhidos.push(falta);
  }
  const semEste = tipos.filter((t) => !escolhidos.some((b) => serveAoTipo(t, rotulo(b), b.texto)));
  // Tem o tipo, mas nenhum com a finalidade dela: o site avisa em vez de fingir que serve.
  const deOutroFim = tipos.filter((t) => !semEste.includes(t) && !escolhidos.some((b) => serveAoTipo(t, rotulo(b), b.texto) && serveAoAssunto(p.pergunta!, t, rotulo(b), b.texto)));
  const perto = deOutroFim.length ? `Procurei no livro e não achei ${deOutroFim.map(nomeDoTipo).join(' nem ')} só para isso. O mais perto que ele traz é o que está abaixo.` : '';
  const naoTem = semEste.length ? `Procurei no livro e não achei ${semEste.map(nomeDoTipo).join(' nem ')} para isso.${escolhidos.length ? ' O que ele traz para o seu caso está abaixo, inteiro.' : ''}` : perto;
  let usado = 0;
  const cabem = escolhidos.filter((b, i) => (usado += b.texto.length) <= TAMANHO || i === 0);
  const sobram = escolhidos.filter((b) => !cabem.includes(b));

  const semMarca = texto.replace(/^.*\[\[[^\n]*$/gm, '').replace(p.frase || '\u0000', '').trim();
  const limpa = p.ebos?.length || (p.modo === 'receita' && cabem.length) ? '' : limparFala(semMarca, livro, `${p.pergunta || ''} ${(p.pecas || []).map((x) => `${x.titulo} ${x.nomes.join(' ')}`).join(' ')}`, (p.modo === 'ensino' || p.modo === 'receita') && !doSite(p));
  // A pergunta que fecha a fala continua sendo a última linha.
  const fim = /(?:^|(?<=[.!…”"*]\s*))[^.!?…\n]*\?["”*]*\s*$/.exec(limpa);
  const corpo = fim && limpa.slice(0, fim.index).trim() ? limpa.slice(0, fim.index).trim() : limpa;
  const pergunta = corpo !== limpa && fim ? fim[0].trim() : '';

  const trechos = p.pecas?.length ? trechosDoLivro(livro) : [];
  const daMesa = (p.pecas || []).map((x) => ({ x, t: sobreAPeca(trechos, x) })).filter(({ t }) => t);
  const avisos = avisosDe(cabem.map((b) => `${b.titulo}. ${b.texto}`));
  // No jogo, primeiro o que saiu; em quem pediu receita ou ensino, primeiro o que pediu.
  const mesaEscrita = daMesa.length ? `**O que saiu, com as palavras do livro**\n\n${daMesa.map(({ x, t }) => `**${x.titulo.replace(/^Carta: /, '')}**\n${naTela(t)}`).join('\n\n')}` : '';
  const doLivro = [...cabem.map(escreverBloco), cabem.some((b) => b.ebo) ? cuidadosDoEbo(livro) : '', avisos.length ? `**Cuidado:** ${avisos.join(' ')}` : ''];
  return [
    p.frase || '',
    corpo || (cabem.length || daMesa.length || pergunta || p.ebos?.length ? '' : NADA),
    ...(p.modo === 'receita' || p.modo === 'ensino' ? [naoTem, ...doLivro, mesaEscrita] : [mesaEscrita, naoTem, ...doLivro]),
    sobram.length ? `**O livro traz ainda:** ${sobram.map((b) => b.titulo).join('; ')}. Para receber um deles inteiro, escreva o nome.` : '',
    p.oferta || '',
    p.oferta ? '' : pergunta,
  ].filter(Boolean).join('\n\n');
}

/** Pediu banho no jogo de Ifá e o capítulo do odù não traz banho: o site busca no resto do livro e diz que veio de lá. */
export function completarPedido(texto: string, livro: string, odu: string, pergunta = '', oferta = ''): string {
  const escritos = [...texto.matchAll(/^- \*\*([^*]+):\*\* (.+)$/gm)].filter((m) => texto.lastIndexOf('\n**Os trabalhos de ', m.index) >= 0);
  const faltam = tiposPedidos(pergunta).filter((t) => !escritos.some((m) => serveAoTipo(t, m[1], m[2])));
  if (!faltam.length) return texto;
  const blocos = blocosDoLivro(livro).filter((b) => !b.ebo && b.texto.length <= 4_000 && !texto.includes(naTela(b.texto)));
  const dele = (b: Bloco) => b.titulo.includes(odu);
  const trabalhos = trabalhosDoCapitulo(livro, odu).map((x): Bloco => ({ titulo: `${x.titulo.replace(/:$/, '')}: ${odu}`, texto: x.texto, receita: true }));
  const achados = faltam.flatMap((t) => {
    const doCapitulo = t === 'reza' ? blocos.find((b) => dele(b) && serveAoTipo(t, rotulo(b), '') === 2) : trabalhos.find((b) => serveAoTipo(t, rotulo(b), b.texto));
    if (doCapitulo) return [{ t, b: doCapitulo }];
    const melhor = blocos.filter((b) => !dele(b)).map((b) => ({ b, n: quantoServe(pergunta, t, rotulo(b), b.texto) })).filter((x) => x.n).sort((a, b) => b.n - a.n)[0];
    return melhor ? [{ t, b: melhor.b }] : [];
  });
  if (!achados.length) return texto;
  const deFora = achados.filter((x) => !dele(x.b)).map((x) => nomeDoTipo(x.t));
  const avisos = avisosDe(achados.map(({ b }) => `${b.titulo}. ${b.texto}`)).filter((a) => !texto.includes(a));
  const mais = [
    deFora.length ? `Nos trabalhos do capítulo de ${odu} não vem ${deFora.join(' nem ')}. Em outra parte, o livro traz:` : '',
    ...achados.map(({ b }) => escreverBloco(b)),
    avisos.length ? `**Cuidado:** ${avisos.join(' ')}` : '',
  ].filter(Boolean).join('\n\n');
  return oferta && texto.endsWith(oferta) ? `${texto.slice(0, -oferta.length)}${mais}\n\n${oferta}` : `${texto}\n\n${mais}`;
}
