/** Cliente e modelos usados pelo Cérebro e pelas leituras, com texto inteiro ou nada. */
import { GoogleGenAI } from '@google/genai';
import { logger } from './logger.js';

let cliente: GoogleGenAI | null = null;
let chaveDoCliente = '';

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cliente || chaveDoCliente !== apiKey) {
    cliente = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
    chaveDoCliente = apiKey;
  }
  return cliente;
}

/** Os modelos da Vercel primeiro; se algum for aposentado, os estáveis continuam sendo tentados. */
export function runtimeModelChain(): string[] {
  return [
    ...new Set(
      [
        process.env.GEMINI_PRIMARY_MODEL?.trim(),
        process.env.GEMINI_SECONDARY_MODEL?.trim(),
        process.env.GEMINI_LITE_MODEL?.trim(),
        'gemini-3.6-flash',
        'gemini-3.5-flash',
        'gemini-3.5-flash-lite',
      ].filter((m): m is string => Boolean(m)),
    ),
  ];
}

/** Estes modelos pensam antes de escrever e o pensamento gasta o mesmo limite: sobra espaço para o texto sair inteiro. */
const FOLGA_DO_PENSAMENTO = 6000;

export function buildGenerationConfig(systemInstruction: string, temperature: number | undefined, maxTokens: number | undefined, withThinkingConfig: boolean): Record<string, unknown> {
  return {
    systemInstruction,
    temperature: temperature ?? 0.8,
    maxOutputTokens: (maxTokens ?? 1500) + FOLGA_DO_PENSAMENTO,
    ...(withThinkingConfig ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
  };
}

const statusDoErro = (e: any): number | undefined => {
  const n = Number(e?.status ?? e?.statusCode ?? e?.response?.status ?? e?.error?.code);
  return Number.isFinite(n) ? n : undefined;
};
const recusouPensamento = (e: any) => /thinking/i.test(String(e?.message || '')) && (statusDoErro(e) === 400 || /invalid_argument|400/i.test(String(e?.message || '')));

export class LeituraIndisponivel extends Error {
  constructor(public readonly falhas: Array<{ model: string; reason: string }>) {
    super('LEITURA_INDISPONIVEL');
  }
}

/**
 * Escreve a leitura. Texto cortado no meio nunca é entregue: tenta de novo com mais espaço e,
 * se não der, passa para o próximo modelo, até acabar o tempo.
 */
export async function escreverLeitura(p: {
  ai: Pick<GoogleGenAI, 'models'>;
  systemInstruction: string;
  prompt: string;
  tempoTotalMs: number;
  maxTokens?: number;
  /** Mais baixa, mais presa ao livro. */
  temperatura?: number;
}): Promise<{ texto: string; modelo: string; falhas: Array<{ model: string; reason: string }> }> {
  const inicio = Date.now();
  const resta = () => p.tempoTotalMs - (Date.now() - inicio);
  const falhas: Array<{ model: string; reason: string }> = [];

  for (const model of runtimeModelChain()) {
    let pensar = true;
    let espaco = 1;
    for (let tentativa = 0; tentativa < 3 && resta() > 2_000; tentativa++) {
      let relogio: ReturnType<typeof setTimeout> | undefined;
      try {
        const resposta: any = await Promise.race([
          p.ai.models.generateContent({
            model,
            contents: p.prompt,
            config: buildGenerationConfig(p.systemInstruction, p.temperatura ?? 0.8, (p.maxTokens ?? 1500) * espaco, pensar) as any,
          }),
          new Promise<never>((_, reject) => {
            relogio = setTimeout(() => reject(new Error('TIMEOUT')), Math.min(25_000, resta()));
          }),
        ]);
        const texto = String(resposta?.text || '').trim();
        const fim = resposta?.candidates?.[0]?.finishReason;
        const cortado = Boolean(fim && !/STOP|UNSPECIFIED/.test(String(fim)));
        // Pedido de receita: a resposta certa é só o número do trecho, "[[LIVRO 2]]", e é curta mesmo.
        if ((texto.length > 20 || /\[\[?\s*\p{Lu}+[^\]]*\d/u.test(texto)) && !cortado) return { texto, modelo: model, falhas };
        falhas.push({ model, reason: cortado ? `CORTADO_${fim}` : 'VAZIO' });
        if (!cortado || espaco > 1) break;
        espaco = 4;
      } catch (e: any) {
        falhas.push({ model, reason: String(e?.message || e).slice(0, 200) });
        if (pensar && recusouPensamento(e)) {
          pensar = false;
          continue;
        }
        break; // sobrecarga, demora ou recusa: o próximo modelo responde
      } finally {
        if (relogio) clearTimeout(relogio);
      }
    }
    if (resta() <= 2_000) break;
  }
  logger.warn('Nenhum modelo escreveu a leitura', { falhas });
  throw new LeituraIndisponivel(falhas);
}
