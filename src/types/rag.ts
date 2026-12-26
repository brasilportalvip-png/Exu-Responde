export const RELIGIOUS_AREAS = [
  'Cristianismo',
  'Catolicismo',
  'Protestantismo',
  'Judaísmo',
  'Islamismo',
  'Espiritismo',
  'Umbanda',
  'Candomblé',
  'Tradições afro-brasileiras',
  'Religiões orientais',
  'Hinduísmo',
  'Budismo',
  'Mitologias',
  'Tradições esotéricas',
  'Filosofia religiosa',
  'História das religiões',
  'Simbolismo e práticas culturais',
] as const;

export type ReligiousArea = (typeof RELIGIOUS_AREAS)[number];

export type RagSourceKind = 'obra_integral' | 'trecho' | 'resumo';

export type RagBookStatus =
  | 'ingested'
  | 'partial'
  | 'needs_ocr'
  | 'summary_only'
  | 'verified'
  | 'error';

export type RagEpistemicType =
  | 'expressao_autor'
  | 'interpretacao_tradicao'
  | 'interpretacao_academica'
  | 'comparacao_fontes'
  | 'inferencia_ia';

export interface RagOcrWarning {
  type: 'replacement_chars' | 'low_alpha_ratio' | 'broken_hyphens' | 'garbled_symbols' | 'empty_segment';
  severity: 'low' | 'medium' | 'high';
  message: string;
  sample?: string;
}

export interface RagBookRecord {
  bookId: string;
  version: number;
  batchId: string;
  title: string;
  author: string;
  edition?: string;
  language: string;
  tradition: ReligiousArea;
  secondaryTraditions: ReligiousArea[];
  sourceKind: RagSourceKind;
  epistemicDefault: 'expressao_autor' | 'interpretacao_tradicao' | 'interpretacao_academica';
  status: RagBookStatus;
  sha256: string;
  shingleFingerprint: string[];
  totalChars: number;
  totalWords: number;
  pageCountDetected: number;
  pageNumbersDetected: number[];
  missingPages: number[];
  chapters: string[];
  chaptersCount: number;
  chunkCount: number;
  entitiesCount: number;
  topConcepts: string[];
  topSymbols: string[];
  duplicateOf?: string;
  nearDuplicateOf?: Array<{ bookId: string; title: string; similarity: number }>;
  ocrWarnings: RagOcrWarning[];
  uninterpretableNotes: string[];
  hasEmbeddings: boolean;
  /** Quantos fragmentos já têm embedding (busca por significado). */
  embeddedChunks?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RagChunk {
  chunkId: string;
  bookId: string;
  bookTitle: string;
  author: string;
  edition?: string;
  language: string;
  tradition: ReligiousArea;
  sourceKind: RagSourceKind;
  sourceType: 'expressao_autor' | 'interpretacao_tradicao' | 'interpretacao_academica';
  chunkIndex: number;
  chapter: string;
  section: string;
  pageStart: number | null;
  pageEnd: number | null;
  charStart: number;
  charEnd: number;
  text: string;
  tokenEstimate: number;
  normalizedTerms: string[];
  concepts: string[];
  entities: string[];
  symbols: string[];
  places: string[];
  references: string[];
  embedding?: number[];
}

export interface RagCrossReference {
  id: string;
  sourceBookId: string;
  sourceTitle: string;
  sourceTradition: ReligiousArea;
  targetBookId: string;
  targetTitle: string;
  targetTradition: ReligiousArea;
  relation: 'duplicado' | 'complementar' | 'divergente_comparavel';
  sharedConcepts: string[];
  sharedSymbols: string[];
  strength: number; // 0..1
  note: string;
}

export interface RagConceptGraph {
  updatedAt: string;
  concepts: Record<string, { label: string; bookIds: string[]; traditions: ReligiousArea[]; count: number }>;
  symbols: Record<string, { label: string; bookIds: string[]; traditions: ReligiousArea[]; count: number }>;
  places: Record<string, { label: string; bookIds: string[]; count: number }>;
  crossReferences: RagCrossReference[];
}

export interface RagAuditReport {
  generatedAt: string;
  totalBooks: number;
  totalChunks: number;
  totalWords: number;
  booksWithEmbeddings: number;
  traditionsCovered: Array<{ tradition: ReligiousArea; books: number; chunks: number }>;
  traditionsEmpty: ReligiousArea[];
  statusBreakdown: Record<RagBookStatus, number>;
  duplicateGroups: Array<{ primaryBookId: string; duplicateBookId: string; title: string; reason: string }>;
  ocrIssues: Array<{ bookId: string; title: string; warnings: RagOcrWarning[] }>;
  missingPagesIssues: Array<{ bookId: string; title: string; missingPages: number[] }>;
  summaryOnlyBooks: Array<{ bookId: string; title: string; note: string }>;
  missingMetadataBooks: Array<{ bookId: string; title: string; fields: string[] }>;
  crossReferenceCount: number;
  divergentPairsCount: number;
  gaps: string[];
  errors: string[];
}

export interface RagSearchHit {
  chunkId: string;
  bookId: string;
  bookTitle: string;
  author: string;
  edition?: string;
  tradition: ReligiousArea;
  sourceKind: RagSourceKind;
  epistemicType: 'expressao_autor' | 'interpretacao_tradicao' | 'interpretacao_academica';
  chapter: string;
  section: string;
  pageStart: number | null;
  pageEnd: number | null;
  charStart: number;
  charEnd: number;
  score: number;
  lexicalScore: number;
  vectorScore: number | null;
  excerpt: string;
  citationLabel: string;
  matchedTerms: string[];
  concepts: string[];
  symbols: string[];
  places: string[];
  references: string[];
}

export interface RagDeepQueryResponse {
  query: string;
  traditionsFilter: ReligiousArea[];
  executedAt: string;
  retrievalMode: 'hybrid_bm25_vector' | 'bm25_tfidf';
  totalChunksSearched: number;
  hits: RagSearchHit[];
  byTradition: Array<{
    tradition: ReligiousArea;
    hitCount: number;
    books: string[];
    highlights: string[];
  }>;
  crossComparisons: Array<{
    traditionA: ReligiousArea;
    traditionB: ReligiousArea;
    sharedConcepts: string[];
    note: string;
  }>;
  knowledgeGaps: string[];
  epistemicBreakdown: {
    expressaoAutor: RagSearchHit[];
    interpretacaoTradicao: RagSearchHit[];
    interpretacaoAcademica: RagSearchHit[];
    comparacaoFontes: string[];
    inferenciaIa: string | null;
  };
  aiModelUsed: string | null;
}

export interface RagExportBundle {
  schemaVersion: '1.0';
  libraryName: string;
  exportedAt: string;
  catalog: RagBookRecord[];
  chunks: Record<string, RagChunk[]>;
  conceptGraph: RagConceptGraph;
  lastAudit: RagAuditReport;
}
