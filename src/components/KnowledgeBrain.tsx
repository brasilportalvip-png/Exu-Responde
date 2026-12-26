import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  FileText,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { auth, onAuthStateChanged } from '../firebase';
import { buildPdfBook, partTitles } from '../utils/pdfBook.js';
import {
  RELIGIOUS_AREAS,
  type RagAuditReport,
  type RagBookRecord,
  type RagChunk,
  type RagDeepQueryResponse,
  type RagSourceKind,
  type ReligiousArea,
} from '../types/rag.js';

type TabKey = 'ingest' | 'catalog' | 'query' | 'audit' | 'memory';

type EpistemicDefault = 'expressao_autor' | 'interpretacao_tradicao' | 'interpretacao_academica';

interface QueuedBookItem {
  localId: string;
  title: string;
  author: string;
  edition: string;
  language: string;
  tradition: ReligiousArea;
  secondaryTraditions: ReligiousArea[];
  sourceKind: RagSourceKind;
  epistemicDefault: EpistemicDefault;
  content: string;
  notes: string;
}

interface IngestResultSummary {
  batchId: string;
  processed: RagBookRecord[];
  duplicates: Array<{ title: string; existingBookId: string }>;
  errors: Array<{ title: string; error: string }>;
}

const STATUS_LABELS: Record<RagBookRecord['status'], string> = {
  ingested: 'Indexado',
  partial: 'Parcial',
  needs_ocr: 'Revisar OCR',
  summary_only: 'Apenas resumo',
  verified: 'Verificado',
  error: 'Erro',
};

const STATUS_STYLES: Record<RagBookRecord['status'], string> = {
  ingested: 'border-emerald-700/60 bg-emerald-950/40 text-emerald-300',
  partial: 'border-amber-700/60 bg-amber-950/40 text-amber-300',
  needs_ocr: 'border-orange-700/60 bg-orange-950/40 text-orange-300',
  summary_only: 'border-sky-700/60 bg-sky-950/40 text-sky-300',
  verified: 'border-[#D4AF37]/60 bg-amber-950/35 text-[#F5D67A]',
  error: 'border-red-700/60 bg-red-950/50 text-red-300',
};

const EPISTEMIC_LABELS: Record<EpistemicDefault, string> = {
  expressao_autor: 'Expressão do autor',
  interpretacao_tradicao: 'Interpretação de tradição',
  interpretacao_academica: 'Interpretação acadêmica',
};

async function ragFetch(url: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  try {
    const token = await auth?.currentUser?.getIdToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  } catch {
    // Non-fatal: server decides whether auth is required
  }
  return fetch(url, { ...init, headers });
}

/** A Vercel aceita no máximo ~4,5 MB por envio: obras grandes vão em partes de até 2,5 MB. */
const MAX_PART_BYTES = 2_500_000;
const byteLen = (t: string) => new TextEncoder().encode(t).length;

export function splitLargeText(text: string, maxBytes = MAX_PART_BYTES): string[] {
  if (byteLen(text) <= maxBytes) return [text];
  const pack = (pieces: string[], sep: string): string[] => {
    const out: string[] = [];
    let cur = '';
    for (const p of pieces) {
      const cand = cur ? cur + sep + p : p;
      if (cur && byteLen(cand) > maxBytes) {
        out.push(cur);
        cur = p;
      } else {
        cur = cand;
      }
    }
    if (cur) out.push(cur);
    return out;
  };
  // 1º por títulos de parte (# ), 2º por capítulos (## ), 3º por parágrafos
  let parts = pack(text.split(/\n(?=# )/), '\n');
  for (const sep of ['\n(?=## )', '\n\n']) {
    parts = parts.flatMap((p) => (byteLen(p) > maxBytes ? pack(p.split(new RegExp(sep)), sep === '\n\n' ? '\n\n' : '\n') : [p]));
  }
  return parts;
}

/** Envia uma obra, tentando de novo em falha passageira. Reenviar não duplica: o servidor reconhece o texto. */
async function postIngest(body: unknown): Promise<{ ok: boolean; status: number; data: any }> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await ragFetch('/api/rag?action=ingest', { method: 'POST', body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (res.status < 500 || attempt >= 2) return { ok: res.ok, status: res.status, data };
    } catch (err) {
      if (attempt >= 2) return { ok: false, status: 0, data: { error: 'Sem conexão com o servidor.' } };
    }
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
}

const plain = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

function makeLocalId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/** O nome guardado no banco não muda; só o jeito de mostrar. */
const areaLabel = (area: string) => area.replace(/^Simbolismo e/, 'Sinais e');

export const KnowledgeBrain: React.FC = () => {
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthReady(true); }), []);
  const [activeTab, setActiveTab] = useState<TabKey>('ingest');
  const [readingPdf, setReadingPdf] = useState(false);
  const [localPreviewMode, setLocalPreviewMode] = useState(false);
  const [catalog, setCatalog] = useState<RagBookRecord[]>([]);
  const [crossRefsCount, setCrossRefsCount] = useState(0);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerInfo, setBannerInfo] = useState<string | null>(null);

  // Batch Ingest state
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [edition, setEdition] = useState('');
  const [language, setLanguage] = useState('pt-BR');
  const [tradition, setTradition] = useState<ReligiousArea>('Umbanda');
  const [secondaryTraditions, setSecondaryTraditions] = useState<ReligiousArea[]>([]);
  const [sourceKind, setSourceKind] = useState<RagSourceKind>('obra_integral');
  const [epistemicDefault, setEpistemicDefault] = useState<EpistemicDefault>('expressao_autor');
  const [content, setContent] = useState('');
  const [notes, setNotes] = useState('');
  const [queue, setQueue] = useState<QueuedBookItem[]>([]);
  const [ingesting, setIngesting] = useState(false);
  const [embedding, setEmbedding] = useState(false);
  const [searchPending, setSearchPending] = useState(false);
  const [storage, setStorage] = useState('');
  const [embedProgress, setEmbedProgress] = useState<string | null>(null);
  const [lastIngestResult, setLastIngestResult] = useState<IngestResultSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Catalog state
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogAreaFilter, setCatalogAreaFilter] = useState<ReligiousArea | 'ALL'>('ALL');
  const [selectedBook, setSelectedBook] = useState<RagBookRecord | null>(null);
  const [selectedChunks, setSelectedChunks] = useState<RagChunk[]>([]);
  const [loadingBook, setLoadingBook] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Deep Query state
  const [queryText, setQueryText] = useState('');
  const [queryTraditions, setQueryTraditions] = useState<ReligiousArea[]>([]);
  const [useAiSynthesis, setUseAiSynthesis] = useState(false);
  const [querying, setQuerying] = useState(false);
  const [queryResult, setQueryResult] = useState<RagDeepQueryResponse | null>(null);

  // Audit state
  const [auditReport, setAuditReport] = useState<RagAuditReport | null>(null);
  const [auditing, setAuditing] = useState(false);

  // Memory Export/Import state
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    importedBooks: number;
    skippedDuplicates: number;
    totalCatalogBooks: number;
  } | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const loadCatalogData = useCallback(async () => {
    setLoadingCatalog(true);
    setBannerError(null);
    try {
      const res = await ragFetch('/api/rag?action=catalog');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Falha ao carregar o catálogo do Cérebro RAG.');
      }
      setLocalPreviewMode(Boolean(data.localPreviewMode));
      setSearchPending(Boolean(data.searchPending));
      setStorage(String(data.storage || ''));
      setCatalog(Array.isArray(data.catalog) ? data.catalog : []);
      setCrossRefsCount(Number(data.crossReferencesCount || 0));
    } catch (err: any) {
      setBannerError(err?.message || 'Erro ao conectar ao servidor RAG.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  // Espera o login carregar: antes disso o servidor recusaria o pedido.
  useEffect(() => {
    if (authReady) void loadCatalogData();
  }, [authReady, user?.uid, loadCatalogData]);

  const stats = useMemo(() => {
    const totalChunks = catalog.reduce((sum, b) => sum + (b.chunkCount || 0), 0);
    const areasCovered = new Set(catalog.map((b) => b.tradition)).size;
    const alerts = catalog.reduce(
      (sum, b) => sum + (b.ocrWarnings?.length || 0) + (b.missingPages?.length ? 1 : 0),
      0
    );
    return {
      books: catalog.length,
      chunks: totalChunks,
      areasCovered,
      crossRefs: crossRefsCount,
      alerts,
    };
  }, [catalog, crossRefsCount]);

  const filteredCatalog = useMemo(() => {
    const term = catalogSearch.trim().toLowerCase();
    return catalog.filter((b) => {
      if (catalogAreaFilter !== 'ALL' && b.tradition !== catalogAreaFilter && !b.secondaryTraditions.includes(catalogAreaFilter)) {
        return false;
      }
      if (!term) return true;
      return (
        b.title.toLowerCase().includes(term) ||
        b.author.toLowerCase().includes(term) ||
        b.tradition.toLowerCase().includes(term) ||
        b.topConcepts.some((c) => c.toLowerCase().includes(term))
      );
    });
  }, [catalog, catalogAreaFilter, catalogSearch]);

  const toggleSecondaryTradition = (area: ReligiousArea) => {
    setSecondaryTraditions((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : prev.length < 5 ? [...prev, area] : prev
    );
  };

  const toggleQueryTradition = (area: ReligiousArea) => {
    setQueryTraditions((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  };

  const handleAddToQueue = () => {
    setBannerError(null);
    setBannerInfo(null);
    if (title.trim().length < 2) {
      setBannerError('Informe o título da obra antes de adicionar ao lote.');
      return;
    }
    if (content.trim().length < 40) {
      setBannerError('O texto precisa ter pelo menos 40 caracteres para ser fragmentado.');
      return;
    }
    const item: QueuedBookItem = {
      localId: makeLocalId(),
      title: title.trim(),
      author: author.trim(),
      edition: edition.trim(),
      language: language.trim() || 'pt-BR',
      tradition,
      secondaryTraditions: secondaryTraditions.filter((t) => t !== tradition),
      sourceKind,
      epistemicDefault,
      content: content.trim(),
      notes: notes.trim(),
    };
    setQueue((prev) => [...prev, item]);
    setTitle('');
    setAuthor('');
    setEdition('');
    setContent('');
    setNotes('');
    setBannerInfo(`"${item.title}" adicionado à fila do lote.`);
  };

  /** Lê um PDF no navegador e devolve as obras já com a ficha preenchida sozinha. */
  const preparePdf = async (file: File): Promise<QueuedBookItem[]> => {
    setBannerInfo(`Abrindo ${file.name}...`);
    const { readPdf } = await import('../utils/pdfReader.js');
    const { pages, info } = await readPdf(file, (n, total) => setBannerInfo(`Lendo ${file.name}: página ${n} de ${total}...`));
    const book = buildPdfBook(pages);
    if (book.parts.length === 0 || book.pagesWithoutText > book.totalPages * 0.5) {
      throw new Error('este PDF parece ser escaneado (só imagens). O site ainda não lê esse tipo. Use um PDF em que dê para selecionar o texto.');
    }

    setBannerInfo('Preenchendo título, autor e tradição...');
    const res = await ragFetch('/api/rag?action=describe', {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name.slice(0, 300),
        opening: book.opening,
        parts: book.parts.slice(0, 60).map((p) => ({
          heading: p.heading.slice(0, 300),
          headings: p.headings.slice(0, 30).map((h) => h.slice(0, 200)),
          sample: p.content.slice(0, 1200),
        })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) throw new Error(data?.error || 'só o administrador pode enviar livros.');
    const ai = res.ok ? data.description : null;

    const bookTitle: string = ai?.title || info.title || file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
    const titles = partTitles(bookTitle, book.parts);
    const missing = book.pagesWithoutText ? ` ${book.pagesWithoutText} página(s) sem texto legível.` : '';
    return book.parts.map((p, i) => ({
      localId: makeLocalId(),
      title: titles[i],
      author: ai?.author || info.author,
      edition: ai?.edition || '',
      language: ai?.language || 'pt-BR',
      tradition: ai?.traditions?.[i] || tradition,
      secondaryTraditions: [],
      sourceKind: 'obra_integral' as const,
      epistemicDefault: 'expressao_autor' as const,
      content: p.content,
      notes: `Lido do PDF ${file.name}.${ai ? ' Ficha preenchida sozinha.' : ' Ficha incompleta: confira.'}${missing}`.slice(0, 1000),
    }));
  };

  /** Só o PDF: lê, preenche e envia. Para antes de enviar se houver dúvida. */
  const handlePdfFiles = async (files: File[]) => {
    setReadingPdf(true);
    const ready: QueuedBookItem[] = [];
    const doubts: string[] = [];
    const failures: string[] = [];
    try {
      for (const file of files) {
        try {
          const items = await preparePdf(file);
          const base = plain(items[0].title.split(' — ')[0]);
          if (catalog.some((b) => plain(b.title.split(' — ')[0]) === base)) doubts.push(`"${items[0].title.split(' — ')[0]}" parece já estar no Cérebro`);
          if (items[0].notes.includes('Ficha incompleta')) doubts.push(`não consegui preencher a ficha de "${file.name}"`);
          ready.push(...items);
        } catch (err: any) {
          failures.push(`${file.name}: ${err?.message || 'não foi possível ler.'}`);
        }
      }
    } finally {
      setReadingPdf(false);
    }
    setBannerInfo(null);
    if (ready.length > 0 && doubts.length === 0) {
      await handleIngestBatch(ready);
    } else if (ready.length > 0) {
      setQueue((prev) => [...prev, ...ready]);
      failures.unshift(`Ainda não enviei: ${doubts.join('; ')}. Confira a fila e clique em "Processar lote" se quiser enviar mesmo assim.`);
    }
    if (failures.length > 0) setBannerError(failures.join(' '));
  };

  const handleFilesSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected: File[] = Array.from(event.target.files || []);
    const pdfs = selected.filter((f) => /\.pdf$/i.test(f.name));
    const files = selected.filter((f) => /\.(txt|md|json)$/i.test(f.name));
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (pdfs.length > 0) {
      setBannerError(null);
      await handlePdfFiles(pdfs);
    }
    if (selected.length > pdfs.length + files.length) {
      setBannerError('Use arquivos PDF, TXT, MD ou JSON. Os outros foram ignorados.');
    }
    if (files.length === 0) return;
    setBannerInfo(null);

    const added: QueuedBookItem[] = [];
    for (const file of files) {
      try {
        const raw = await file.text();
        let itemTitle = file.name.replace(/\.(txt|md|json)$/i, '').replace(/[_-]+/g, ' ').trim();
        let itemText = raw;
        let itemAuthor = author.trim();
        let itemEdition = edition.trim();
        let itemTradition: ReligiousArea = tradition;
        let itemSourceKind: RagSourceKind = sourceKind;
        let itemNotes = notes.trim();

        if (file.name.toLowerCase().endsWith('.json')) {
          try {
            const parsed = JSON.parse(raw);
            if (typeof parsed.content === 'string') {
              itemText = parsed.content;
              itemTitle = typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : itemTitle;
              itemAuthor = typeof parsed.author === 'string' ? parsed.author : itemAuthor;
              itemEdition = typeof parsed.edition === 'string' ? parsed.edition : itemEdition;
              if (RELIGIOUS_AREAS.includes(parsed.tradition)) itemTradition = parsed.tradition;
              if (['obra_integral', 'trecho', 'resumo'].includes(parsed.sourceKind)) itemSourceKind = parsed.sourceKind;
              if (typeof parsed.notes === 'string') itemNotes = parsed.notes;
            }
          } catch {
            // Treat as plain text if JSON isn't a book envelope
          }
        }

        if (itemText.trim().length < 40) {
          setBannerError(`O arquivo "${file.name}" tem menos de 40 caracteres e foi ignorado.`);
          continue;
        }

        added.push({
          localId: makeLocalId(),
          title: itemTitle || 'Obra sem título',
          author: itemAuthor,
          edition: itemEdition,
          language: language.trim() || 'pt-BR',
          tradition: itemTradition,
          secondaryTraditions: secondaryTraditions.filter((t) => t !== itemTradition),
          sourceKind: itemSourceKind,
          epistemicDefault,
          content: itemText.trim(),
          notes: itemNotes,
            });
      } catch {
        setBannerError(`Não foi possível ler o arquivo "${file.name}".`);
      }
    }

    if (added.length > 0) {
      setQueue((prev) => [...prev, ...added]);
      setBannerInfo(`${added.length} arquivo(s) carregado(s) na fila do lote.`);
    }
  };

  const handleIngestBatch = async (direct?: QueuedBookItem[]) => {
    setBannerError(null);
    setBannerInfo(null);
    setLastIngestResult(null);

    const payloadItems =
      direct ? direct : queue.length > 0
        ? queue
        : title.trim().length >= 2 && content.trim().length >= 40
        ? [
            {
              localId: 'inline',
              title: title.trim(),
              author: author.trim(),
              edition: edition.trim(),
              language: language.trim() || 'pt-BR',
              tradition,
              secondaryTraditions: secondaryTraditions.filter((t) => t !== tradition),
              sourceKind,
              epistemicDefault,
              content: content.trim(),
              notes: notes.trim(),
                    },
          ]
        : [];

    if (payloadItems.length === 0) {
      setBannerError('Adicione pelo menos uma obra à fila ou preencha título e texto (mín. 40 caracteres).');
      return;
    }

    let stored = false;
    setIngesting(true);
    try {
      // Cada obra vai num envio separado; obras grandes são divididas em partes.
      const expanded = payloadItems.flatMap((it) => {
        const parts = splitLargeText(it.content);
        return parts.map((part, k) => ({
          ...it,
          title: parts.length > 1 ? `${it.title} — parte ${k + 1} de ${parts.length}` : it.title,
          content: part,
        }));
      });
      const activeBatch = batchId.trim() || `lote_${Date.now()}`;
      const total: IngestResultSummary = { batchId: activeBatch, processed: [], duplicates: [], errors: [] };

      for (let k = 0; k < expanded.length; k++) {
        const it = expanded[k];
        setBannerInfo(`Enviando ${k + 1} de ${expanded.length}: ${it.title}...`);
        const { ok, status, data } = await postIngest({
            batchId: activeBatch,
            items: [
              {
                title: it.title.slice(0, 200),
                author: it.author || undefined,
                edition: it.edition || undefined,
                language: it.language || 'pt-BR',
                tradition: it.tradition,
                secondaryTraditions: it.secondaryTraditions,
                sourceKind: it.sourceKind,
                epistemicDefault: it.epistemicDefault,
                content: it.content,
                notes: it.notes || undefined,
              },
            ],
        });
        if (!ok) {
          total.errors.push({ title: it.title, error: data?.error || `Erro ${status} ao enviar.` });
          continue;
        }
        total.processed.push(...(data.processed || []));
        total.duplicates.push(...(data.duplicates || []));
        total.errors.push(...(data.errors || []));
      }

      setLastIngestResult(total);
      // O que falhou fica na fila para tentar de novo.
      const failed = new Set(total.errors.map((e) => e.title));
      const retry = expanded.filter((it) => failed.has(it.title)).map((it) => ({ ...it, localId: makeLocalId() }));
      setQueue((prev) => (direct ? [...prev, ...retry] : retry));
      setTitle('');
      setAuthor('');
      setEdition('');
      setContent('');
      setNotes('');
      setBannerInfo(
        `Lote ${activeBatch} processado: ${total.processed.length} obra(s)/parte(s) guardada(s)` +
          (total.errors.length ? `, ${total.errors.length} com erro.` : '.')
      );
      await loadCatalogData();
      stored = total.processed.length > 0;
    } catch (err: any) {
      setBannerError(err?.message || 'Falha ao enviar lote para o Cérebro RAG.');
    } finally {
      setIngesting(false);
    }
    if (stored) await handlePrepareSearch();
  };

  /** Prepara a busca (palavras e significado) passo a passo, até terminar. Continua de onde parou. */
  const handlePrepareSearch = async () => {
    setBannerError(null);
    setEmbedding(true);
    try {
      for (let pauses = 0; ; ) {
        const res = await ragFetch('/api/rag?action=prepare', { method: 'POST', body: '{}' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || `Erro ${res.status} ao preparar a busca. Clique de novo para continuar.`);
        setEmbedProgress(data.message);
        if (data.done) break;
        if (data.wait) {
          if (++pauses > 10) throw new Error('O leitor atingiu o limite de uso. Tente de novo mais tarde: continua de onde parou.');
          setEmbedProgress(`${data.message} Continuo sozinho em 1 minuto. Deixe a página aberta.`);
          await new Promise((r) => setTimeout(r, 65_000));
        } else {
          pauses = 0;
        }
      }
      await loadCatalogData();
    } catch (err: any) {
      setBannerError(err?.message || 'Falha ao preparar a busca.');
    } finally {
      setEmbedding(false);
    }
  };

  const handleInspectBook = async (book: RagBookRecord) => {
    setSelectedBook(book);
    setSelectedChunks([]);
    setLoadingBook(true);
    setBannerError(null);
    try {
      const res = await ragFetch(`/api/rag?action=book&bookId=${encodeURIComponent(book.bookId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Erro ao carregar fragmentos da obra.');
      setSelectedBook(data.book);
      setSelectedChunks(Array.isArray(data.chunks) ? data.chunks : []);
    } catch (err: any) {
      setBannerError(err?.message || 'Falha ao carregar obra.');
    } finally {
      setLoadingBook(false);
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    setDeletingId(bookId);
    setBannerError(null);
    try {
      const res = await ragFetch('/api/rag?action=delete', {
        method: 'POST',
        body: JSON.stringify({ bookId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Falha ao remover obra.');
      setConfirmDeleteId(null);
      if (selectedBook?.bookId === bookId) {
        setSelectedBook(null);
        setSelectedChunks([]);
      }
      setBannerInfo('Obra removida do catálogo e grafo de conceitos reconstruído.');
      await loadCatalogData();
    } catch (err: any) {
      setBannerError(err?.message || 'Erro ao remover obra.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeepQuery = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (queryText.trim().length < 2) {
      setBannerError('Digite pelo menos 2 caracteres para executar a CONSULTA PROFUNDA.');
      return;
    }
    setQuerying(true);
    setBannerError(null);
    try {
      const res = await ragFetch('/api/rag?action=query', {
        method: 'POST',
        body: JSON.stringify({
          query: queryText.trim(),
          traditions: queryTraditions.length > 0 ? queryTraditions : undefined,
          limit: 12,
          useAiSynthesis,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Falha ao executar CONSULTA PROFUNDA.');
      setQueryResult(data);
    } catch (err: any) {
      setBannerError(err?.message || 'Erro na consulta.');
    } finally {
      setQuerying(false);
    }
  };

  const handleAuditBrain = async () => {
    setAuditing(true);
    setBannerError(null);
    try {
      const res = await ragFetch('/api/rag?action=audit');
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Falha ao auditar o cérebro.');
      setAuditReport(data.audit);
    } catch (err: any) {
      setBannerError(err?.message || 'Erro ao executar AUDITORIA.');
    } finally {
      setAuditing(false);
    }
  };

  const handleExportMemory = async () => {
    setExporting(true);
    setBannerError(null);
    try {
      const get = async (url: string) => {
        const res = await ragFetch(url);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Falha ao exportar memória.');
        return data;
      };
      let bundle: any;
      if (storage === 'firestore') {
        // Uma obra por vez: o acervo inteiro não cabe numa resposta.
        bundle = { schemaVersion: '1.0', exportedAt: new Date().toISOString(), catalog: [], chunks: {} };
        for (const [i, book] of catalog.entries()) {
          setBannerInfo(`Baixando ${i + 1} de ${catalog.length}: ${book.title}...`);
          const one = await get(`/api/rag?action=export&bookId=${encodeURIComponent(book.bookId)}`);
          bundle.catalog.push(...one.catalog);
          Object.assign(bundle.chunks, one.chunks);
        }
      } else {
        bundle = await get('/api/rag?action=export');
      }
      const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cerebro_religioso_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setBannerInfo('Memória portátil exportada em JSON com catálogo, fragmentos, grafo e auditoria.');
    } catch (err: any) {
      setBannerError(err?.message || 'Erro ao exportar memória.');
    } finally {
      setExporting(false);
    }
  };

  const handleImportMemoryFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setBannerError(null);
    setImportSummary(null);
    try {
      const raw = await file.text();
      const bundle = JSON.parse(raw);
      if (!Array.isArray(bundle?.catalog)) throw new Error('Arquivo de memória inválido.');
      const summary = { importedBooks: 0, skippedDuplicates: 0, totalCatalogBooks: 0 };
      for (const [i, book] of bundle.catalog.entries()) {
        setBannerInfo(`Restaurando ${i + 1} de ${bundle.catalog.length}: ${book?.title || ''}...`);
        const one = { schemaVersion: bundle.schemaVersion, catalog: [book], chunks: { [book?.bookId]: bundle.chunks?.[book?.bookId] || [] } };
        const res = await ragFetch('/api/rag?action=import', { method: 'POST', body: JSON.stringify({ bundle: one }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Falha ao importar memória.');
        summary.importedBooks += data.importedBooks || 0;
        summary.skippedDuplicates += data.skippedDuplicates || 0;
        summary.totalCatalogBooks = data.totalCatalogBooks || 0;
      }
      setImportSummary(summary);
      setBannerInfo('Memória restaurada sem apagar obras já existentes. Clique em "Preparar busca" na aba Ingerir Lote.');
      await loadCatalogData();
    } catch (err: any) {
      setBannerError(err?.message || 'Arquivo JSON inválido ou incompatível.');
    } finally {
      setImporting(false);
      if (importFileRef.current) importFileRef.current.value = '';
    }
  };

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'ingest', label: 'Ingerir Lote', icon: <Upload className="h-4 w-4" /> },
    { key: 'catalog', label: 'Catálogo Mestre', icon: <BookOpen className="h-4 w-4" /> },
    { key: 'query', label: 'CONSULTA PROFUNDA', icon: <Search className="h-4 w-4" /> },
    { key: 'audit', label: 'AUDITAR CÉREBRO', icon: <ShieldCheck className="h-4 w-4" /> },
    { key: 'memory', label: 'EXPORTAR MEMÓRIA', icon: <Database className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 text-white">
      {/* Header */}
      <div className="rounded-3xl border border-[#D4AF37]/40 bg-[#0d0608]/95 p-6 shadow-[0_0_40px_rgba(153,27,27,0.22)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-xs font-medium text-[#F5D67A]">
              Memória RAG persistente · 17 áreas religiosas separadas
            </p>
            <h1 className="mt-1 font-serif text-2xl font-bold text-white md:text-3xl">
              Cérebro Central de Conhecimento Religioso
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-300">
              Indexação progressiva em lotes com preservação de capítulos, seções, páginas, referências,
              detecção de duplicatas, alertas de OCR e separação rigorosa entre doutrinas e camadas epistêmicas.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadCatalogData()}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/45 bg-black/60 px-4 py-2 text-xs font-semibold text-[#F5D67A] transition-colors hover:bg-red-950/60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingCatalog ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>

        {localPreviewMode && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
            Modo local ativo (Firebase independente ainda não configurado). As obras enviadas ficam salvas em{' '}
            <span className="font-mono text-[#F5D67A]">data/rag-brain/</span> e podem ser exportadas em JSON a qualquer momento.
          </div>
        )}

        {/* Stats Row */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-2xl border border-white/10 bg-black/50 p-3.5">
            <p className="text-[11px] text-gray-400">Livros catalogados</p>
            <p className="mt-1 font-serif text-2xl font-bold text-[#F5D67A] tabular-nums">{stats.books}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/50 p-3.5">
            <p className="text-[11px] text-gray-400">Fragmentos indexados</p>
            <p className="mt-1 font-serif text-2xl font-bold text-white tabular-nums">{stats.chunks}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/50 p-3.5">
            <p className="text-[11px] text-gray-400">Áreas cobertas</p>
            <p className="mt-1 font-serif text-2xl font-bold text-white tabular-nums">
              {stats.areasCovered} <span className="text-sm font-normal text-gray-400">/ {RELIGIOUS_AREAS.length}</span>
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/50 p-3.5">
            <p className="text-[11px] text-gray-400">Relações cruzadas</p>
            <p className="mt-1 font-serif text-2xl font-bold text-white tabular-nums">{stats.crossRefs}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/50 p-3.5">
            <p className="text-[11px] text-gray-400">Alertas OCR / páginas</p>
            <p className={`mt-1 font-serif text-2xl font-bold tabular-nums ${stats.alerts > 0 ? 'text-orange-300' : 'text-emerald-300'}`}>
              {stats.alerts}
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Banners */}
      {bannerError && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-700/70 bg-red-950/50 px-4 py-3 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{bannerError}</span>
        </div>
      )}
      {bannerInfo && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-700/70 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{bannerInfo}</span>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-red-900/40 pb-3">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                if (tab.key === 'audit' && !auditReport) {
                  void handleAuditBrain();
                }
              }}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'border-[#D4AF37] bg-gradient-to-r from-red-900/90 to-red-800/80 text-[#F5D67A] shadow-[0_0_20px_rgba(220,38,38,0.3)]'
                  : 'border-white/10 bg-black/50 text-gray-300 hover:border-red-800/60 hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: INGERIR LOTE */}
      {activeTab === 'ingest' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="rounded-2xl border border-red-900/45 bg-[#0e0709]/90 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#F5D67A]">Enviar livro ou lote progressivo</h2>
                <p className="text-xs text-gray-400">
                  Escolha o PDF e pronto: o site lê o livro, preenche a ficha e guarda sozinho. Também aceita TXT, MD e JSON. Nada que já está no Cérebro é apagado.
                </p>
              </div>
              <label className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border border-[#D4AF37]/70 bg-gradient-to-r from-red-800 to-red-600 px-5 py-3 text-sm font-bold text-white hover:brightness-110 ${readingPdf || ingesting ? 'pointer-events-none opacity-60' : ''}`}>
                {readingPdf || ingesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                <span>{readingPdf ? 'Lendo o livro...' : ingesting ? 'Guardando o livro...' : 'Escolher PDF do livro'}</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  disabled={readingPdf || ingesting || !user}
                  accept=".pdf,.txt,.md,.json"
                  className="hidden"
                  onChange={handleFilesSelected}
                />
              </label>
            </div>

            <details className="mt-5 rounded-xl border border-white/10 px-4 py-3">
              <summary className="cursor-pointer text-sm text-gray-300">Preencher à mão (opcional, para colar um texto)</summary>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-300">Título da obra *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: O Evangelho Segundo o Espiritismo"
                  className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white placeholder:text-gray-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-300">Autor</label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Ex.: Allan Kardec"
                  className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white placeholder:text-gray-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-300">Edição / Ano</label>
                <input
                  type="text"
                  value={edition}
                  onChange={(e) => setEdition(e.target.value)}
                  placeholder="Ex.: 3ª ed., 1866"
                  className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white placeholder:text-gray-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-300">Idioma</label>
                <input
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  placeholder="pt-BR"
                  className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white placeholder:text-gray-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-300">Área / Tradição principal *</label>
                <select
                  value={tradition}
                  onChange={(e) => setTradition(e.target.value as ReligiousArea)}
                  className="w-full rounded-xl border border-white/15 bg-black/80 px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                >
                  {RELIGIOUS_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {areaLabel(area)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-300">Tipo de fonte</label>
                <select
                  value={sourceKind}
                  onChange={(e) => setSourceKind(e.target.value as RagSourceKind)}
                  className="w-full rounded-xl border border-white/15 bg-black/80 px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="obra_integral">Obra integral</option>
                  <option value="trecho">Trecho / capítulo</option>
                  <option value="resumo">Resumo (não marca obra como integral)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-300">Camada epistêmica padrão</label>
                <select
                  value={epistemicDefault}
                  onChange={(e) => setEpistemicDefault(e.target.value as EpistemicDefault)}
                  className="w-full rounded-xl border border-white/15 bg-black/80 px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="expressao_autor">Expressão do autor</option>
                  <option value="interpretacao_tradicao">Interpretação de tradição</option>
                  <option value="interpretacao_academica">Interpretação acadêmica</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-300">Identificador do lote (opcional)</label>
                <input
                  type="text"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  placeholder="Ex.: lote_01_umbanda"
                  className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white placeholder:text-gray-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4">
              <p className="mb-1.5 text-xs font-medium text-gray-300">Tradições secundárias (opcional, até 5)</p>
              <div className="flex flex-wrap gap-1.5">
                {RELIGIOUS_AREAS.filter((a) => a !== tradition).map((area) => {
                  const selected = secondaryTraditions.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleSecondaryTradition(area)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#D4AF37] bg-amber-950/50 text-[#F5D67A]'
                          : 'border-white/10 bg-black/40 text-gray-400 hover:border-white/25 hover:text-gray-200'
                      }`}
                    >
                      {areaLabel(area)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-gray-300">
                Texto original (use marcadores como <span className="font-mono">Capítulo 1</span> e <span className="font-mono">[Página 12]</span> para rastreabilidade exata)
              </label>
              <textarea
                rows={8}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Cole aqui o texto integral, trecho ou resumo da obra..."
                className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 font-mono text-xs leading-relaxed text-white placeholder:text-gray-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-medium text-gray-300">Observações bibliográficas (opcional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tradução, procedência do arquivo, lacunas conhecidas..."
                className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2 text-xs text-white placeholder:text-gray-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>


            </details>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleAddToQueue}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-black/70 px-4 py-2 text-xs font-bold text-[#F5D67A] hover:bg-red-950/60 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Adicionar à fila do lote</span>
              </button>
              <button
                type="button"
                disabled={ingesting}
                onClick={() => void handleIngestBatch()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-red-800 via-red-700 to-amber-600 px-5 py-2 text-xs font-bold text-white shadow-[0_0_24px_rgba(220,38,38,0.35)] hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {ingesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
                <span>{ingesting ? 'Indexando lote...' : queue.length > 0 ? `Processar lote (${queue.length})` : 'Processar obra agora'}</span>
              </button>
              <button
                type="button"
                disabled={embedding || ingesting}
                onClick={() => void handlePrepareSearch()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-black/70 px-4 py-2 text-xs font-bold text-[#F5D67A] hover:bg-red-950/60 disabled:opacity-60 cursor-pointer"
              >
                {embedding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
                <span>{embedding ? 'Preparando a busca...' : searchPending ? 'Preparar busca (falta terminar)' : 'Preparar busca'}</span>
              </button>
            </div>
            {embedProgress && <p className="mt-3 text-xs text-[#F5D67A]">{embedProgress}</p>}
          </div>

          {/* Right Panel: Queue & Ingestion Report */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-[#0e0709]/90 p-5">
              <h3 className="font-serif text-base font-bold text-white">Fila do lote ({queue.length})</h3>
              {queue.length === 0 ? (
                <p className="mt-2 text-xs text-gray-400">
                  Nenhum item enfileirado ainda. Você pode escolher vários PDFs de uma vez.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {queue.map((item) => (
                    <div key={item.localId} className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-black/50 p-3 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">{item.title}</p>
                        <p className="mt-0.5 text-[11px] text-gray-400">
                          {areaLabel(item.tradition)} · {item.sourceKind} · {item.content.length.toLocaleString('pt-BR')} chars
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQueue((prev) => prev.filter((q) => q.localId !== item.localId))}
                        className="rounded-lg p-1 text-gray-400 hover:bg-red-950/60 hover:text-red-300 cursor-pointer"
                        aria-label="Remover da fila"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {lastIngestResult && (
              <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#0e0709]/90 p-5">
                <h3 className="font-serif text-base font-bold text-[#F5D67A]">
                  Resultado do lote {lastIngestResult.batchId}
                </h3>
                <div className="mt-3 space-y-2.5 text-xs">
                  {lastIngestResult.processed.map((book) => (
                    <div key={book.bookId} className="rounded-xl border border-white/10 bg-black/50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">{book.title}</span>
                        <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[book.status]}`}>
                          {STATUS_LABELS[book.status]}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-gray-400">
                        {areaLabel(book.tradition)} · {book.chunkCount} fragmentos · {book.chaptersCount} cap. · {book.pageCountDetected} pág.
                      </p>
                      {book.duplicateOf && (
                        <p className="mt-1 text-[11px] text-amber-300">Duplicata exata detectada (ref.: {book.duplicateOf}).</p>
                      )}
                      {book.missingPages.length > 0 && (
                        <p className="mt-1 text-[11px] text-orange-300">Páginas ausentes: {book.missingPages.join(', ')}.</p>
                      )}
                      {book.ocrWarnings.length > 0 && (
                        <p className="mt-1 text-[11px] text-orange-300">{book.ocrWarnings.length} alerta(s) de qualidade/OCR.</p>
                      )}
                    </div>
                  ))}
                  {lastIngestResult.errors.map((err, i) => (
                    <div key={`${err.title}-${i}`} className="rounded-xl border border-red-800/60 bg-red-950/40 p-3 text-red-200">
                      <span className="font-semibold">{err.title}:</span> {err.error}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CATÁLOGO MESTRE */}
      {activeTab === 'catalog' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0e0709]/90 p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Filtrar por título, autor ou conceito..."
                className="w-full rounded-xl border border-white/15 bg-black/60 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-gray-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            <select
              value={catalogAreaFilter}
              onChange={(e) => setCatalogAreaFilter(e.target.value as ReligiousArea | 'ALL')}
              className="rounded-xl border border-white/15 bg-black/80 px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="ALL">Todas as 17 áreas ({catalog.length})</option>
              {RELIGIOUS_AREAS.map((area) => (
                <option key={area} value={area}>
                  {areaLabel(area)}
                </option>
              ))}
            </select>
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-black/40 p-10 text-center text-sm text-gray-400">
              {catalog.length === 0
                ? 'O catálogo ainda está vazio. Use a aba "Ingerir Lote" para adicionar suas primeiras obras reais.'
                : 'Nenhuma obra corresponde ao filtro selecionado.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.95fr_1.05fr]">
              <div className="space-y-3">
                {filteredCatalog.map((book) => {
                  const isSelected = selectedBook?.bookId === book.bookId;
                  return (
                    <div
                      key={book.bookId}
                      className={`rounded-2xl border p-4 transition-colors ${
                        isSelected
                          ? 'border-[#D4AF37] bg-red-950/35'
                          : 'border-white/10 bg-[#0e0709]/85 hover:border-red-900/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void handleInspectBook(book)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <h3 className="font-serif text-base font-bold text-white">{book.title}</h3>
                          <p className="mt-0.5 text-xs text-gray-400">
                            {book.author} {book.edition ? `· ${book.edition}` : ''} · {book.language}
                          </p>
                        </button>
                        <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[book.status]}`}>
                          {STATUS_LABELS[book.status]}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-300">
                        <span className="text-[#F5D67A]">{areaLabel(book.tradition)}</span>
                        <span>{book.chunkCount} fragmentos</span>
                        <span>{book.totalWords.toLocaleString('pt-BR')} palavras</span>
                        <span>{book.chaptersCount} cap.</span>
                      </div>

                      {(book.duplicateOf || book.missingPages.length > 0 || book.ocrWarnings.length > 0 || book.sourceKind === 'resumo') && (
                        <div className="mt-2 space-y-1 text-[11px]">
                          {book.sourceKind === 'resumo' && (
                            <p className="text-sky-300">Registrado apenas como resumo — não é obra integral.</p>
                          )}
                          {book.duplicateOf && (
                            <p className="text-amber-300">Duplicata de: {book.duplicateOf}</p>
                          )}
                          {book.missingPages.length > 0 && (
                            <p className="text-orange-300">Páginas faltantes: {book.missingPages.slice(0, 10).join(', ')}</p>
                          )}
                          {book.ocrWarnings.length > 0 && (
                            <p className="text-orange-300">{book.ocrWarnings.length} alerta(s) OCR</p>
                          )}
                        </div>
                      )}

                      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
                        <button
                          type="button"
                          onClick={() => void handleInspectBook(book)}
                          className="text-xs font-semibold text-[#F5D67A] hover:underline cursor-pointer"
                        >
                          Ver fragmentos e metadados
                        </button>
                        {confirmDeleteId === book.bookId ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={deletingId === book.bookId}
                              onClick={() => void handleDeleteBook(book.bookId)}
                              className="rounded-lg bg-red-800 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                            >
                              {deletingId === book.bookId ? 'Removendo...' : 'Confirmar exclusão'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[11px] text-gray-400 hover:text-white cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(book.bookId)}
                            className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remover</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0e0709]/90 p-5">
                {!selectedBook ? (
                  <div className="flex min-h-[240px] flex-col items-center justify-center text-center text-sm text-gray-400">
                    <FileText className="mb-2 h-8 w-8 text-gray-600" />
                    Selecione uma obra ao lado para inspecionar capítulos, alertas e fragmentos indexados.
                  </div>
                ) : (
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#F5D67A]">{selectedBook.title}</h3>
                    <p className="mt-1 text-xs text-gray-300">
                      {selectedBook.author} · {areaLabel(selectedBook.tradition)} · {EPISTEMIC_LABELS[selectedBook.epistemicDefault]}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-gray-500">ID: {selectedBook.bookId} · SHA-256: {selectedBook.sha256.slice(0, 16)}…</p>

                    {selectedBook.uninterpretableNotes.length > 0 && (
                      <div className="mt-3 rounded-xl border border-amber-700/50 bg-amber-950/30 p-3 text-xs text-amber-200">
                        {selectedBook.uninterpretableNotes.map((n, i) => (
                          <p key={i}>{n}</p>
                        ))}
                      </div>
                    )}

                    {selectedBook.chapters.length > 0 && (
                      <div className="mt-4">
                        <h4 className="text-xs font-bold text-gray-300">Capítulos detectados ({selectedBook.chapters.length})</h4>
                        <div className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                          {selectedBook.chapters.map((ch, idx) => (
                            <span key={`${ch}-${idx}`} className="rounded-md border border-white/10 bg-black/50 px-2 py-0.5 text-[11px] text-gray-300">
                              {ch}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-4">
                      <h4 className="text-xs font-bold text-gray-300">
                        Fragmentos extraídos (mostrando {selectedChunks.length} de {selectedBook.chunkCount})
                      </h4>
                      {loadingBook ? (
                        <div className="flex items-center gap-2 py-6 text-xs text-gray-400">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Carregando fragmentos...</span>
                        </div>
                      ) : (
                        <div className="mt-2 max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
                          {selectedChunks.map((chunk) => (
                            <div key={chunk.chunkId} className="rounded-xl border border-white/10 bg-black/55 p-3 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F5D67A]">
                                <span>{chunk.chapter} · {chunk.section}</span>
                                <span className="font-mono text-gray-400">
                                  {chunk.pageStart !== null
                                    ? `p. ${chunk.pageStart}${chunk.pageEnd && chunk.pageEnd !== chunk.pageStart ? `-${chunk.pageEnd}` : ''}`
                                    : 'p. n/i'} · chars {chunk.charStart}-{chunk.charEnd}
                                </span>
                              </div>
                              <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-gray-200">{chunk.text}</p>
                              {(chunk.concepts.length > 0 || chunk.symbols.length > 0 || chunk.places.length > 0) && (
                                <p className="mt-2 text-[10px] text-gray-400">
                                  {chunk.concepts.length > 0 ? `Conceitos: ${chunk.concepts.join(', ')} ` : ''}
                                  {chunk.symbols.length > 0 ? `| Sinais: ${chunk.symbols.join(', ')} ` : ''}
                                  {chunk.places.length > 0 ? `| Lugares: ${chunk.places.join(', ')}` : ''}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CONSULTA PROFUNDA */}
      {activeTab === 'query' && (
        <div className="mt-6 space-y-5">
          <form onSubmit={handleDeepQuery} className="rounded-2xl border border-red-900/45 bg-[#0e0709]/90 p-5">
            <h2 className="font-serif text-lg font-bold text-[#F5D67A]">CONSULTA PROFUNDA</h2>
            <p className="mt-1 text-xs text-gray-400">
              Busca com citações rastreáveis, separando estritamente cada tradição religiosa e cada camada epistêmica.
            </p>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Ex.: compare reencarnação, caridade e justiça entre tradições"
                className="flex-1 rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder:text-gray-500 focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="submit"
                disabled={querying}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-800 via-red-700 to-amber-600 px-5 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {querying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                <span>{querying ? 'Pesquisando...' : 'Executar consulta'}</span>
              </button>
            </div>

            <div className="mt-4">
              <p className="mb-1.5 text-xs font-medium text-gray-300">
                Filtrar tradições (vazio = pesquisar todas mantendo separação doutrinária):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {RELIGIOUS_AREAS.map((area) => {
                  const selected = queryTraditions.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleQueryTradition(area)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#D4AF37] bg-amber-950/55 text-[#F5D67A]'
                          : 'border-white/10 bg-black/40 text-gray-400 hover:border-white/25 hover:text-gray-200'
                      }`}
                    >
                      {areaLabel(area)}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-gray-300">
              <input
                type="checkbox"
                checked={useAiSynthesis}
                onChange={(e) => setUseAiSynthesis(e.target.checked)}
                className="h-4 w-4 accent-[#D4AF37]"
              />
              <Sparkles className="h-3.5 w-3.5 text-[#F5D67A]" />
              <span>Pedir um resumo feito só com as passagens encontradas</span>
            </label>
          </form>

          {queryResult && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-xs text-gray-300">
                <span>
                  Modo: <span className="font-mono text-[#F5D67A]">{queryResult.retrievalMode}</span> · {queryResult.totalChunksSearched} fragmentos pesquisados · {queryResult.hits.length} resultado(s)
                </span>
                {queryResult.aiModelUsed && (
                  <span className="text-emerald-300">Síntese gerada por {queryResult.aiModelUsed}</span>
                )}
              </div>

              {queryResult.knowledgeGaps.length > 0 && (
                <div className="rounded-2xl border border-amber-700/50 bg-amber-950/25 p-4 text-xs text-amber-200">
                  <h3 className="font-bold text-[#F5D67A]">Lacunas identificadas</h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4">
                    {queryResult.knowledgeGaps.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>
              )}

              {queryResult.epistemicBreakdown.inferenciaIa && (
                <div className="rounded-2xl border border-[#D4AF37]/50 bg-[#12080a] p-5">
                  <p className="text-[11px] font-bold text-[#F5D67A]">5. Resumo automático (feito das fontes abaixo)</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-gray-200">
                    {queryResult.epistemicBreakdown.inferenciaIa}
                  </p>
                </div>
              )}

              {queryResult.crossComparisons.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#0e0709]/90 p-4">
                  <h3 className="text-xs font-bold text-[#F5D67A]">4. Comparação entre fontes (sem fusão doutrinária)</h3>
                  <div className="mt-2 space-y-2 text-xs text-gray-300">
                    {queryResult.crossComparisons.map((c, i) => (
                      <div key={i} className="rounded-xl border border-white/10 bg-black/45 p-3">
                        <p className="font-semibold text-white">
                          {c.traditionA} × {c.traditionB}
                        </p>
                        <p className="mt-1 text-gray-300">{c.note}</p>
                        {c.sharedConcepts.length > 0 && (
                          <p className="mt-1 text-[11px] text-[#F5D67A]">Conceitos em comum: {c.sharedConcepts.join(', ')}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="font-serif text-base font-bold text-white">
                  Fontes recuperadas por camada epistêmica e tradição
                </h3>
                {queryResult.hits.map((hit) => (
                  <div key={hit.chunkId} className="rounded-2xl border border-white/10 bg-[#0e0709]/90 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#F5D67A]">{hit.citationLabel}</span>
                      <span className="rounded-md border border-white/15 bg-black/60 px-2 py-0.5 text-[10px] text-gray-300">
                        {EPISTEMIC_LABELS[hit.epistemicType]} · score {hit.score}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-gray-200">{hit.excerpt}</p>
                    <p className="mt-2 text-[11px] text-gray-400">
                      Tradição: <span className="text-gray-200">{areaLabel(hit.tradition)}</span> · Fonte: {hit.sourceKind} · Termos: {hit.matchedTerms.join(', ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: AUDITAR CÉREBRO */}
      {activeTab === 'audit' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-900/45 bg-[#0e0709]/90 p-5">
            <div>
              <h2 className="font-serif text-lg font-bold text-[#F5D67A]">AUDITAR CÉREBRO</h2>
              <p className="text-xs text-gray-400">
                Verificação real de integridade, cobertura das 17 áreas, duplicatas, páginas faltantes, alertas OCR e resumos.
              </p>
            </div>
            <button
              type="button"
              disabled={auditing}
              onClick={() => void handleAuditBrain()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-red-800 to-amber-600 px-4 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              {auditing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              <span>Executar auditoria agora</span>
            </button>
          </div>

          {auditReport && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#0e0709]/90 p-5 text-xs">
                <h3 className="font-serif text-base font-bold text-white">Resumo de integridade</h3>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-black/50 p-3">Obras: <strong className="text-[#F5D67A]">{auditReport.totalBooks}</strong></div>
                  <div className="rounded-xl bg-black/50 p-3">Fragmentos: <strong className="text-white">{auditReport.totalChunks}</strong></div>
                  <div className="rounded-xl bg-black/50 p-3">Palavras: <strong className="text-white">{auditReport.totalWords.toLocaleString('pt-BR')}</strong></div>
                  <div className="rounded-xl bg-black/50 p-3">Com embeddings: <strong className="text-white">{auditReport.booksWithEmbeddings}</strong></div>
                  <div className="rounded-xl bg-black/50 p-3">Relações cruzadas: <strong className="text-white">{auditReport.crossReferenceCount}</strong></div>
                  <div className="rounded-xl bg-black/50 p-3">Pares divergentes: <strong className="text-white">{auditReport.divergentPairsCount}</strong></div>
                </div>

                <h4 className="mt-4 font-bold text-gray-300">Status das obras</h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(Object.keys(auditReport.statusBreakdown) as RagBookRecord['status'][]).map((st) => (
                    <span key={st} className={`rounded-lg border px-2.5 py-1 text-[11px] ${STATUS_STYLES[st]}`}>
                      {STATUS_LABELS[st]}: {auditReport.statusBreakdown[st]}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0e0709]/90 p-5 text-xs">
                <h3 className="font-serif text-base font-bold text-white">Lacunas e alertas</h3>
                <div className="mt-3 space-y-2">
                  {auditReport.errors.length > 0 && (
                    <div className="rounded-xl border border-red-800/60 bg-red-950/40 p-3 text-red-200">
                      <strong>Erros estruturais:</strong> {auditReport.errors.join(' | ')}
                    </div>
                  )}
                  {auditReport.duplicateGroups.length > 0 && (
                    <div className="rounded-xl border border-amber-700/50 bg-amber-950/30 p-3 text-amber-200">
                      <strong>Duplicatas detectadas ({auditReport.duplicateGroups.length}):</strong>{' '}
                      {auditReport.duplicateGroups.map((d) => `${d.title} (≈ ${d.primaryBookId})`).join(', ')}
                    </div>
                  )}
                  {auditReport.summaryOnlyBooks.length > 0 && (
                    <div className="rounded-xl border border-sky-700/50 bg-sky-950/30 p-3 text-sky-200">
                      <strong>Apenas resumos ({auditReport.summaryOnlyBooks.length}):</strong>{' '}
                      {auditReport.summaryOnlyBooks.map((s) => s.title).join(', ')}
                    </div>
                  )}
                  {auditReport.missingPagesIssues.length > 0 && (
                    <div className="rounded-xl border border-orange-700/50 bg-orange-950/30 p-3 text-orange-200">
                      <strong>Páginas ausentes:</strong>{' '}
                      {auditReport.missingPagesIssues.map((m) => `${m.title} [${m.missingPages.join(', ')}]`).join('; ')}
                    </div>
                  )}
                  {auditReport.ocrIssues.length > 0 && (
                    <div className="rounded-xl border border-orange-700/50 bg-orange-950/30 p-3 text-orange-200">
                      <strong>Alertas de OCR ({auditReport.ocrIssues.length}):</strong>{' '}
                      {auditReport.ocrIssues.map((o) => `${o.title} (${o.warnings.length})`).join(', ')}
                    </div>
                  )}
                  {auditReport.gaps.map((gap, i) => (
                    <div key={i} className="rounded-xl border border-white/10 bg-black/50 p-3 text-gray-300">
                      {gap}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: EXPORTAR / IMPORTAR MEMÓRIA */}
      {activeTab === 'memory' && (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-red-900/45 bg-[#0e0709]/90 p-6">
            <h2 className="font-serif text-lg font-bold text-[#F5D67A]">EXPORTAR MEMÓRIA</h2>
            <p className="mt-2 text-xs leading-relaxed text-gray-300">
              Baixe um snapshot completo e portátil em JSON contendo catálogo mestre, todos os fragmentos,
              grafo de conceitos, relações cruzadas e o último relatório de auditoria.
            </p>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportMemory()}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-red-800 via-red-700 to-amber-600 px-5 py-2.5 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>{exporting ? 'Gerando snapshot...' : 'Baixar snapshot JSON'}</span>
            </button>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0e0709]/90 p-6">
            <h2 className="font-serif text-lg font-bold text-white">Restaurar / mesclar memória</h2>
            <p className="mt-2 text-xs leading-relaxed text-gray-300">
              Envie um snapshot JSON exportado anteriormente. Obras novas serão mescladas sem apagar livros já catalogados; duplicatas por ID ou SHA-256 são ignoradas automaticamente.
            </p>
            <label className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-black/70 px-5 py-2.5 text-xs font-bold text-[#F5D67A] hover:bg-red-950/60">
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              <span>{importing ? 'Mesclando...' : 'Importar snapshot JSON'}</span>
              <input
                ref={importFileRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleImportMemoryFile}
              />
            </label>

            {importSummary && (
              <div className="mt-4 rounded-xl border border-emerald-700/50 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                Obras importadas: <strong>{importSummary.importedBooks}</strong> · Duplicatas ignoradas:{' '}
                <strong>{importSummary.skippedDuplicates}</strong> · Total no catálogo:{' '}
                <strong>{importSummary.totalCatalogBooks}</strong>.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
