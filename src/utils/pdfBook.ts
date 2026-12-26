/**
 * Transforma as linhas lidas de um PDF em texto com capítulos, seções, tabelas e
 * marcadores [Página N], pronto para o Cérebro. Sem dependência do navegador.
 */
export interface PdfSegment { x: number; end: number; text: string }
export interface PdfLine { y: number; size: number; segments: PdfSegment[] }
export interface PdfPage { height: number; lines: PdfLine[] }
export interface PdfPart { heading: string; content: string; headings: string[] }
export interface PdfBook { parts: PdfPart[]; opening: string; totalPages: number; pagesWithoutText: number }

export interface PdfRawItem { str: string; transform: number[]; width: number }

/** Junta os pedaços soltos de texto em linhas, separando trechos distantes (colunas). */
export function itemsToLines(items: PdfRawItem[], height: number): PdfLine[] {
  const rows: Array<{ y: number; items: Array<PdfRawItem & { size: number }> }> = [];
  const sorted = items
    .filter((it) => it.str.trim())
    .map((it) => ({ ...it, size: Math.hypot(it.transform[2], it.transform[3]) || 10 }))
    .sort((a, b) => b.transform[5] - a.transform[5]);
  for (const it of sorted) {
    const y = height - it.transform[5];
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - y) <= it.size * 0.35) last.items.push(it);
    else rows.push({ y, items: [it] });
  }
  return rows.map(({ y, items: row }) => {
    row.sort((a, b) => a.transform[4] - b.transform[4]);
    const segments: PdfSegment[] = [];
    for (const it of row) {
      const x = it.transform[4];
      const last = segments[segments.length - 1];
      const gap = last ? x - last.end : Infinity;
      if (last && gap < it.size * 1.3) {
        last.text += (gap > it.size * 0.12 || /\s$/.test(last.text) || /^\s/.test(it.str) ? ' ' : '') + it.str.trim();
        last.end = x + it.width;
      } else {
        segments.push({ x, end: x + it.width, text: it.str.trim() });
      }
    }
    const main = row.reduce((a, b) => (b.str.length > a.str.length ? b : a));
    return { y, size: main.size, segments };
  });
}

type Block = { kind: 'page' | 'h1' | 'h2' | 'text' | 'row'; text: string; major?: boolean };

const PART_MAX_BYTES = 1_800_000;
const lineText = (l: PdfLine) => l.segments.map((s) => s.text).join(' ').replace(/\s+/g, ' ').trim();
const byteLen = (t: string) => new TextEncoder().encode(t).length;
const isTocLine = (t: string) => /(?:\.\s?){4,}\s*(?:\d{1,5}|[ivxlc]+)?$/i.test(t);
const isMajorPart = (t: string) => /^(parte|livro|volume|tomo)\s+([ivxlc]+|\d+|primeir[oa]|segund[oa]|terceir[oa])\b/i.test(t);

function mode(values: Map<number, number>): number {
  let best = 0;
  let count = -1;
  for (const [v, c] of values) if (c > count) { best = v; count = c; }
  return best;
}
const inc = <K>(m: Map<K, number>, k: K, n = 1) => m.set(k, (m.get(k) || 0) + n);

type JoinLines = (before: string, after: string) => string;

/**
 * Junta palavras partidas no fim da linha. Usa o próprio livro como dicionário
 * para saber se o hífen faz parte da palavra ("livre-arbítrio") ou é só quebra ("cami-nho").
 */
function makeJoiner(pages: PdfPage[]): JoinLines {
  const words = new Map<string, number>();
  for (const p of pages) for (const l of p.lines) for (const w of lineText(l).toLowerCase().match(/[\p{L}\p{M}’'-]+/gu) || []) inc(words, w);
  return (before, after) => {
    const head = /([\p{L}\p{M}’'-]*\p{L}\p{M}*)-$/u.exec(before);
    const tail = /^\p{Ll}[\p{L}\p{M}’'-]*/u.exec(after);
    if (!head || !tail) return `${before} ${after}`;
    const a = head[1].toLowerCase();
    const z = tail[0].toLowerCase();
    const keep = (words.get(`${a}-${z}`) || 0) > (words.get(a + z) || 0);
    return (keep ? before : before.slice(0, -1)) + after;
  };
}

/** Colunas de tabela: posições onde vários trechos separados começam na mesma página. */
function findColumns(lines: PdfLine[]): number[] {
  const starts = new Map<number, number>();
  for (const l of lines) {
    l.segments.forEach((s, i) => {
      const left = l.segments[0].x;
      if (i > 0 && s.x - left >= 40) inc(starts, Math.round(s.x / 3));
    });
  }
  const found: number[] = [];
  for (const [k] of [...starts].sort((a, b) => b[1] - a[1])) {
    const total = (starts.get(k - 1) || 0) + (starts.get(k) || 0) + (starts.get(k + 1) || 0);
    if (total >= 3 && !found.some((x) => Math.abs(x - k * 3) < 20)) found.push(k * 3);
  }
  return found.sort((a, b) => a - b);
}

function tableRows(lines: PdfLine[], cols: number[], join: JoinLines): string[] {
  const colOf = (x: number) => cols.reduce((k, c, i) => (x >= c - 5 ? i + 1 : k), 0);
  // Em dicionários ("água", "fogo") a minúscula começa linha nova; nos outros, continua a anterior.
  const firsts = lines.filter((l) => colOf(l.segments[0].x) === 0).map((l) => l.segments[0].text);
  const lowerMeansWrap = firsts.filter((t) => /^\p{Ll}/u.test(t)).length < firsts.length * 0.4;
  const rows: string[][] = [];
  let lastFirst = '';
  for (const l of lines) {
    const cells: string[] = Array(cols.length + 1).fill('');
    for (const s of l.segments) cells[colOf(s.x)] = `${cells[colOf(s.x)]} ${s.text}`.trim();
    const wraps = Boolean(lastFirst && cells[0]) && (/[,(/-]$/.test(lastFirst) || (lowerMeansWrap && /^\p{Ll}/u.test(cells[0])) || cells.slice(1).every((c) => !c));
    if (rows.length === 0 || (cells[0] && !wraps)) rows.push(cells);
    else rows[rows.length - 1] = rows[rows.length - 1].map((c, i) => (c && cells[i] ? join(c, cells[i]) : c || cells[i]));
    lastFirst = cells[0];
  }
  return rows.map(([first, ...rest]) => [first, rest.filter(Boolean).join(' | ')].filter(Boolean).join(' — '));
}

function pageBlocks(lines: PdfLine[], body: number, join: JoinLines): Block[] {
  const out: Block[] = [];
  let prev: { y: number; size: number } | null = null;

  const pushFlow = (l: PdfLine) => {
    const text = lineText(l);
    const letters = (text.match(/\p{L}/gu) || []).length;
    const heading = letters >= 3 && text.length <= 200 && l.size >= body * 1.08;
    const kind: Block['kind'] = !heading ? 'text' : l.size >= body * 1.25 ? 'h1' : 'h2';
    const gap = prev ? l.y - prev.y : Infinity;
    const last = out[out.length - 1];
    const sameSize = Boolean(prev) && Math.abs(prev!.size - l.size) < 0.6;
    if (last && last.kind === kind && sameSize && gap < l.size * (heading ? 1.6 : 1.55) && !/^([•●▪◦*–—-]|\d{1,3}[.)])\s/.test(text)) {
      last.text = join(last.text, text);
    } else {
      out.push({ kind, text, major: heading && l.size >= body * 1.5 });
    }
    prev = { y: l.y, size: l.size };
  };

  const cols = findColumns(lines);
  const hits = (l: PdfLine) => l.segments.some((s) => cols.some((c) => Math.abs(s.x - c) <= 5));

  // Página em duas colunas de texto corrido: lê a esquerda inteira e depois a direita.
  if (cols.length === 1 && lines.length >= 8) {
    const both = lines.filter((l) => l.segments.length > 1 && hits(l)).length;
    const wide = lines.filter((l) => l.segments[0].end - l.segments[0].x > body * 14).length;
    if (both >= lines.length * 0.6 && wide >= lines.length * 0.6) {
      for (const side of [0, 1]) {
        prev = null;
        for (const l of lines) {
          const segments = l.segments.filter((s) => (s.x >= cols[0] - 5 ? 1 : 0) === side);
          if (segments.length) pushFlow({ ...l, segments });
        }
      }
      return out;
    }
  }

  for (let i = 0; i < lines.length; ) {
    if (!cols.length || !hits(lines[i]) || lines[i].segments.length < 2) { pushFlow(lines[i]); i++; continue; }
    let end = i;
    for (let j = i; j < lines.length; j++) {
      const near = j === i || lines[j].y - lines[j - 1].y < body * 2.4;
      if (!near || lines[j].size >= body * 1.08) break;
      if (hits(lines[j])) end = j;
      else if (j - end > 2) break;
    }
    // Uma linha solta com espaço grande não é tabela.
    if (end - i < 2) { pushFlow(lines[i]); i++; continue; }
    for (const text of tableRows(lines.slice(i, end + 1), cols, join)) out.push({ kind: 'row', text });
    prev = null;
    i = end + 1;
  }
  return out;
}

export function buildPdfBook(pages: PdfPage[]): PdfBook {
  const sizes = new Map<number, number>();
  const edges = new Map<string, number>();
  const offsets = new Map<number, number>();
  const isEdge = (p: PdfPage, l: PdfLine) => l.y < p.height * 0.08 || l.y > p.height * 0.92;
  const edgeKey = (l: PdfLine) => lineText(l).replace(/\d+/g, '#');

  pages.forEach((p, i) => {
    for (const l of p.lines) {
      const text = lineText(l);
      inc(sizes, Math.round(l.size * 10) / 10, text.length);
      if (!isEdge(p, l)) continue;
      inc(edges, edgeKey(l));
      const n = /^\W*(\d{1,5})\W*$/.exec(text);
      if (n) inc(offsets, i + 1 - Number(n[1]));
    }
  });
  const body = mode(sizes) || 10;
  const offset = offsets.size ? mode(offsets) : 0;
  // Usa o número impresso só quando ele é coerente na maior parte do livro.
  const printed = (offsets.get(offset) || 0) >= pages.length * 0.4 ? offset : 0;
  const repeated = Math.max(3, pages.length * 0.03);

  const join = makeJoiner(pages);
  const blocks: Block[] = [];
  let pagesWithoutText = 0;
  pages.forEach((p, i) => {
    let lines = p.lines.filter((l) => lineText(l) && !(isEdge(p, l) && ((edges.get(edgeKey(l)) || 0) >= repeated || /^\W*\d{1,5}\W*$/.test(lineText(l)))));
    if (lines.reduce((n, l) => n + lineText(l).length, 0) < 15) { pagesWithoutText++; }
    const toc = lines.filter((l) => isTocLine(lineText(l))).length;
    if (toc >= 5 && toc >= lines.length * 0.3) return; // sumário só atrapalha a busca
    lines = lines.filter((l) => !isTocLine(lineText(l)));
    const number = i + 1 - printed;
    if (number > 0) blocks.push({ kind: 'page', text: String(number) });
    blocks.push(...pageBlocks(lines, body, join));
  });

  const render = (b: Block) => (b.kind === 'page' ? `[Página ${b.text}]` : b.kind === 'h1' ? `# ${b.text}` : b.kind === 'h2' ? `## ${b.text}` : b.text);
  const parts: PdfPart[] = [];
  let cur: string[] = [];
  let size = 0;
  let heading = '';
  let headings: string[] = [];
  let page = '';
  const close = () => {
    if (cur.some((t) => !t.startsWith('[Página '))) parts.push({ heading, headings, content: cur.join('\n\n') });
    cur = page ? [page] : [];
    size = 0;
    headings = [];
  };
  for (const b of blocks) {
    if (b.kind === 'page') page = render(b);
    const major = Boolean(b.major) && isMajorPart(b.text);
    if (major) { close(); heading = b.text; }
    else if (size > PART_MAX_BYTES && (b.kind === 'h1' || size > PART_MAX_BYTES * 1.2)) close();
    if (b.kind === 'h1') headings.push(b.text);
    const text = render(b);
    cur.push(text);
    size += byteLen(text) + 2;
  }
  close();
  // Capa solta não vira obra: entra no começo da parte seguinte.
  if (parts.length > 1 && !parts[0].heading && parts[0].content.length < 400) {
    parts[1].content = `${parts[0].content}\n\n${parts[1].content}`;
    parts.shift();
  }

  const opening = pages.slice(0, 12).flatMap((p) => p.lines.map(lineText)).filter((t) => t && !isTocLine(t)).join('\n').slice(0, 6000);
  return { parts, opening, totalPages: pages.length, pagesWithoutText };
}

/** Nome de cada pedaço: "Livro — Parte I — Ifá (1 de 2)". */
export function partTitles(title: string, parts: PdfPart[]): string[] {
  const total = new Map<string, number>();
  parts.forEach((p) => inc(total, p.heading));
  const seen = new Map<string, number>();
  return parts.map((p) => {
    inc(seen, p.heading);
    const base = p.heading ? `${title} — ${p.heading}` : title;
    const n = total.get(p.heading)!;
    const suffix = n > 1 ? ` (${seen.get(p.heading)} de ${n})` : '';
    return base.slice(0, 200 - suffix.length) + suffix;
  });
}
