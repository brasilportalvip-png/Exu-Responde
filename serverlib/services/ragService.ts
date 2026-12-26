import crypto from 'crypto';
import {
  RELIGIOUS_AREAS,
  type ReligiousArea,
  type RagBookRecord,
  type RagChunk,
  type RagConceptGraph,
  type RagCrossReference,
  type RagAuditReport,
  type RagOcrWarning,
  type RagSearchHit,
  type RagDeepQueryResponse,
  type RagExportBundle,
  type RagSourceKind,
  type RagBookStatus,
} from '../../src/types/rag.js';
import { getGeminiClient } from './geminiService.js';
import { logger } from './logger.js';
import {
  storeDeleteChunks,
  storeLoadAudit,
  storeLoadCatalog,
  storeLoadChunks,
  storeLoadGraph,
  storeSaveAudit,
  storeSaveCatalog,
  storeSaveChunks,
  storeSaveGraph,
} from './ragStore.js';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{3,80}$/;

const STOPWORDS_PT = new Set([
  'a', 'as', 'o', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'com', 'sem', 'sob', 'sobre', 'entre',
  'ate', 'apos', 'e', 'ou', 'mas', 'que', 'se', 'como', 'quando', 'onde', 'porque',
  'qual', 'quais', 'quem', 'foi', 'sao', 'ser', 'esta', 'estao', 'este', 'esta', 'isso',
  'isto', 'aquele', 'aquela', 'ele', 'ela', 'eles', 'elas', 'eu', 'tu', 'nos', 'vos',
  'meu', 'minha', 'seu', 'sua', 'teu', 'tua', 'nao', 'sim', 'mais', 'menos', 'muito',
  'muita', 'pouco', 'tambem', 'ja', 'ainda', 'ao', 'aos', 'pelo', 'pela', 'pelos',
  'pelas', 'num', 'numa', 'duma', 'dum', 'foi', 'era', 'tem', 'ter', 'pode', 'podem',
  'há', 'ha', 'todo', 'toda', 'todos', 'todas', 'mesmo', 'mesma', 'bem', 'mal', 'so',
]);

const KNOWN_CONCEPTS = [
  'deus', 'divindade', 'orixa', 'orixas', 'exu', 'pombagira', 'ze pelintra', 'malandragem',
  'encruzilhada', 'caridade', 'reencarnacao', 'karma', 'dharma', 'nirvana', 'samsara',
  'fe', 'salvacao', 'graca', 'pecado', 'redencao', 'ressurreicao', 'trindade', 'torah',
  'alcorao', 'tawhid', 'sharia', 'mediumnidade', 'perispirito', 'evolucao', 'justica',
  'ancestralidade', 'axe', 'odu', 'buzios', 'tarot', 'cabala', 'sephirah', 'arquetipo',
  'ritual', 'sacramento', 'oracao', 'meditacao', 'iluminacao', 'alquimia', 'hermetismo',
  'etica', 'moral', 'livre arbitrio', 'alma', 'espirito', 'imortalidade', 'criacao',
  'apocalipse', 'profecia', 'exilio', 'alianca', 'compaixao', 'sabedoria', 'verdade',
];

const KNOWN_SYMBOLS = [
  'cruz', 'estrela', 'vela', 'fogo', 'agua', 'terra', 'ar', 'sangue', 'vinho', 'pao',
  'rosa', 'espelho', 'punhal', 'navalha', 'chapeu', 'charuto', 'cachimbo', 'moeda',
  'baralho', 'dado', 'concha', 'buzio', 'guia', 'quartinha', 'lotus', 'serpente',
  'coroa', 'chave', 'lua', 'sol', 'arvore', 'montanha', 'rio', 'mar', 'templo', 'altar',
  'incenso', 'defumador', 'calice', 'espada', 'balanca', 'pomba', 'cordeiro', 'crescente',
];

const KNOWN_PLACES = [
  'jerusalem', 'meca', 'medina', 'roma', 'vaticano', 'lapa', 'rio de janeiro', 'bahia',
  'salvador', 'africa', 'ioruba', 'nigeria', 'egito', 'india', 'benares', 'varanasi',
  'tibet', 'babilonia', 'alexandria', 'grecia', 'olimpo', 'sinai', 'galileia', 'nazare',
  'belém', 'belem', 'mecca', 'israel', 'arabia', 'brasil', 'haiti', 'cuba', 'calunga',
];

export function normalizeText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function tokenizeTerms(input: string): string[] {
  const norm = normalizeText(input).replace(/[^a-z0-9\s]/g, ' ');
  return norm
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS_PT.has(w));
}

/** Termos de busca de um fragmento: o título da seção também conta (ex.: "O baralho Kipper"). */
export function chunkTerms(section: string, text: string): string[] {
  const sec = section && section !== 'Seção geral' ? `${section} ` : '';
  return tokenizeTerms(`${sec}${text}`).slice(0, 220);
}

function computeShingleFingerprint(text: string): string[] {
  const words = tokenizeTerms(text).slice(0, 600);
  const shingles = new Set<string>();
  for (let i = 0; i < words.length - 3; i++) {
    shingles.add(`${words[i]}_${words[i + 1]}_${words[i + 2]}`);
    if (shingles.size >= 180) break;
  }
  return Array.from(shingles);
}

function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let inter = 0;
  for (const x of setA) {
    if (setB.has(x)) inter++;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function loadCatalog(): RagBookRecord[] {
  return storeLoadCatalog();
}

export function saveCatalog(catalog: RagBookRecord[]): void {
  storeSaveCatalog(catalog);
}

export function loadGraph(): RagConceptGraph {
  return storeLoadGraph();
}

export function loadBookChunks(bookId: string): RagChunk[] {
  return storeLoadChunks(bookId);
}

function saveBookChunks(bookId: string, chunks: RagChunk[]): void {
  storeSaveChunks(bookId, chunks);
}

export function hasAnyIndexedBooks(): boolean {
  return loadCatalog().length > 0;
}

function makeBookId(title: string, sha256: string): string {
  const slug = normalizeText(title)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32) || 'obra';
  return `bk_${slug}_${sha256.slice(0, 10)}`;
}

function detectOcrWarnings(text: string): RagOcrWarning[] {
  const warnings: RagOcrWarning[] = [];
  const totalLen = Math.max(1, text.length);

  const replCount = (text.match(/\uFFFD/g) || []).length;
  if (replCount > 0) {
    warnings.push({
      type: 'replacement_chars',
      severity: replCount > 10 ? 'high' : 'medium',
      message: `Foram encontrados ${replCount} caractere(s) corrompido(s) (), sinal típico de erro de codificação ou OCR.`,
    });
  }

  const alphaCount = (text.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  const alphaRatio = alphaCount / totalLen;
  if (text.length > 200 && alphaRatio < 0.55) {
    warnings.push({
      type: 'low_alpha_ratio',
      severity: 'high',
      message: `Proporção baixa de letras válidas (${Math.round(alphaRatio * 100)}%). Pode indicar ruído de OCR, tabelas mal extraídas ou arquivo binário.`,
    });
  }

  const brokenHyphens = text.match(/[A-Za-zÀ-ÿ]-\s*\n\s*[a-zà-ÿ]/g) || [];
  if (brokenHyphens.length >= 6) {
    warnings.push({
      type: 'broken_hyphens',
      severity: 'low',
      message: `${brokenHyphens.length} hifenizações de quebra de linha detectadas (comuns em PDF/OCR).`,
      sample: brokenHyphens.slice(0, 3).join(' | '),
    });
  }

  const garbled = text.match(/[|~^`]{3,}|[§¶¤¥¦]{2,}/g) || [];
  if (garbled.length > 0) {
    warnings.push({
      type: 'garbled_symbols',
      severity: 'medium',
      message: `${garbled.length} sequência(s) de símbolos suspeitos de OCR detectada(s).`,
      sample: garbled.slice(0, 3).join(' | '),
    });
  }

  return warnings;
}

function detectPagesAndChapters(text: string): {
  pageNumbers: number[];
  missingPages: number[];
  chapters: string[];
} {
  const pageSet = new Set<number>();
  const pageRegex = /(?:\[\s*(?:p[aá]gina|pag\.?|p\.)\s*(\d{1,5})\s*\]|^\s*(?:p[aá]gina|pag\.?)\s+(\d{1,5})\s*$)/gim;
  let m: RegExpExecArray | null;
  while ((m = pageRegex.exec(text)) !== null) {
    const n = parseInt(m[1] || m[2], 10);
    if (!Number.isNaN(n) && n > 0 && n < 20000) pageSet.add(n);
  }

  const pageNumbers = Array.from(pageSet).sort((a, b) => a - b);
  const missingPages: number[] = [];
  if (pageNumbers.length >= 2) {
    const first = pageNumbers[0];
    const last = pageNumbers[pageNumbers.length - 1];
    if (last - first <= 5000) {
      for (let p = first; p <= last; p++) {
        if (!pageSet.has(p)) missingPages.push(p);
      }
    }
  }

  const chapterSet = new Set<string>();
  const chapterRegex = /^(?:#{1,3}\s+[^\n]{3,120}|(?:cap[íi]tulo|capitulo|se[çc][aã]o|parte|livro)\s+[ivxlcdm0-9]+[^\n]{0,90})/gim;
  let cm: RegExpExecArray | null;
  while ((cm = chapterRegex.exec(text)) !== null) {
    const line = cm[0].replace(/^#{1,3}\s+/, '').trim().slice(0, 120);
    if (line.length >= 3) chapterSet.add(line);
    if (chapterSet.size >= 200) break;
  }

  return {
    pageNumbers,
    missingPages: missingPages.slice(0, 100),
    chapters: Array.from(chapterSet),
  };
}

function extractMetadataFromChunk(text: string): {
  concepts: string[];
  entities: string[];
  symbols: string[];
  places: string[];
  references: string[];
} {
  const norm = normalizeText(text);
  const concepts = KNOWN_CONCEPTS.filter((c) => norm.includes(c));
  const symbols = KNOWN_SYMBOLS.filter((s) => new RegExp(`\\b${s}\\b`, 'i').test(norm));
  const places = KNOWN_PLACES.filter((p) => norm.includes(p));

  const entityMatches = text.match(/\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s+(?:de|da|do|das|dos)?\s*[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+){0,2}\b/g) || [];
  const entityCount = new Map<string, number>();
  for (const raw of entityMatches) {
    const clean = raw.trim();
    if (clean.length < 3) continue;
    if (STOPWORDS_PT.has(normalizeText(clean))) continue;
    entityCount.set(clean, (entityCount.get(clean) || 0) + 1);
  }
  const entities = Array.from(entityCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([name]) => name);

  const refs = new Set<string>();
  const refPatterns = [
    /\b(?:cf\.?|ver|vide)\s+[A-ZÁÉÍÓÚ][A-Za-zÀ-ÿ0-9\s.:,-]{2,40}/g,
    /\b[1-3]?\s?[A-ZÁÉÍÓÚ][a-zà-ÿ]{2,15}\s+\d{1,3}[:.,]\d{1,3}(?:-\d{1,3})?\b/g,
    /\b(?:surata|alcor[aã]o|sura)\s+\d{1,3}(?:[:.,]\d{1,3})?/gi,
    /\b(?:cap\.?|cap[íi]tulo)\s+\d{1,3}\b/gi,
  ];
  for (const rx of refPatterns) {
    const found = text.match(rx) || [];
    for (const f of found) {
      refs.add(f.trim().slice(0, 60));
      if (refs.size >= 12) break;
    }
  }

  return {
    concepts,
    entities,
    symbols,
    places,
    references: Array.from(refs),
  };
}

type PageMark = { pos: number; page: number | null };

/** Páginas de início e fim do trecho [from, to) dentro de um segmento. */
function pageRange(marks: PageMark[], from: number, to: number): { pageStart: number | null; pageEnd: number | null } {
  const at = (pos: number) => {
    let page: number | null = null;
    for (const m of marks) if (m.pos <= pos) page = m.page;
    return page;
  };
  return { pageStart: at(from), pageEnd: at(Math.max(from, to - 1)) };
}

function splitIntoSemanticChunks(params: {
  text: string;
  bookId: string;
  bookTitle: string;
  author: string;
  edition?: string;
  language: string;
  tradition: ReligiousArea;
  sourceKind: RagSourceKind;
  sourceType: 'expressao_autor' | 'interpretacao_tradicao' | 'interpretacao_academica';
}): RagChunk[] {
  const { text, bookId, bookTitle, author, edition, language, tradition, sourceKind, sourceType } = params;
  const TARGET_CHARS = 1400;
  const OVERLAP_CHARS = 180;

  const lines = text.split(/\r?\n/);
  const segments: Array<{ text: string; chapter: string; section: string; marks: PageMark[]; charStart: number; charEnd: number }> = [];

  let currentChapter = 'Início / Introdução';
  let currentSection = 'Seção geral';
  let currentPage: number | null = null;
  let cursor = 0;
  let buffer = '';
  let bufferStart = 0;
  let marks: PageMark[] = [];

  const flushBuffer = () => {
    const trimmed = buffer.trim();
    if (!trimmed) return;
    const lead = buffer.length - buffer.trimStart().length;
    segments.push({
      text: trimmed,
      chapter: currentChapter,
      section: currentSection,
      marks: marks.map((m) => ({ pos: Math.max(0, m.pos - lead), page: m.page })),
      charStart: bufferStart,
      charEnd: cursor,
    });
    buffer = '';
  };

  for (const rawLine of lines) {
    const lineLen = rawLine.length + 1;
    const trimmed = rawLine.trim();

    const pageMatch = trimmed.match(/^(?:\[\s*(?:p[aá]gina|pag\.?|p\.)\s*(\d{1,5})\s*\]|(?:p[aá]gina|pag\.?)\s+(\d{1,5}))$/i);
    if (pageMatch) {
      currentPage = parseInt(pageMatch[1] || pageMatch[2], 10);
      if (buffer) marks.push({ pos: buffer.length + 1, page: currentPage });
      cursor += lineLen;
      continue;
    }

    const chapterMatch = trimmed.match(/^(?:#\s+(.+)|((?:cap[íi]tulo|capitulo|parte|livro)\s+[ivxlcdm0-9]+[^\n]{0,90}))$/i);
    if (chapterMatch) {
      flushBuffer();
      currentChapter = (chapterMatch[1] || chapterMatch[2]).trim().slice(0, 120);
      currentSection = 'Abertura';
      bufferStart = cursor;
      cursor += lineLen;
      continue;
    }

    const sectionMatch = trimmed.match(/^(?:#{2,3}\s+(.+)|(se[çc][aã]o\s+[ivxlcdm0-9]+[^\n]{0,90}))$/i);
    if (sectionMatch) {
      flushBuffer();
      currentSection = (sectionMatch[1] || sectionMatch[2]).trim().slice(0, 120);
      bufferStart = cursor;
      cursor += lineLen;
      continue;
    }

    if (!buffer) {
      bufferStart = cursor;
      marks = [{ pos: 0, page: currentPage }];
    }
    buffer += (buffer ? '\n' : '') + rawLine;
    cursor += lineLen;

    if (trimmed === '' && buffer.length >= TARGET_CHARS) {
      flushBuffer();
    }
  }
  flushBuffer();

  const chunks: RagChunk[] = [];
  let idx = 0;

  for (const seg of segments) {
    if (seg.text.length <= TARGET_CHARS + 400) {
      const meta = extractMetadataFromChunk(seg.text);
      chunks.push({
        chunkId: `${bookId}_c${String(idx).padStart(4, '0')}`,
        bookId,
        bookTitle,
        author,
        edition,
        language,
        tradition,
        sourceKind,
        sourceType,
        chunkIndex: idx,
        chapter: seg.chapter,
        section: seg.section,
        ...pageRange(seg.marks, 0, seg.text.length),
        charStart: seg.charStart,
        charEnd: seg.charEnd,
        text: seg.text,
        tokenEstimate: Math.ceil(seg.text.length / 4),
        normalizedTerms: chunkTerms(seg.section, seg.text),
        ...meta,
      });
      idx++;
    } else {
      let pos = 0;
      while (pos < seg.text.length) {
        const end = Math.min(seg.text.length, pos + TARGET_CHARS);
        let sliceEnd = end;
        if (end < seg.text.length) {
          const lastPeriod = seg.text.lastIndexOf('.', end);
          const lastSpace = seg.text.lastIndexOf(' ', end);
          if (lastPeriod > pos + TARGET_CHARS * 0.6) sliceEnd = lastPeriod + 1;
          else if (lastSpace > pos + TARGET_CHARS * 0.6) sliceEnd = lastSpace;
        }
        const rawSlice = seg.text.slice(pos, sliceEnd);
        const chunkText = rawSlice.trim();
        const textFrom = pos + (rawSlice.length - rawSlice.trimStart().length);
        if (chunkText.length >= 20) {
          const meta = extractMetadataFromChunk(chunkText);
          chunks.push({
            chunkId: `${bookId}_c${String(idx).padStart(4, '0')}`,
            bookId,
            bookTitle,
            author,
            edition,
            language,
            tradition,
            sourceKind,
            sourceType,
            chunkIndex: idx,
            chapter: seg.chapter,
            section: seg.section,
            ...pageRange(seg.marks, textFrom, textFrom + chunkText.length),
            charStart: seg.charStart + pos,
            charEnd: seg.charStart + sliceEnd,
            text: chunkText,
            tokenEstimate: Math.ceil(chunkText.length / 4),
            normalizedTerms: chunkTerms(seg.section, chunkText),
            ...meta,
          });
          idx++;
        }
        if (sliceEnd >= seg.text.length) break;
        pos = Math.max(pos + 200, sliceEnd - OVERLAP_CHARS);
      }
    }
  }

  return chunks;
}

const EMBEDDING_DIM = 768;

export function embeddingModel(): string {
  return process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001';
}

export async function embedTexts(texts: string[], taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY'): Promise<Array<number[] | null>> {
  const ai = getGeminiClient();
  if (!ai || texts.length === 0) return texts.map(() => null);
  const res: any = await (ai.models as any).embedContent({
    model: embeddingModel(),
    contents: texts.map((t) => t.slice(0, 6000)),
    config: { outputDimensionality: EMBEDDING_DIM, taskType },
  });
  const list: any[] = res?.embeddings || (res?.embedding ? [res.embedding] : []);
  return texts.map((_, i) => {
    const values = list[i]?.values;
    return Array.isArray(values) && values.length > 0 && typeof values[0] === 'number' ? values : null;
  });
}

async function computeGeminiEmbedding(text: string, taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' = 'RETRIEVAL_QUERY'): Promise<number[] | null> {
  try {
    const [v] = await embedTexts([text], taskType);
    return v;
  } catch (err) {
    logger.warn('RAG embedding unavailable; falling back to BM25/TF-IDF', { error: String(err) });
    return null;
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/** Contagem de conceitos, símbolos e lugares de uma obra. */
export interface BookFacets {
  concepts: Record<string, number>;
  symbols: Record<string, number>;
  places: Record<string, number>;
}

export function computeFacets(chunks: RagChunk[]): BookFacets {
  const facets: BookFacets = { concepts: {}, symbols: {}, places: {} };
  for (const chunk of chunks) {
    for (const key of ['concepts', 'symbols', 'places'] as const) {
      for (const label of chunk[key]) facets[key][label] = (facets[key][label] || 0) + 1;
    }
  }
  return facets;
}

export function rebuildConceptGraph(catalog?: RagBookRecord[]): RagConceptGraph {
  const books = catalog || loadCatalog();
  const graph = buildConceptGraph(books, (book) => computeFacets(loadBookChunks(book.bookId)));
  storeSaveGraph(graph);
  return graph;
}

export function buildConceptGraph(books: RagBookRecord[], facetsOf: (book: RagBookRecord) => BookFacets): RagConceptGraph {
  const concepts: RagConceptGraph['concepts'] = {};
  const symbols: RagConceptGraph['symbols'] = {};
  const places: RagConceptGraph['places'] = {};

  for (const book of books) {
    const facets = facetsOf(book);
    for (const [target, counts] of [[concepts, facets.concepts], [symbols, facets.symbols]] as const) {
      for (const [label, count] of Object.entries(counts)) {
        const entry = (target[label] ||= { label, bookIds: [], traditions: [], count: 0 });
        entry.count += count;
        entry.bookIds.push(book.bookId);
        if (!entry.traditions.includes(book.tradition)) entry.traditions.push(book.tradition);
      }
    }
    for (const [label, count] of Object.entries(facets.places)) {
      const entry = (places[label] ||= { label, bookIds: [], count: 0 });
      entry.count += count;
      entry.bookIds.push(book.bookId);
    }
  }

  const crossReferences: RagCrossReference[] = [];
  for (let i = 0; i < books.length; i++) {
    for (let j = i + 1; j < books.length; j++) {
      const a = books[i];
      const b = books[j];
      const sharedConcepts = a.topConcepts.filter((c) => b.topConcepts.includes(c));
      const sharedSymbols = a.topSymbols.filter((s) => b.topSymbols.includes(s));
      const sim = jaccardSimilarity(a.shingleFingerprint, b.shingleFingerprint);

      if (a.sha256 === b.sha256 || sim >= 0.65) {
        crossReferences.push({
          id: `xr_${a.bookId}_${b.bookId}`,
          sourceBookId: a.bookId,
          sourceTitle: a.title,
          sourceTradition: a.tradition,
          targetBookId: b.bookId,
          targetTitle: b.title,
          targetTradition: b.tradition,
          relation: 'duplicado',
          sharedConcepts,
          sharedSymbols,
          strength: a.sha256 === b.sha256 ? 1 : Number(sim.toFixed(2)),
          note: a.sha256 === b.sha256
            ? 'Conteúdo idêntico (mesmo hash SHA-256).'
            : `Sobreposição textual elevada (${Math.round(sim * 100)}%).`,
        });
      } else if (sharedConcepts.length > 0 || sharedSymbols.length > 0) {
        const isDifferentTradition = a.tradition !== b.tradition;
        const strength = Math.min(1, Number(((sharedConcepts.length * 0.15) + (sharedSymbols.length * 0.12)).toFixed(2)));
        crossReferences.push({
          id: `xr_${a.bookId}_${b.bookId}`,
          sourceBookId: a.bookId,
          sourceTitle: a.title,
          sourceTradition: a.tradition,
          targetBookId: b.bookId,
          targetTitle: b.title,
          targetTradition: b.tradition,
          relation: isDifferentTradition ? 'divergente_comparavel' : 'complementar',
          sharedConcepts,
          sharedSymbols,
          strength,
          note: isDifferentTradition
            ? `Tradições distintas (${a.tradition} × ${b.tradition}) tratam de conceitos/símbolos em comum; preservar diferenças doutrinárias.`
            : `Obras da mesma tradição (${a.tradition}) com vocabulário complementar.`,
        });
      }
    }
  }

  return { updatedAt: new Date().toISOString(), concepts, symbols, places, crossReferences };
}

export interface IngestBookInput {
  title: string;
  author?: string;
  edition?: string;
  language?: string;
  tradition: ReligiousArea;
  secondaryTraditions?: ReligiousArea[];
  sourceKind?: RagSourceKind;
  epistemicDefault?: 'expressao_autor' | 'interpretacao_tradicao' | 'interpretacao_academica';
  content: string;
  notes?: string;
  batchId?: string;
  generateEmbeddings?: boolean;
}

/** Monta a ficha e os fragmentos de uma obra, sem gravar nada. */
export function prepareBook(input: IngestBookInput, catalog: RagBookRecord[]): { book: RagBookRecord; chunks: RagChunk[]; isDuplicate: boolean } {
  const content = String(input.content || '').trim();
  if (content.length < 40) {
    throw new Error('O conteúdo do livro/trecho é muito curto (mínimo 40 caracteres).');
  }

  const sha256 = crypto.createHash('sha256').update(content).digest('hex');
  const existingExact = catalog.find((b) => b.sha256 === sha256);

  const bookId = makeBookId(input.title, sha256);
  if (existingExact && existingExact.bookId === bookId) {
    return { book: existingExact, chunks: [], isDuplicate: true };
  }

  const batchId = input.batchId || `lote_${new Date().toISOString().slice(0, 10)}`;
  const sourceKind: RagSourceKind = input.sourceKind || 'obra_integral';
  const epistemicDefault = input.epistemicDefault || 'expressao_autor';
  const author = (input.author || 'Autor não informado').trim();
  const language = (input.language || 'pt-BR').trim();

  const ocrWarnings = detectOcrWarnings(content);
  const { pageNumbers, missingPages, chapters } = detectPagesAndChapters(content);
  const shingleFingerprint = computeShingleFingerprint(content);

  const nearDuplicateOf = catalog
    .map((other) => ({
      bookId: other.bookId,
      title: other.title,
      similarity: Number(jaccardSimilarity(shingleFingerprint, other.shingleFingerprint).toFixed(2)),
    }))
    .filter((m) => m.similarity >= 0.45 && m.bookId !== bookId)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);

  const chunks = splitIntoSemanticChunks({
    text: content,
    bookId,
    bookTitle: input.title.trim(),
    author,
    edition: input.edition?.trim(),
    language,
    tradition: input.tradition,
    sourceKind,
    sourceType: epistemicDefault,
  });

  const conceptFreq = new Map<string, number>();
  const symbolFreq = new Map<string, number>();
  const entitySet = new Set<string>();
  for (const ch of chunks) {
    for (const c of ch.concepts) conceptFreq.set(c, (conceptFreq.get(c) || 0) + 1);
    for (const s of ch.symbols) symbolFreq.set(s, (symbolFreq.get(s) || 0) + 1);
    for (const e of ch.entities) entitySet.add(e);
  }

  const topConcepts = Array.from(conceptFreq.entries()).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => k);
  const topSymbols = Array.from(symbolFreq.entries()).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => k);

  let status: RagBookStatus = 'ingested';
  const highOcr = ocrWarnings.some((w) => w.severity === 'high');
  if (sourceKind === 'resumo') status = 'summary_only';
  else if (highOcr) status = 'needs_ocr';
  else if (missingPages.length > 0 || sourceKind === 'trecho') status = 'partial';

  const uninterpretableNotes: string[] = [];
  if (sourceKind === 'resumo') {
    uninterpretableNotes.push('Apenas um resumo foi enviado — a obra integral NÃO foi considerada totalmente incorporada.');
  }
  if (missingPages.length > 0) {
    uninterpretableNotes.push(`Páginas potencialmente ausentes detectadas: ${missingPages.slice(0, 20).join(', ')}.`);
  }
  if (highOcr) {
    uninterpretableNotes.push('Qualidade de texto indica necessidade de revisão/reprocessamento de OCR.');
  }

  const words = content.split(/\s+/).filter(Boolean).length;
  const now = new Date().toISOString();
  const bookRecord: RagBookRecord = {
    bookId,
    version: 1,
    batchId,
    title: input.title.trim(),
    author,
    edition: input.edition?.trim(),
    language,
    tradition: input.tradition,
    secondaryTraditions: (input.secondaryTraditions || []).filter((t) => t !== input.tradition),
    sourceKind,
    epistemicDefault,
    status,
    sha256,
    shingleFingerprint,
    totalChars: content.length,
    totalWords: words,
    pageCountDetected: pageNumbers.length,
    pageNumbersDetected: pageNumbers.slice(0, 200),
    missingPages,
    chapters: chapters.slice(0, 120),
    chaptersCount: chapters.length,
    chunkCount: chunks.length,
    entitiesCount: entitySet.size,
    topConcepts,
    topSymbols,
    duplicateOf: existingExact?.bookId,
    nearDuplicateOf,
    ocrWarnings,
    uninterpretableNotes,
    hasEmbeddings: false,
    notes: input.notes?.trim(),
    createdAt: now,
    updatedAt: now,
  };

  return { book: bookRecord, chunks, isDuplicate: Boolean(existingExact) };
}

export async function ingestBook(input: IngestBookInput): Promise<{ book: RagBookRecord; isDuplicate: boolean }> {
  const catalog = loadCatalog();
  const { book, chunks, isDuplicate } = prepareBook(input, catalog);
  if (chunks.length === 0) return { book, isDuplicate };

  if (input.generateEmbeddings && getGeminiClient() && chunks.length <= 40) {
    for (const chunk of chunks) {
      const emb = await computeGeminiEmbedding(chunk.text, 'RETRIEVAL_DOCUMENT');
      if (emb) {
        chunk.embedding = emb;
        book.hasEmbeddings = true;
      }
    }
  }

  saveBookChunks(book.bookId, chunks);
  catalog.push(book);
  saveCatalog(catalog);
  rebuildConceptGraph(catalog);
  return { book, isDuplicate };
}

export async function ingestBatch(items: IngestBookInput[], batchId?: string): Promise<{
  batchId: string;
  processed: RagBookRecord[];
  duplicates: Array<{ title: string; existingBookId: string }>;
  errors: Array<{ title: string; error: string }>;
}> {
  const activeBatchId = batchId || `lote_${Date.now()}`;
  const processed: RagBookRecord[] = [];
  const duplicates: Array<{ title: string; existingBookId: string }> = [];
  const errors: Array<{ title: string; error: string }> = [];

  for (const item of items) {
    try {
      const res = await ingestBook({ ...item, batchId: activeBatchId });
      if (res.isDuplicate) {
        duplicates.push({ title: item.title, existingBookId: res.book.duplicateOf || res.book.bookId });
      }
      processed.push(res.book);
    } catch (err: any) {
      errors.push({ title: item.title || 'Sem título', error: err?.message || 'Erro ao processar item' });
    }
  }

  return { batchId: activeBatchId, processed, duplicates, errors };
}

export function deleteBook(bookId: string): boolean {
  if (!SAFE_ID_REGEX.test(bookId)) {
    throw new Error('Identificador de livro inválido.');
  }
  const catalog = loadCatalog();
  const idx = catalog.findIndex((b) => b.bookId === bookId);
  if (idx === -1) return false;

  catalog.splice(idx, 1);
  saveCatalog(catalog);

  storeDeleteChunks(bookId);

  rebuildConceptGraph(catalog);
  return true;
}

export interface DeepQueryParams {
  query: string;
  traditions?: ReligiousArea[];
  limit?: number;
  useAiSynthesis?: boolean;
  /** Uso interno: devolve o fragmento inteiro em `excerpt`, não só o começo. */
  fullText?: boolean;
}

/** Peso de um termo num fragmento (BM25). */
export function bm25Term(tf: number, docLen: number, docCount: number, totalDocs: number): number {
  const k1 = 1.5;
  const b = 0.75;
  const avgLen = 110;
  const idf = Math.log(1 + (totalDocs - docCount + 0.5) / (docCount + 0.5));
  return idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (Math.max(1, docLen) / avgLen))));
}

/** Junta a nota por palavras com a nota por significado. */
export function combineScores(bm25: number, vectorScore: number | null): number {
  return Number((vectorScore !== null ? bm25 * 0.55 + vectorScore * 10 * 0.45 : bm25).toFixed(4));
}

export function toSearchHit(chunk: RagChunk, bm25: number, vectorScore: number | null, matchedTerms: string[], fullText = false): RagSearchHit {
  const pageLabel = chunk.pageStart !== null
    ? (chunk.pageEnd && chunk.pageEnd !== chunk.pageStart ? `p. ${chunk.pageStart}-${chunk.pageEnd}` : `p. ${chunk.pageStart}`)
    : 'p. não informada';
  return {
    chunkId: chunk.chunkId,
    bookId: chunk.bookId,
    bookTitle: chunk.bookTitle,
    author: chunk.author,
    edition: chunk.edition,
    tradition: chunk.tradition,
    sourceKind: chunk.sourceKind,
    epistemicType: chunk.sourceType,
    chapter: chunk.chapter,
    section: chunk.section,
    pageStart: chunk.pageStart,
    pageEnd: chunk.pageEnd,
    charStart: chunk.charStart,
    charEnd: chunk.charEnd,
    score: combineScores(bm25, vectorScore),
    lexicalScore: Number(bm25.toFixed(4)),
    vectorScore: vectorScore !== null ? Number(vectorScore.toFixed(4)) : null,
    excerpt: fullText ? chunk.text : chunk.text.slice(0, 750),
    citationLabel: `[${chunk.bookTitle} | ${chunk.author} | ${chunk.tradition} | ${chunk.chapter}${chunk.section && chunk.section !== chunk.chapter ? ` › ${chunk.section}` : ''} | ${pageLabel}]`,
    matchedTerms: Array.from(new Set(matchedTerms)),
    concepts: chunk.concepts,
    symbols: chunk.symbols,
    places: chunk.places,
    references: chunk.references,
  };
}

export async function deepQuery(params: DeepQueryParams): Promise<RagDeepQueryResponse> {
  const query = String(params.query || '').trim();
  const traditionsFilter = params.traditions || [];
  const limit = Math.max(1, Math.min(params.fullText ? 60 : 20, params.limit || 8));

  const catalog = loadCatalog();
  const eligibleBooks = traditionsFilter.length > 0
    ? catalog.filter((b) => traditionsFilter.includes(b.tradition) || b.secondaryTraditions.some((t) => traditionsFilter.includes(t)))
    : catalog;

  const allChunks: RagChunk[] = [];
  for (const b of eligibleBooks) {
    allChunks.push(...loadBookChunks(b.bookId));
  }

  const queryTerms = tokenizeTerms(query);
  const normQuery = normalizeText(query);

  // Document frequency for IDF weighting
  const df = new Map<string, number>();
  for (const ch of allChunks) {
    const uniq = new Set(ch.normalizedTerms);
    for (const term of uniq) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  }
  const totalDocs = Math.max(1, allChunks.length);

  let queryEmbedding: number[] | null = null;
  const anyEmbeddings = allChunks.some((c) => Array.isArray(c.embedding) && c.embedding.length > 0);
  if (anyEmbeddings && getGeminiClient()) {
    queryEmbedding = await computeGeminiEmbedding(query);
  }

  const scored: RagSearchHit[] = [];

  for (const chunk of allChunks) {
    const termFreq = new Map<string, number>();
    for (const t of chunk.normalizedTerms) {
      termFreq.set(t, (termFreq.get(t) || 0) + 1);
    }

    let bm25 = 0;
    const matchedTerms: string[] = [];
    for (const qt of queryTerms) {
      const tf = termFreq.get(qt) || 0;
      if (tf > 0) {
        matchedTerms.push(qt);
        bm25 += bm25Term(tf, chunk.normalizedTerms.length, df.get(qt) || 0, totalDocs);
      }
    }

    // Exact phrase boost
    if (normQuery.length >= 6 && normalizeText(chunk.text).includes(normQuery)) {
      bm25 += 3.5;
    }

    const vectorScore = queryEmbedding && chunk.embedding
      ? cosineSimilarity(queryEmbedding, chunk.embedding)
      : null;

    if (combineScores(bm25, vectorScore) <= 0.01) continue;
    scored.push(toSearchHit(chunk, bm25, vectorScore, matchedTerms, params.fullText));
  }

  scored.sort((a, b) => b.score - a.score);
  return buildQueryResponse(params, scored.slice(0, limit), {
    catalogSize: catalog.length,
    totalChunksSearched: allChunks.length,
    usedVectors: Boolean(queryEmbedding),
  });
}

/** Organiza os trechos encontrados por tradição e, se pedido, faz a síntese com IA. */
export async function buildQueryResponse(
  params: DeepQueryParams,
  hits: RagSearchHit[],
  info: { catalogSize: number; totalChunksSearched: number; usedVectors: boolean }
): Promise<RagDeepQueryResponse> {
  const query = String(params.query || '').trim();
  const traditionsFilter = params.traditions || [];
  const queryTerms = tokenizeTerms(query);

  // Group strictly by tradition so doctrines are NEVER blended
  const tradMap = new Map<ReligiousArea, { count: number; books: Set<string>; highlights: string[] }>();
  for (const h of hits) {
    if (!tradMap.has(h.tradition)) {
      tradMap.set(h.tradition, { count: 0, books: new Set(), highlights: [] });
    }
    const entry = tradMap.get(h.tradition)!;
    entry.count++;
    entry.books.add(h.bookTitle);
    if (entry.highlights.length < 2) entry.highlights.push(h.citationLabel);
  }

  const byTradition = Array.from(tradMap.entries()).map(([tradition, v]) => ({
    tradition,
    hitCount: v.count,
    books: Array.from(v.books),
    highlights: v.highlights,
  }));

  // Cross-tradition comparisons
  const crossComparisons: RagDeepQueryResponse['crossComparisons'] = [];
  for (let i = 0; i < byTradition.length; i++) {
    for (let j = i + 1; j < byTradition.length; j++) {
      const ta = byTradition[i].tradition;
      const tb = byTradition[j].tradition;
      const ca = new Set(hits.filter((h) => h.tradition === ta).flatMap((h) => h.concepts));
      const shared = Array.from(new Set(hits.filter((h) => h.tradition === tb).flatMap((h) => h.concepts).filter((c) => ca.has(c))));
      crossComparisons.push({
        traditionA: ta,
        traditionB: tb,
        sharedConcepts: shared,
        note: `As fontes de ${ta} e ${tb} abordam o tema sob pressupostos próprios; compare as passagens citadas sem fundir as doutrinas.`,
      });
    }
  }

  const knowledgeGaps: string[] = [];
  if (info.catalogSize === 0) {
    knowledgeGaps.push('O cérebro ainda não possui livros ingeridos. Envie seu primeiro lote para iniciar a indexação.');
  } else if (hits.length === 0) {
    knowledgeGaps.push(`Nenhum fragmento relevante encontrado para "${query}" nas fontes atualmente indexadas.`);
  }
  const missingTerms = queryTerms.filter((qt) => !hits.some((h) => h.matchedTerms.includes(qt)));
  if (hits.length > 0 && missingTerms.length > 0) {
    knowledgeGaps.push(`Termos sem correspondência direta nas fontes recuperadas: ${missingTerms.join(', ')}.`);
  }
  if (hits.some((h) => h.sourceKind === 'resumo')) {
    knowledgeGaps.push('Parte das fontes recuperadas veio de resumos (summary_only); consulte a obra integral quando disponível.');
  }

  let inferenciaIa: string | null = null;
  let aiModelUsed: string | null = null;
  const ai = getGeminiClient();

  if (params.useAiSynthesis && hits.length > 0 && ai) {
    try {
      const contextBlock = hits
        .map((h, i) => `FONTE ${i + 1} ${h.citationLabel}\nTipo: ${h.epistemicType}\nTrecho:\n"""\n${h.excerpt}\n"""`)
        .join('\n\n');
      const model = process.env.GEMINI_PRIMARY_MODEL?.trim() || 'gemini-3.6-flash';
      const resp: any = await ai.models.generateContent({
        model,
        contents: `Pergunta de pesquisa: "${query}"\n\nFontes recuperadas:\n${contextBlock}`,
        config: {
          systemInstruction:
            'Você é um pesquisador rigoroso de história e estudos das religiões. Responda EXCLUSIVAMENTE com base nas fontes fornecidas. ' +
            'Separe explicitamente: (1) o que o autor expressa, (2) interpretação da tradição, (3) comparação entre fontes e (4) lacunas. ' +
            'Nunca misture doutrinas diferentes como uma verdade única. Nunca invente páginas, livros ou citações ausentes das fontes.',
          temperature: 0.25,
          maxOutputTokens: 1600,
        } as any,
      });
      const text = resp?.text?.trim() || '';
      if (text) {
        inferenciaIa = text;
        aiModelUsed = model;
      }
    } catch (err) {
      logger.warn('RAG Gemini synthesis failed; returning grounded citations only', { error: String(err) });
    }
  }

  return {
    query,
    traditionsFilter,
    executedAt: new Date().toISOString(),
    retrievalMode: info.usedVectors ? 'hybrid_bm25_vector' : 'bm25_tfidf',
    totalChunksSearched: info.totalChunksSearched,
    hits,
    byTradition,
    crossComparisons,
    knowledgeGaps,
    epistemicBreakdown: {
      expressaoAutor: hits.filter((h) => h.epistemicType === 'expressao_autor'),
      interpretacaoTradicao: hits.filter((h) => h.epistemicType === 'interpretacao_tradicao'),
      interpretacaoAcademica: hits.filter((h) => h.epistemicType === 'interpretacao_academica'),
      comparacaoFontes: crossComparisons.map((c) => `${c.traditionA} × ${c.traditionB}: ${c.note}`),
      inferenciaIa,
    },
    aiModelUsed,
  };
}

export function auditBrain(): RagAuditReport {
  const catalog = loadCatalog();
  const report = buildAuditReport(catalog, rebuildConceptGraph(catalog), (book) => loadBookChunks(book.bookId).length);
  try {
    const history = storeLoadAudit();
    history.unshift({
      generatedAt: report.generatedAt,
      totalBooks: report.totalBooks,
      totalChunks: report.totalChunks,
      errors: report.errors.length,
    });
    storeSaveAudit(history.slice(0, 50));
  } catch {
    // non-fatal
  }
  return report;
}

export function buildAuditReport(catalog: RagBookRecord[], graph: RagConceptGraph, storedChunks: (book: RagBookRecord) => number): RagAuditReport {

  const statusBreakdown: Record<RagBookStatus, number> = {
    ingested: 0,
    partial: 0,
    needs_ocr: 0,
    summary_only: 0,
    verified: 0,
    error: 0,
  };

  const tradMap = new Map<ReligiousArea, { books: number; chunks: number }>();
  let totalChunks = 0;
  let totalWords = 0;
  let booksWithEmbeddings = 0;
  const duplicateGroups: RagAuditReport['duplicateGroups'] = [];
  const ocrIssues: RagAuditReport['ocrIssues'] = [];
  const missingPagesIssues: RagAuditReport['missingPagesIssues'] = [];
  const summaryOnlyBooks: RagAuditReport['summaryOnlyBooks'] = [];
  const missingMetadataBooks: RagAuditReport['missingMetadataBooks'] = [];
  const errors: string[] = [];

  for (const book of catalog) {
    statusBreakdown[book.status] = (statusBreakdown[book.status] || 0) + 1;
    totalChunks += book.chunkCount;
    totalWords += book.totalWords;
    if (book.hasEmbeddings) booksWithEmbeddings++;

    if (!tradMap.has(book.tradition)) tradMap.set(book.tradition, { books: 0, chunks: 0 });
    const tm = tradMap.get(book.tradition)!;
    tm.books++;
    tm.chunks += book.chunkCount;

    if (book.duplicateOf) {
      duplicateGroups.push({
        primaryBookId: book.duplicateOf,
        duplicateBookId: book.bookId,
        title: book.title,
        reason: 'Hash SHA-256 idêntico a uma obra já existente.',
      });
    }

    if (book.ocrWarnings.length > 0) {
      ocrIssues.push({ bookId: book.bookId, title: book.title, warnings: book.ocrWarnings });
    }

    if (book.missingPages.length > 0) {
      missingPagesIssues.push({ bookId: book.bookId, title: book.title, missingPages: book.missingPages });
    }

    if (book.sourceKind === 'resumo' || book.status === 'summary_only') {
      summaryOnlyBooks.push({
        bookId: book.bookId,
        title: book.title,
        note: 'Registrado como resumo — não contabilizar como obra integral.',
      });
    }

    const missingFields: string[] = [];
    if (!book.author || book.author === 'Autor não informado') missingFields.push('autor');
    if (!book.edition) missingFields.push('edição');
    if (book.pageCountDetected === 0) missingFields.push('numeração de páginas');
    if (missingFields.length > 0) {
      missingMetadataBooks.push({ bookId: book.bookId, title: book.title, fields: missingFields });
    }

    try {
      const stored = storedChunks(book);
      if (stored !== book.chunkCount) {
        errors.push(`Divergência em ${book.title}: catálogo informa ${book.chunkCount} fragmentos, arquivo contém ${stored}.`);
      }
    } catch (err: any) {
      errors.push(`Falha ao ler fragmentos de ${book.title}: ${err?.message}`);
    }
  }

  const traditionsCovered = Array.from(tradMap.entries()).map(([tradition, v]) => ({
    tradition,
    books: v.books,
    chunks: v.chunks,
  }));
  const traditionsEmpty = RELIGIOUS_AREAS.filter((area) => !tradMap.has(area));

  const gaps: string[] = [];
  if (traditionsEmpty.length > 0) {
    gaps.push(`${traditionsEmpty.length} área(s) ainda sem livros indexados: ${traditionsEmpty.join(', ')}.`);
  }
  if (booksWithEmbeddings < catalog.length && catalog.length > 0) {
    gaps.push('Parte das obras está indexada com BM25/TF-IDF sem busca por significado (confira a chave do Google na Vercel).');
  }

  const report: RagAuditReport = {
    generatedAt: new Date().toISOString(),
    totalBooks: catalog.length,
    totalChunks,
    totalWords,
    booksWithEmbeddings,
    traditionsCovered,
    traditionsEmpty,
    statusBreakdown,
    duplicateGroups,
    ocrIssues,
    missingPagesIssues,
    summaryOnlyBooks,
    missingMetadataBooks,
    crossReferenceCount: graph.crossReferences.length,
    divergentPairsCount: graph.crossReferences.filter((x) => x.relation === 'divergente_comparavel').length,
    gaps,
    errors,
  };

  return report;
}

export function exportMemory(): RagExportBundle {
  const catalog = loadCatalog();
  const chunks: Record<string, RagChunk[]> = {};
  for (const book of catalog) {
    chunks[book.bookId] = loadBookChunks(book.bookId);
  }
  const conceptGraph = loadGraph();
  const lastAudit = auditBrain();

  return {
    schemaVersion: '1.0',
    libraryName: 'Cérebro Central de Conhecimento Religioso — RAG Avançado',
    exportedAt: new Date().toISOString(),
    catalog,
    chunks,
    conceptGraph,
    lastAudit,
  };
}

export function importMemory(bundle: RagExportBundle): {
  importedBooks: number;
  skippedDuplicates: number;
  totalCatalogBooks: number;
} {
  if (!bundle || bundle.schemaVersion !== '1.0' || !Array.isArray(bundle.catalog)) {
    throw new Error('Arquivo de memória inválido ou versão de esquema incompatível.');
  }

  const catalog = loadCatalog();
  let importedBooks = 0;
  let skippedDuplicates = 0;

  for (const book of bundle.catalog) {
    if (!SAFE_ID_REGEX.test(book.bookId)) continue;
    const exists = catalog.some((b) => b.bookId === book.bookId || b.sha256 === book.sha256);
    if (exists) {
      skippedDuplicates++;
      continue;
    }
    const bookChunks = bundle.chunks?.[book.bookId] || [];
    saveBookChunks(book.bookId, bookChunks);
    catalog.push(book);
    importedBooks++;
  }

  saveCatalog(catalog);
  rebuildConceptGraph(catalog);

  return {
    importedBooks,
    skippedDuplicates,
    totalCatalogBooks: catalog.length,
  };
}
