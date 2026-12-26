/**
 * Cérebro no Firestore, gastando pouco.
 *
 * O banco cobra pelo tamanho lido (1 unidade a cada 4 KiB) e gravado (1 a cada
 * 1 KiB), com cota grátis por dia. Por isso nada aqui lê o acervo inteiro para
 * responder uma pergunta, e nenhuma consulta usa `where` (sem índice, ele varre
 * a coleção toda): os documentos são sempre buscados pelo nome.
 *
 *   rag_books/{bookId}                 ficha + `store` (onde está cada coisa)
 *   rag_packs/{bookId}__{gen}__{n}     textos, 8 fragmentos por documento, compactados
 *   rag_vecs/{bookId}__{gen}__{n}      vetores resumidos (256 números em 4 bits), para a primeira triagem
 *   rag_full/{bookId}__{gen}__{n}      vetores completos (768 em 8 bits), só dos finalistas
 *   rag_terms/{segmento}__{balde}      índice de palavras: palavra → fragmentos
 *   rag_meta/segments                  lista de segmentos do índice
 *   rag_meta/state                     marca de revisão, para renovar o cache
 */
import crypto from 'crypto';
import zlib from 'zlib';
import type {
  RagAuditReport,
  RagBookRecord,
  RagChunk,
  RagConceptGraph,
  RagDeepQueryResponse,
  RagExportBundle,
} from '../../src/types/rag.js';
import { firestore, isFirebaseAdminActive } from '../_firebaseAdmin.js';
import { getGeminiClient } from './geminiService.js';
import { logger } from './logger.js';
import {
  bm25Term,
  buildAuditReport,
  buildConceptGraph,
  buildQueryResponse,
  chunkTerms,
  combineScores,
  computeFacets,
  embedTexts,
  embeddingModel,
  normalizeText,
  prepareBook,
  toSearchHit,
  tokenizeTerms,
  type BookFacets,
  type DeepQueryParams,
  type IngestBookInput,
} from './ragService.js';

const PACK_SIZE = 8;
const VEC_DIM = 256;
const VEC_BYTES = VEC_DIM / 2;
const FULL_DIM = 768;
const FINALISTS = 32;
const EMBED_STEP = 200; // múltiplo de PACK_SIZE
const SEGMENT_MAX_CHUNKS = 10_000;
const MAX_SEGMENTS = 6;

interface BookStore {
  gen: string;
  packs: number;
  /** Quantos fragmentos há em cada documento de vetores, em ordem. */
  vecs: number[];
  facets: BookFacets;
  /** Onde começa cada capítulo, compactado: [título, lugar][]. */
  titulos?: Uint8Array;
}
interface Segment {
  id: string;
  buckets: number;
  books: Array<{ bookId: string; gen: string; count: number }>;
}
type Entry = { book: RagBookRecord; store: BookStore | null; legacyGen?: string };
type StoredChunk = Pick<
  RagChunk,
  'chunkId' | 'chunkIndex' | 'chapter' | 'section' | 'pageStart' | 'pageEnd' | 'charStart' | 'charEnd' | 'text' | 'tokenEstimate' | 'concepts' | 'entities' | 'symbols' | 'places' | 'references'
>;

/** Os capítulos, na ordem do livro, com o lugar onde cada um começa. */
const titulosDe = (chunks: Array<{ chapter: string; chunkIndex: number }>): Array<[string, number]> =>
  chunks.filter((c, i) => c.chapter !== chunks[i - 1]?.chapter).map((c) => [c.chapter, c.chunkIndex]);

let testDb: any = null;
/** Só para testes: troca o banco e simula uma instância nova (cache vazio). */
export function __useCloudForTests(db: any): void {
  testDb = db;
  cache.revision = null;
  cache.entries = [];
  cache.segments = [];
  cache.packs.clear();
  cache.vecs.clear();
  cache.full.clear();
  cache.terms.clear();
  cache.lens.clear();
}

export function isCloudBrain(): boolean {
  if (testDb) return true;
  const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
  return isFirebaseAdminActive && !isTest && process.env.RAG_FORCE_LOCAL !== '1';
}

const db = () => testDb || firestore;
const col = (name: string) => db().collection(name);
const pad = (n: number) => String(n).padStart(4, '0');
const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 10);
const zip = (v: unknown): Buffer => zlib.gzipSync(Buffer.from(JSON.stringify(v), 'utf8'), { level: 9 });
const unzip = (b: Uint8Array): any => JSON.parse(zlib.gunzipSync(Buffer.from(b)).toString('utf8'));

// Os documentos abaixo nunca mudam depois de gravados, então o cache não vence.
const cache = {
  revision: null as string | null,
  entries: [] as Entry[],
  segments: [] as Segment[],
  packs: new Map<string, StoredChunk[]>(),
  vecs: new Map<string, Uint8Array>(),
  full: new Map<string, Uint8Array>(),
  terms: new Map<string, Record<string, number[]>>(),
  lens: new Map<string, Uint8Array>(),
};

function remember<T>(map: Map<string, T>, key: string, value: T, max: number): T {
  if (map.size >= max) map.delete(map.keys().next().value as string);
  map.set(key, value);
  return value;
}

/** Busca vários documentos pelo nome, usando o cache. Devolve undefined para os que não existem. */
async function fetchMany<T>(collection: string, ids: string[], map: Map<string, T>, max: number, decode: (data: any) => T): Promise<Map<string, T>> {
  const found = new Map<string, T>();
  const missing: string[] = [];
  for (const id of new Set(ids)) {
    const hit = map.get(id);
    if (hit !== undefined) found.set(id, hit);
    else missing.push(id);
  }
  for (let i = 0; i < missing.length; i += 200) {
    const slice = missing.slice(i, i + 200);
    const snaps = await db().getAll(...slice.map((id) => col(collection).doc(id)));
    snaps.forEach((snap: any, k: number) => {
      if (snap.exists) found.set(slice[k], remember(map, slice[k], decode(snap.data()), max));
    });
  }
  return found;
}

type Op = { ref: any; data?: any; bytes?: number };
/** Grava ou apaga (sem `data`) em lotes que cabem no limite do Firestore. */
async function commit(ops: Op[]): Promise<void> {
  let batch = db().batch();
  let count = 0;
  let bytes = 0;
  for (const op of ops) {
    const size = op.bytes || 200;
    if (count > 0 && (count >= 300 || bytes + size > 6_000_000)) {
      await batch.commit();
      batch = db().batch();
      count = 0;
      bytes = 0;
    }
    if (op.data) batch.set(op.ref, op.data);
    else batch.delete(op.ref);
    count++;
    bytes += size;
  }
  if (count > 0) await batch.commit();
}

const touch = async () => {
  const revision = newId();
  await col('rag_meta').doc('state').set({ revision, updatedAt: new Date().toISOString() });
  return revision;
};

async function load(): Promise<Entry[]> {
  const state = await col('rag_meta').doc('state').get();
  const revision = state.exists ? String(state.data()?.revision ?? '') : '';
  if (cache.revision === revision) return cache.entries;
  const [books, segments] = await Promise.all([col('rag_books').get(), col('rag_meta').doc('segments').get()]);
  cache.entries = books.docs
    .map((d: any): Entry => {
      const { store, chunkGen, ...book } = d.data();
      return { book: book as RagBookRecord, store: store ? (store as BookStore) : null, legacyGen: chunkGen };
    })
    .sort((a: Entry, b: Entry) => String(a.book.createdAt).localeCompare(String(b.book.createdAt)));
  cache.segments = segments.exists ? (segments.data()?.list as Segment[]) || [] : [];
  cache.revision = revision;
  return cache.entries;
}

async function saveEntry(entry: Entry): Promise<void> {
  const { titulos, ...store } = entry.store || ({} as BookStore);
  const data = JSON.parse(JSON.stringify({ ...entry.book, store: entry.store ? store : null }));
  if (titulos) data.store.titulos = Buffer.from(titulos);
  await col('rag_books').doc(entry.book.bookId).set(data);
}

const packId = (bookId: string, gen: string, n: number) => `${bookId}__${gen}__${pad(n)}`;

const toStored = (c: RagChunk): StoredChunk => ({
  chunkId: c.chunkId,
  chunkIndex: c.chunkIndex,
  chapter: c.chapter,
  section: c.section,
  pageStart: c.pageStart ?? null,
  pageEnd: c.pageEnd ?? null,
  charStart: c.charStart,
  charEnd: c.charEnd,
  text: c.text,
  tokenEstimate: c.tokenEstimate,
  concepts: c.concepts || [],
  entities: c.entities || [],
  symbols: c.symbols || [],
  places: c.places || [],
  references: c.references || [],
});

const toChunk = (book: RagBookRecord, c: StoredChunk): RagChunk => ({
  ...c,
  bookId: book.bookId,
  bookTitle: book.title,
  author: book.author,
  edition: book.edition,
  language: book.language,
  tradition: book.tradition,
  sourceKind: book.sourceKind,
  sourceType: book.epistemicDefault,
  normalizedTerms: [],
});

/** Grava os textos e só depois a ficha: uma queda no meio nunca deixa obra pela metade. */
async function writeBook(book: RagBookRecord, chunks: RagChunk[]): Promise<Entry> {
  const gen = newId();
  const ops: Op[] = [];
  for (let i = 0; i < chunks.length; i += PACK_SIZE) {
    const data = zip(chunks.slice(i, i + PACK_SIZE).map(toStored));
    ops.push({ ref: col('rag_packs').doc(packId(book.bookId, gen, ops.length)), data: { data }, bytes: data.length });
  }
  await commit(ops);
  const entry: Entry = {
    book: { ...book, hasEmbeddings: false, embeddedChunks: 0 },
    store: { gen, packs: ops.length, vecs: [], facets: computeFacets(chunks), titulos: zip(titulosDe(chunks)) },
  };
  await saveEntry(entry);
  return entry;
}

async function readPacks(entry: Entry, from: number, to: number): Promise<StoredChunk[]> {
  const { gen, packs } = entry.store!;
  const ids: string[] = [];
  for (let n = from; n < Math.min(to, packs); n++) ids.push(packId(entry.book.bookId, gen, n));
  const got = await fetchMany('rag_packs', ids, cache.packs, 400, (d) => unzip(d.data) as StoredChunk[]);
  return ids.flatMap((id) => {
    const pack = got.get(id);
    if (!pack) throw new Error(`Falta um pedaço de "${entry.book.title}" no banco. Apague essa obra e envie de novo.`);
    return pack;
  });
}

// ───────────── formato antigo (blocos de 800 KB) ─────────────

const legacyId = (e: Entry, n: number) =>
  `${e.book.bookId}__${e.legacyGen ? `${e.legacyGen}__` : ''}${String(n).padStart(3, '0')}`;

async function legacyDocs(entry: Entry): Promise<any[]> {
  const docs: any[] = [];
  for (;;) {
    const snap = await col('rag_chunks').doc(legacyId(entry, docs.length)).get();
    if (!snap.exists) return docs;
    docs.push(snap.data());
  }
}

/** Passa uma obra do formato antigo para o novo, sem precisar reenviar o livro. */
async function migrate(entry: Entry): Promise<void> {
  const docs = await legacyDocs(entry);
  const chunks = docs.flatMap((d) => JSON.parse(String(d.data)) as RagChunk[]);
  if (chunks.length !== entry.book.chunkCount) {
    throw new Error(`"${entry.book.title}" está incompleta no formato antigo. Apague essa obra e envie de novo.`);
  }
  await writeBook(entry.book, chunks);
  await commit(docs.map((_, n) => ({ ref: col('rag_chunks').doc(legacyId(entry, n)) })));
}

// ───────────── índice de palavras ─────────────

function bucketOf(term: string, buckets: number): number {
  let h = 2166136261;
  for (let i = 0; i < term.length; i++) h = Math.imul(h ^ term.charCodeAt(i), 16777619);
  return (h >>> 0) % buckets;
}

const live = (entries: Entry[], b: Segment['books'][number]) => entries.find((e) => e.book.bookId === b.bookId && e.store?.gen === b.gen);
const isIndexed = (e: Entry, segments: Segment[]) =>
  segments.some((s) => s.books.some((b) => b.bookId === e.book.bookId && b.gen === e.store?.gen));

async function buildSegment(entries: Entry[]): Promise<Segment> {
  const postings = new Map<string, number[]>();
  const lens: number[] = [];
  const books: Segment['books'] = [];
  for (const entry of entries) {
    const chunks = await readPacks(entry, 0, entry.store!.packs);
    books.push({ bookId: entry.book.bookId, gen: entry.store!.gen, count: chunks.length });
    for (const c of chunks) {
      const terms = chunkTerms(c.section, c.text);
      const tf = new Map<string, number>();
      for (const t of terms) tf.set(t, (tf.get(t) || 0) + 1);
      for (const [t, n] of tf) {
        const list = postings.get(t);
        if (list) list.push(lens.length, n);
        else postings.set(t, [lens.length, n]);
      }
      lens.push(terms.length);
    }
  }
  const segment: Segment = { id: newId(), buckets: Math.min(512, Math.max(1, Math.ceil(lens.length / 40))), books };
  const buckets: Array<Record<string, number[]>> = Array.from({ length: segment.buckets }, () => ({}));
  for (const [term, list] of postings) {
    // Guarda a distância até o fragmento anterior: números pequenos compactam melhor.
    for (let i = list.length - 2; i >= 2; i -= 2) list[i] -= list[i - 2];
    buckets[bucketOf(term, segment.buckets)][`$${term}`] = list;
  }
  const ops: Op[] = buckets.map((b, n) => {
    const data = zip(b);
    return { ref: col('rag_terms').doc(`${segment.id}__${n}`), data: { data }, bytes: data.length };
  });
  ops.push({ ref: col('rag_terms').doc(`${segment.id}__lens`), data: { data: Buffer.from(lens) }, bytes: lens.length });
  await commit(ops);
  return segment;
}

const segmentRefs = (s: Segment): Op[] =>
  [...Array.from({ length: s.buckets }, (_, n) => String(n)), 'lens'].map((n) => ({ ref: col('rag_terms').doc(`${s.id}__${n}`) }));

// ───────────── vetores de significado ─────────────

/** 256 números em 4 bits cada (128 bytes). A escala não importa para o cosseno. */
export function packVector(v: number[] | null): Uint8Array {
  const out = new Uint8Array(VEC_BYTES).fill(0x88);
  if (!v) return out;
  let max = 0;
  for (let i = 0; i < VEC_DIM; i++) max = Math.max(max, Math.abs(v[i] || 0));
  if (max === 0) return out;
  const q = (i: number) => Math.round(((v[i] || 0) / max) * 7) + 8;
  for (let i = 0; i < VEC_BYTES; i++) out[i] = (q(i * 2) << 4) | q(i * 2 + 1);
  return out;
}

export function vectorCosine(query: number[], packed: Uint8Array, offset = 0): number {
  let dot = 0;
  let nq = 0;
  let nv = 0;
  for (let i = 0; i < VEC_BYTES; i++) {
    const byte = packed[offset + i];
    const a = (byte >> 4) - 8;
    const b = (byte & 15) - 8;
    const qa = query[i * 2];
    const qb = query[i * 2 + 1];
    dot += a * qa + b * qb;
    nq += qa * qa + qb * qb;
    nv += a * a + b * b;
  }
  return nq === 0 || nv === 0 ? 0 : dot / Math.sqrt(nq * nv);
}

/** Vetor completo: 768 números em 8 bits, sem perda perceptível. */
export function packFullVector(v: number[] | null): Uint8Array {
  const out = new Int8Array(FULL_DIM);
  const max = v ? v.slice(0, FULL_DIM).reduce((m, x) => Math.max(m, Math.abs(x)), 0) : 0;
  if (v && max > 0) for (let i = 0; i < FULL_DIM; i++) out[i] = Math.round(((v[i] || 0) / max) * 127);
  return new Uint8Array(out.buffer);
}

export function fullCosine(query: number[], data: Uint8Array, offset = 0): number {
  const v = new Int8Array(data.buffer, data.byteOffset + offset, FULL_DIM);
  let dot = 0;
  let nq = 0;
  let nv = 0;
  for (let i = 0; i < FULL_DIM; i++) {
    dot += v[i] * query[i];
    nq += query[i] * query[i];
    nv += v[i] * v[i];
  }
  return nq === 0 || nv === 0 ? 0 : dot / Math.sqrt(nq * nv);
}

const vecDone = (e: Entry) => (e.store?.vecs || []).reduce((a, b) => a + b, 0);

async function embedStep(entry: Entry): Promise<void> {
  const from = vecDone(entry);
  const to = Math.min(entry.book.chunkCount, from + EMBED_STEP);
  const firstPack = Math.floor(from / PACK_SIZE);
  const chunks = (await readPacks(entry, firstPack, Math.ceil(to / PACK_SIZE))).slice(from - firstPack * PACK_SIZE, to - firstPack * PACK_SIZE);
  const vectors: Array<number[] | null> = [];
  for (let i = 0; i < chunks.length; i += 100) {
    vectors.push(...(await embedTexts(chunks.slice(i, i + 100).map((c) => c.text), 'RETRIEVAL_DOCUMENT')));
  }
  if (vectors.every((v) => !v)) throw new Error('A busca por significado não respondeu. Confira a chave do Google na Vercel.');
  const data = Buffer.concat(vectors.map(packVector));
  const store = entry.store!;
  const ops: Op[] = [{ ref: col('rag_vecs').doc(packId(entry.book.bookId, store.gen, store.vecs.length)), data: { data }, bytes: data.length }];
  for (let i = 0; i < vectors.length; i += PACK_SIZE) {
    const full = Buffer.concat(vectors.slice(i, i + PACK_SIZE).map(packFullVector));
    ops.push({ ref: col('rag_full').doc(packId(entry.book.bookId, store.gen, firstPack + i / PACK_SIZE)), data: { data: full }, bytes: full.length });
  }
  await commit(ops);
  const next: Entry = {
    book: { ...entry.book, hasEmbeddings: true, embeddedChunks: to, updatedAt: new Date().toISOString() },
    store: { ...store, vecs: [...store.vecs, chunks.length] },
  };
  await saveEntry(next);
  // Atualiza o cache daqui mesmo: reler o catálogo a cada passo gastaria cota à toa.
  const revision = await touch();
  Object.assign(entry, next);
  cache.revision = revision;
}

// ───────────── operações usadas pela API ─────────────

export async function cloudCatalog(): Promise<RagBookRecord[]> {
  return (await load()).map((e) => e.book);
}

/** Os títulos dos livros da casa, para o Zé saber o que tem na estante. Nunca atrapalha a consulta. */
export async function houseBooks(): Promise<string[]> {
  if (!isCloudBrain()) return [];
  return (await cloudCatalog().catch(() => [])).map((b) => b.title).slice(0, 40);
}

export async function cloudGraph(): Promise<RagConceptGraph> {
  const entries = await load();
  const facets = new Map(entries.map((e) => [e.book.bookId, e.store?.facets]));
  return buildConceptGraph(entries.map((e) => e.book), (b) => facets.get(b.bookId) || { concepts: {}, symbols: {}, places: {} });
}

export async function cloudAudit(): Promise<RagAuditReport> {
  const entries = await load();
  const byId = new Map(entries.map((e) => [e.book.bookId, e]));
  const report = buildAuditReport(entries.map((e) => e.book), await cloudGraph(), (b) => {
    const store = byId.get(b.bookId)?.store;
    return store && Math.ceil(b.chunkCount / PACK_SIZE) !== store.packs ? store.packs * PACK_SIZE : b.chunkCount;
  });
  const waiting = entries.filter((e) => !e.store || !isIndexed(e, cache.segments)).length;
  if (waiting > 0) report.gaps.push(`${waiting} obra(s) ainda fora da busca. Clique em "Preparar busca".`);
  return report;
}

export async function cloudIngest(items: IngestBookInput[], batchId?: string) {
  const activeBatchId = batchId || `lote_${Date.now()}`;
  const processed: RagBookRecord[] = [];
  const duplicates: Array<{ title: string; existingBookId: string }> = [];
  const errors: Array<{ title: string; error: string }> = [];
  const catalog = (await load()).map((e) => e.book);
  let wrote = false;
  for (const item of items) {
    try {
      const { book, chunks, isDuplicate } = prepareBook({ ...item, batchId: activeBatchId }, catalog);
      if (isDuplicate) duplicates.push({ title: item.title, existingBookId: book.duplicateOf || book.bookId });
      if (chunks.length > 0) {
        await writeBook(book, chunks);
        catalog.push(book);
        wrote = true;
      }
      processed.push(book);
    } catch (err: any) {
      if (isQuotaError(err)) throw err;
      errors.push({ title: item.title || 'Sem título', error: err?.message || 'Erro ao processar item' });
    }
  }
  if (wrote) await touch();
  return { batchId: activeBatchId, processed, duplicates, errors };
}

export async function cloudDelete(bookId: string): Promise<boolean> {
  const entry = (await load()).find((e) => e.book.bookId === bookId);
  if (!entry) return false;
  await col('rag_books').doc(bookId).delete();
  await touch();
  const ops: Op[] = [];
  if (entry.store) {
    const { gen, packs, vecs } = entry.store;
    for (let n = 0; n < packs; n++) {
      ops.push({ ref: col('rag_packs').doc(packId(bookId, gen, n)) });
      if (n * PACK_SIZE < vecDone(entry)) ops.push({ ref: col('rag_full').doc(packId(bookId, gen, n)) });
    }
    for (let n = 0; n < vecs.length; n++) ops.push({ ref: col('rag_vecs').doc(packId(bookId, gen, n)) });
  } else {
    (await legacyDocs(entry)).forEach((_, n) => ops.push({ ref: col('rag_chunks').doc(legacyId(entry, n)) }));
  }
  await commit(ops);
  return true;
}

export async function cloudBook(bookId: string, limit: number): Promise<{ book: RagBookRecord; chunks: RagChunk[] } | null> {
  const entry = (await load()).find((e) => e.book.bookId === bookId);
  if (!entry) return null;
  if (!entry.store) return { book: entry.book, chunks: [] };
  const chunks = await readPacks(entry, 0, Math.ceil(limit / PACK_SIZE));
  return { book: entry.book, chunks: chunks.slice(0, limit).map((c) => toChunk(entry.book, c)) };
}

/** Fragmentos vizinhos de um trecho, para ler o capítulo em volta dele. */
export async function cloudAround(bookId: string, index: number, radius: number): Promise<RagChunk[]> {
  const entry = (await load()).find((e) => e.book.bookId === bookId);
  if (!entry?.store) return [];
  const chunks = await readPacks(entry, Math.max(0, Math.floor((index - radius) / PACK_SIZE)), Math.ceil((index + radius + 1) / PACK_SIZE));
  return chunks.map((c) => toChunk(entry.book, c));
}

/** Onde começa cada capítulo dos livros da casa. */
export async function cloudTitles(): Promise<Array<{ bookId: string; titulo: string; index: number }>> {
  return (await load()).flatMap((e) =>
    e.store?.titulos ? (unzip(e.store.titulos) as Array<[string, number]>).map(([titulo, index]) => ({ bookId: e.book.bookId, titulo, index })) : []);
}

/** Backup de uma obra por vez: o acervo inteiro não cabe numa resposta da Vercel. */
export async function cloudExportBook(bookId: string): Promise<Pick<RagExportBundle, 'schemaVersion' | 'catalog' | 'chunks'> | null> {
  const got = await cloudBook(bookId, Infinity);
  if (!got) return null;
  if (got.chunks.length !== got.book.chunkCount) throw new Error('Clique em "Preparar busca" antes de exportar.');
  return {
    schemaVersion: '1.0',
    catalog: [{ ...got.book, hasEmbeddings: false, embeddedChunks: 0 }],
    chunks: { [bookId]: got.chunks.map((c) => toStored(c) as RagChunk) },
  };
}

export async function cloudImport(bundle: RagExportBundle) {
  if (!bundle || bundle.schemaVersion !== '1.0' || !Array.isArray(bundle.catalog)) {
    throw new Error('Arquivo de memória inválido ou versão de esquema incompatível.');
  }
  const catalog = (await load()).map((e) => e.book);
  let importedBooks = 0;
  let skippedDuplicates = 0;
  for (const book of bundle.catalog) {
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(book?.bookId || '')) continue;
    if (catalog.some((b) => b.bookId === book.bookId || b.sha256 === book.sha256)) {
      skippedDuplicates++;
      continue;
    }
    const chunks = (bundle.chunks?.[book.bookId] || []).filter((c) => typeof c?.text === 'string');
    if (chunks.length === 0) continue;
    const record = { ...book, chunkCount: chunks.length };
    await writeBook(record, chunks);
    catalog.push(record);
    importedBooks++;
  }
  if (importedBooks > 0) await touch();
  return { importedBooks, skippedDuplicates, totalCatalogBooks: catalog.length };
}

export interface PrepareStatus {
  done: boolean;
  /** A IA pediu uma pausa; tente de novo depois. */
  wait?: boolean;
  stage: 'converter' | 'indexar' | 'significado' | 'pronto';
  message: string;
  totalChunks: number;
  embeddedChunks: number;
}

const pendingOf = (entries: Entry[]) => ({
  legacy: entries.filter((e) => !e.store),
  semTitulos: entries.filter((e) => e.store && !e.store.titulos),
  loose: entries.filter((e) => e.store && !isIndexed(e, cache.segments)),
  unembedded: entries.filter((e) => e.store && vecDone(e) < e.book.chunkCount),
});

export async function cloudPending(): Promise<boolean> {
  const p = pendingOf(await load());
  return p.legacy.length + p.semTitulos.length + p.loose.length + p.unembedded.length > 0;
}

/**
 * Faz um passo do preparo da busca e diz o que falta. Pode parar e continuar
 * quando quiser: cada passo fica gravado e nada é refeito.
 */
export async function cloudPrepare(): Promise<PrepareStatus> {
  const entries = await load();
  const { legacy, semTitulos, loose, unembedded } = pendingOf(entries);
  const totalChunks = entries.reduce((n, e) => n + e.book.chunkCount, 0);
  const embeddedChunks = entries.reduce((n, e) => n + vecDone(e), 0);
  const status = (stage: PrepareStatus['stage'], message: string, extra: Partial<PrepareStatus> = {}): PrepareStatus => ({
    done: false, stage, message, totalChunks, embeddedChunks, ...extra,
  });

  if (legacy.length > 0) {
    await migrate(legacy[0]);
    await touch();
    return status('converter', `Convertendo o acervo: ${entries.length - legacy.length + 1} de ${entries.length}.`);
  }

  if (semTitulos.length > 0) {
    // Livro enviado antes desta melhoria: ganha a lista de capítulos sem precisar reenviar.
    const entry = semTitulos[0];
    const store = { ...entry.store!, titulos: zip(titulosDe(await readPacks(entry, 0, entry.store!.packs))) };
    await saveEntry({ ...entry, store });
    await touch();
    return status('converter', `Lendo os capítulos de "${entry.book.title}".`);
  }

  if (loose.length > 0) {
    // Junta segmentos pequenos para a busca não ter que abrir muitos.
    const merge = cache.segments.length >= MAX_SEGMENTS ? cache.segments.filter((s) => s.books.reduce((n, b) => n + b.count, 0) < SEGMENT_MAX_CHUNKS / 2) : [];
    const group: Entry[] = [];
    let size = 0;
    for (const e of [...loose, ...merge.flatMap((s) => s.books.map((b) => live(entries, b)).filter((x): x is Entry => Boolean(x)))]) {
      if (group.length > 0 && size + e.book.chunkCount > SEGMENT_MAX_CHUNKS) continue;
      group.push(e);
      size += e.book.chunkCount;
    }
    const segment = await buildSegment(group);
    const covered = (b: Segment['books'][number]) => !live(entries, b) || group.some((g) => g.book.bookId === b.bookId);
    const dropped = cache.segments.filter((s) => s.books.every(covered));
    const kept = cache.segments.filter((s) => !dropped.includes(s)).map((s) => ({ ...s, books: s.books }));
    // Uma obra só pode valer em um segmento, senão contaria em dobro.
    const list = [...kept.map((s) => ({ ...s, books: s.books.map((b) => (group.some((g) => g.book.bookId === b.bookId) ? { ...b, gen: '-' } : b)) })), segment];
    await col('rag_meta').doc('segments').set({ list });
    await touch();
    await commit(dropped.flatMap(segmentRefs));
    return status('indexar', `Índice de palavras pronto para ${group.length} obra(s).`);
  }

  if (unembedded.length > 0) {
    if (!getGeminiClient()) return status('significado', 'A busca por palavras está pronta. Falta a chave do Google na Vercel para a busca por significado.', { done: true });
    const entry = unembedded[0];
    const step = Math.min(EMBED_STEP, entry.book.chunkCount - vecDone(entry));
    try {
      await embedStep(entry);
    } catch (err: any) {
      const text = String(err?.message || err);
      if (!isFirestoreQuota(err) && (err?.status === 429 || /\b429\b|RESOURCE_EXHAUSTED/.test(text))) {
        logger.warn('RAG embeddings rate limited', { error: text.slice(0, 200) });
        return status('significado', 'O leitor pediu uma pausa.', { wait: true });
      }
      throw err;
    }
    const now = embeddedChunks + step;
    return status('significado', `Busca por significado: ${now} de ${totalChunks} (modelo ${embeddingModel()}).`, { embeddedChunks: now });
  }

  return status('pronto', 'Busca pronta: por palavras e por significado.', { done: true });
}

export async function cloudQuery(params: DeepQueryParams): Promise<RagDeepQueryResponse> {
  const entries = await load();
  const query = String(params.query || '').trim();
  const limit = Math.max(1, Math.min(params.fullText ? 60 : 20, params.limit || 8));
  const wanted = params.traditions || [];
  const eligible = new Map(
    entries
      .filter((e) => e.store && (wanted.length === 0 || wanted.includes(e.book.tradition) || e.book.secondaryTraditions.some((t) => wanted.includes(t))))
      .map((e) => [e.book.bookId, e])
  );
  const totalDocs = [...eligible.values()].reduce((n, e) => n + e.book.chunkCount, 0);
  type Score = { entry: Entry; index: number; bm25: number; vector: number | null; terms: string[] };
  const scores = new Map<string, Score>();
  const scoreOf = (entry: Entry, index: number): Score => {
    const key = `${entry.book.bookId}:${index}`;
    let s = scores.get(key);
    if (!s) scores.set(key, (s = { entry, index, bm25: 0, vector: null, terms: [] }));
    return s;
  };

  // 1. Palavras: abre só os baldes das palavras da pergunta.
  const weight = new Map<string, number>();
  for (const t of tokenizeTerms(query).slice(0, 40)) weight.set(t, (weight.get(t) || 0) + 1);
  const terms = [...weight.keys()];
  const segments = cache.segments.filter((s) => s.books.some((b) => eligible.get(b.bookId)?.store?.gen === b.gen));
  if (terms.length > 0 && segments.length > 0) {
    const ids = segments.flatMap((s) => terms.map((t) => `${s.id}__${bucketOf(t, s.buckets)}`));
    const [buckets, lens] = await Promise.all([
      fetchMany('rag_terms', ids, cache.terms, 600, (d) => unzip(d.data) as Record<string, number[]>),
      fetchMany('rag_terms', segments.map((s) => `${s.id}__lens`), cache.lens, 50, (d) => new Uint8Array(d.data)),
    ]);
    for (const term of terms) {
      const matches: Array<{ entry: Entry; index: number; tf: number; len: number }> = [];
      for (const s of segments) {
        const list = buckets.get(`${s.id}__${bucketOf(term, s.buckets)}`)?.[`$${term}`];
        if (!list) continue;
        const segLens = lens.get(`${s.id}__lens`);
        let doc = 0;
        let b = 0;
        let base = 0;
        for (let i = 0; i < list.length; i += 2) {
          doc += list[i];
          while (doc >= base + s.books[b].count) base += s.books[b++].count;
          const entry = eligible.get(s.books[b].bookId);
          if (entry && entry.store!.gen === s.books[b].gen) matches.push({ entry, index: doc - base, tf: list[i + 1], len: segLens?.[doc] || 1 });
        }
      }
      for (const m of matches) {
        const s = scoreOf(m.entry, m.index);
        s.bm25 += weight.get(term)! * bm25Term(m.tf, m.len, matches.length, totalDocs);
        s.terms.push(term);
      }
    }
  }

  // 2. Significado: os vetores são pequenos e ficam na memória da instância.
  let queryVector: number[] | null = null;
  const withVectors = [...eligible.values()].filter((e) => e.store!.vecs.length > 0);
  if (withVectors.length > 0 && getGeminiClient()) {
    const vector = await embedTexts([query], 'RETRIEVAL_QUERY').then((v) => v[0], (err) => {
      logger.warn('RAG query embedding unavailable; using words only', { error: String(err).slice(0, 200) });
      return null;
    });
    if (vector) {
      queryVector = vector;
      const ids = withVectors.flatMap((e) => e.store!.vecs.map((_, n) => packId(e.book.bookId, e.store!.gen, n)));
      const docs = await fetchMany('rag_vecs', ids, cache.vecs, 5000, (d) => new Uint8Array(d.data));
      for (const e of withVectors) {
        let index = 0;
        e.store!.vecs.forEach((count, n) => {
          const data = docs.get(packId(e.book.bookId, e.store!.gen, n));
          for (let k = 0; data && k < count; k++) scoreOf(e, index + k).vector = vectorCosine(vector, data, k * VEC_BYTES);
          index += count;
        });
      }
    }
  }

  const top = (list: Score[], n: number) =>
    list
      .map((s) => ({ s, score: combineScores(s.bm25, s.vector) }))
      .filter((x) => x.score > 0.01)
      .sort((a, b) => b.score - a.score)
      .slice(0, n)
      .map((x) => x.s);
  const idOf = (s: Score) => packId(s.entry.book.bookId, s.entry.store!.gen, Math.floor(s.index / PACK_SIZE));

  // 3. Finalistas: refaz a nota com o vetor completo.
  let finalists = top([...scores.values()], Math.max(FINALISTS, limit + 4));
  if (queryVector) {
    const embedded = finalists.filter((s) => s.vector !== null);
    const docs = await fetchMany('rag_full', embedded.map(idOf), cache.full, 1000, (d) => new Uint8Array(d.data));
    for (const s of embedded) {
      const data = docs.get(idOf(s));
      if (data) s.vector = fullCosine(queryVector, data, (s.index % PACK_SIZE) * FULL_DIM);
    }
    finalists = top(finalists, finalists.length);
  }

  // 4. Só agora lê os textos. A frase exata vale pontos, então confere todos os finalistas.
  const best = finalists;
  const packs = await fetchMany('rag_packs', best.map(idOf), cache.packs, 400, (d) => unzip(d.data) as StoredChunk[]);
  const phrase = normalizeText(query);
  const hits = best
    .flatMap((s) => {
      const chunk = packs.get(idOf(s))?.[s.index % PACK_SIZE];
      if (!chunk) return [];
      const boost = phrase.length >= 6 && normalizeText(chunk.text).includes(phrase) ? 3.5 : 0;
      return [toSearchHit(toChunk(s.entry.book, chunk), s.bm25 + boost, s.vector, s.terms, params.fullText)];
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return buildQueryResponse(params, hits, { catalogSize: entries.length, totalChunksSearched: totalDocs, usedVectors: Boolean(queryVector) });
}

const isFirestoreQuota = (err: any) => /firestore\.googleapis\.com|free daily|free tier database|read units|write units/i.test(String(err?.message || err));
export function isQuotaError(err: any): boolean {
  return isFirestoreQuota(err) && (err?.code === 8 || /RESOURCE_EXHAUSTED|quota/i.test(String(err?.message || err)));
}
export const QUOTA_MESSAGE =
  'O limite grátis de hoje do banco de dados (Firebase) acabou. Ele volta sozinho de madrugada, entre 4h e 5h no horário de Brasília. Nada foi perdido.';
