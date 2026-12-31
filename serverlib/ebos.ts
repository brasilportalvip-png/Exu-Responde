/** Pediu os ebós de um odù: a lista sai inteira, e "para que serve" vem com as palavras do livro. */
import { numerosDoOdu } from './services/bookSubjects.js';

// Coluna do PDF que se misturou com a do lado: nesses, não dá para copiar a finalidade do trecho.
const FINALIDADE_MISTURADA = /\b(um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|\d+)\s+(gal(o|inha)|pombo|pre[aá]|frang|pint|peix|coco|velas?\b|ovos?\b|obi|pedaç|prato|folha|cabr|bode|carneir|akuk|quiab|pano|garraf|pena|cabaç|alguid|inhame|bol|filhote|pomada|galho)|\((de|a|um|indicad)\b|água de|saquinho|caderno|dando-lhe|andar sempre|pessoa sente|com uma língua|com o igbá|mata;|(^|\s)(para|por|de|um|uma|o|a|e|com|da|do|no|na|em)$/i;

/** Os que o PDF misturou, ditos em poucas palavras. */
const FINALIDADE_ACERTADA: Record<number, string> = {
  12: 'para o homem não trair a mulher', 44: 'afastar a morte de cima de alguém', 45: 'segurança deste odù', 46: 'troca, para enganar a morte',
  49: 'destruir um inimigo de feitiço (o livro registra só pelo nome)', 51: 'afastar Ikú (a morte) de casa', 53: 'tirar osogbo ikú (a ameaça de morte)', 92: 'resolver problemas com Ogum',
  109: 'segurança para a saúde', 129: 'despachar negatividade com Oxum', 134: 'unir e liderar um grupo', 152: 'amuleto de defesa atrás da porta',
  240: 'para a mulher com a praga de abiku', 245: 'alcançar uma graça de um Egum', 249: 'evitar uma ação judicial', 256: 'conseguir comprar uma casa',
  299: 'reavivar o desejo de um homem', 318: 'vencer uma guerra com Xangô', 327: 'para a mulher amarrar um homem (o livro registra só pelo nome)', 341: 'alcançar uma graça com Obatalá',
  348: 'tirar feitiço e maldições', 364: 'ter a proteção das Iyami', 461: 'segredo deste odù para alcançar uma graça', 476: 'despachar negatividade',
  517: 'livrar-se de olho-grande e inveja', 549: 'tirar praga ou maldição', 553: 'livrar-se de uma doença', 557: 'alcançar uma graça com Obatalá',
  559: 'livrar-se da perseguição de um Egum', 585: 'defender a casa das ajés', 630: 'tirar alguém de dentro de casa', 665: 'para a pessoa segurar a língua', 666: 'para a mulher que perde a gravidez ter filhos',
};

/** Uma linha dos 666: para que serve e o que se faz. Onde o PDF misturou as colunas, a linha vai inteira, sem repartir. */
export function partesDoEbo(n: number, linha: string): { serve: string; faz: string; /** A finalidade é resumo nosso, não a letra do livro. */ resumo?: true } {
  const m = /^([^|]{3,110}?) \| /.exec(linha);
  if (m && !FINALIDADE_MISTURADA.test(m[1].trim())) return { serve: m[1].trim(), faz: linha.slice(m[0].length) };
  return { serve: FINALIDADE_ACERTADA[n] || '', faz: linha.replace(/ \| /g, ' '), ...(FINALIDADE_ACERTADA[n] ? { resumo: true as const } : {}) };
}

/** O que os trechos dos 666 ebós dizem que cada um faz, pelo número. */
export function finalidadesDoLivro(livro: string): Map<number, string> {
  const achadas = new Map<number, string>();
  for (const trecho of livro.split('\n').filter((l) => /\d+º Odu/.test(l))) {
    for (const m of trecho.matchAll(/(?<!\d)(\d{1,3})(?: \([^)|]{1,30}\))? — ([^|]{3,90}?) \|/g)) if (!FINALIDADE_MISTURADA.test(m[2].trim())) achadas.set(Number(m[1]), m[2].trim().replace(/^eb[oó] (em|de) .*? (para .+)$/i, '$2'));
  }
  return achadas;
}

const ASSUNTO = /\b(amor|casa(mento|r|l)?|marido|mulher|homem|separa\w*|dinheiro|financ\w*|prosper\w*|riqueza|emprego|saude|doen\w*|justica|processo|viage\w*|viajar|filhos?|engravid\w*|inimig\w*|olho|inveja|feitico|amarra\w*|eguns?|sorte|memoria|protecao|caminhos?)\b/;
/** Pediu os ebós do odù sem dizer para quê: quer todos. Se disse, valem os daquele assunto. */
export const querTodosOsEbos = (pergunta: string) => {
  const f = pergunta.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /\bebos?\b/.test(f) && !ASSUNTO.test(f);
};

const LINHA_DE_EBO = /^\s*(?:[*•-]\s+)?\**\s*eb[oó]\s*(\d{1,3})\b/i;
const maiuscula = (t: string) => t.replace(/^(["“']?)(\p{L})/u, (_, a: string, l: string) => a + l.toUpperCase());

/** Os ebós do odù que a resposta não citou entram na lista "O livro traz ainda", na ordem do livro. */
export function completarEbos(texto: string, livro: string, abertos: number): string {
  const ditos = new Set<number>();
  for (const m of texto.matchAll(/eb[oó]s?\s*(?:n[º°o.]{1,2}\s*)?((?:\d{1,3}(?:\s*(?:,|e|\/)\s*)?)+)/gi)) for (const n of m[1].match(/\d+/g) || []) ditos.add(Number(n));
  const finalidades = finalidadesDoLivro(livro);
  const faltam = numerosDoOdu(abertos).filter((n) => !ditos.has(n)).map((n) => {
    const serve = FINALIDADE_ACERTADA[n] || finalidades.get(n);
    return `- Ebó ${n}${serve ? `: ${maiuscula(serve.replace(/[.;]$/, ''))}.` : ''}`;
  });
  if (!faltam.length) return texto;
  const linhas = texto.split('\n');
  const titulo = linhas.findIndex((l) => /o livro traz ainda/i.test(l));
  if (titulo >= 0) {
    let fim = titulo + 1;
    for (let i = titulo + 1; i < linhas.length && (!linhas[i].trim() || LINHA_DE_EBO.test(linhas[i])); i++) if (linhas[i].trim()) fim = i + 1;
    const lista = [...linhas.slice(titulo + 1, fim).filter((l) => l.trim()), ...faltam].sort((a, b) => Number(LINHA_DE_EBO.exec(a)![1]) - Number(LINHA_DE_EBO.exec(b)![1]));
    return [...linhas.slice(0, titulo + 1), ...lista, ...(linhas[fim]?.trim() ? [''] : []), ...linhas.slice(fim)].join('\n');
  }
  // Sem a lista, ela entra antes da pergunta que fecha a resposta.
  const paragrafos = texto.trimEnd().split(/\n{2,}/);
  const fecho = paragrafos.length > 1 && /\?\s*\**\s*$/.test(paragrafos[paragrafos.length - 1]) ? paragrafos.pop() : undefined;
  return [...paragrafos, `**O livro traz ainda**\n${faltam.join('\n')}`, ...(fecho ? [fecho] : [])].join('\n\n');
}
