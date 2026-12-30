/** O pedido que saiu para o Mercado Pago e ainda não voltou creditado. Vale por sete dias. */
const CHAVE = 'exu_compra';
const VALE_MS = 7 * 24 * 60 * 60 * 1000;

export function guardarCompra(ref: string) {
  try { if (ref) localStorage.setItem(CHAVE, JSON.stringify({ ref, em: Date.now() })); else localStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ }
}

export function compraEsperando(): string {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    return c && typeof c.ref === 'string' && Date.now() - Number(c.em) < VALE_MS ? c.ref : '';
  } catch { return ''; }
}
