/**
 * Cérebro em arquivos JSON (data/rag-brain): só para testes e para o computador
 * local. Em produção, tudo passa pelo ragCloud (Firestore).
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { RagBookRecord, RagChunk, RagConceptGraph } from '../../src/types/rag.js';
import { logger } from './logger.js';

export type AuditHistoryEntry = { generatedAt: string; totalBooks: number; totalChunks: number; errors: number };

const RAG_BASE_DIR = path.resolve(process.cwd(), 'data', 'rag-brain');
const CHUNKS_DIR = path.join(RAG_BASE_DIR, 'chunks');
const CATALOG_PATH = path.join(RAG_BASE_DIR, 'catalog.json');
const GRAPH_PATH = path.join(RAG_BASE_DIR, 'graph.json');
const AUDIT_LOG_PATH = path.join(RAG_BASE_DIR, 'audit-log.json');
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{3,80}$/;

function emptyGraph(): RagConceptGraph {
  return { updatedAt: new Date().toISOString(), concepts: {}, symbols: {}, places: {}, crossReferences: [] };
}

// ───────────────────────── modo arquivo local ─────────────────────────

function ensureDirectories(): void {
  fs.mkdirSync(RAG_BASE_DIR, { recursive: true });
  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
}

function resolveChunkFile(bookId: string): string {
  if (!SAFE_ID_REGEX.test(bookId)) throw new Error(`Identificador de livro inválido: ${bookId}`);
  const resolved = path.resolve(CHUNKS_DIR, `${bookId}.json`);
  if (!resolved.startsWith(CHUNKS_DIR + path.sep)) throw new Error('Tentativa de acesso fora do diretório permitido.');
  return resolved;
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch (err) {
    logger.warn('RAG readJsonSafe fallback triggered', { filePath, error: String(err) });
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDirectories();
  const tmpPath = `${filePath}.tmp.${crypto.randomUUID()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function storeLoadCatalog(): RagBookRecord[] {
  ensureDirectories();
  return readJsonSafe<RagBookRecord[]>(CATALOG_PATH, []);
}

export function storeSaveCatalog(catalog: RagBookRecord[]): void {
  writeJsonAtomic(CATALOG_PATH, catalog);
}

export function storeLoadGraph(): RagConceptGraph {
  ensureDirectories();
  return readJsonSafe<RagConceptGraph>(GRAPH_PATH, emptyGraph());
}

export function storeSaveGraph(graph: RagConceptGraph): void {
  writeJsonAtomic(GRAPH_PATH, graph);
}

export function storeLoadChunks(bookId: string): RagChunk[] {
  return readJsonSafe<RagChunk[]>(resolveChunkFile(bookId), []);
}

export function storeSaveChunks(bookId: string, chunks: RagChunk[]): void {
  writeJsonAtomic(resolveChunkFile(bookId), chunks);
}

export function storeDeleteChunks(bookId: string): void {
  try {
    const filePath = resolveChunkFile(bookId);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (err) {
    logger.warn('Failed to remove chunk file during deleteBook', { bookId, error: String(err) });
  }
}

export function storeLoadAudit(): AuditHistoryEntry[] {
  return readJsonSafe<AuditHistoryEntry[]>(AUDIT_LOG_PATH, []);
}

export function storeSaveAudit(history: AuditHistoryEntry[]): void {
  writeJsonAtomic(AUDIT_LOG_PATH, history.slice(0, 50));
}
