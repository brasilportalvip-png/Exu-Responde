import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs?worker';
import { itemsToLines, type PdfPage, type PdfRawItem } from './pdfBook.js';

export async function readPdf(file: Blob, onProgress: (page: number, total: number) => void): Promise<{ pages: PdfPage[]; info: { title: string; author: string } }> {
  const worker = new PdfWorker();
  GlobalWorkerOptions.workerPort = worker;
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await task.promise;
    const meta: any = await pdf.getMetadata().catch(() => null);
    const pages: PdfPage[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const height = page.getViewport({ scale: 1 }).height;
      const content = await page.getTextContent();
      pages.push({ height, lines: itemsToLines(content.items as PdfRawItem[], height) });
      page.cleanup();
      if (n % 20 === 0 || n === pdf.numPages) onProgress(n, pdf.numPages);
    }
    return { pages, info: { title: String(meta?.info?.Title || '').trim(), author: String(meta?.info?.Author || '').trim() } };
  } catch (err: any) {
    if (err?.name === 'PasswordException') throw new Error('Este PDF tem senha. Remova a senha e tente de novo.');
    throw err;
  } finally {
    await task.destroy().catch(() => {});
    worker.terminate();
    GlobalWorkerOptions.workerPort = null as any;
  }
}
