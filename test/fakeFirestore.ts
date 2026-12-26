/** Firestore falso que cobra como o real (edição Enterprise): leitura por 4 KiB, gravação por 1 KiB. */
function sizeOf(v: any): number {
  if (v == null || typeof v === 'boolean') return 1;
  if (typeof v === 'number') return 8;
  if (typeof v === 'string') return Buffer.byteLength(v) + 1;
  if (v instanceof Uint8Array) return v.byteLength;
  if (Array.isArray(v)) return v.reduce((n, x) => n + sizeOf(x), 0);
  return Object.entries(v).reduce((n, [k, x]) => n + k.length + 1 + sizeOf(x), 0);
}

export function fakeFirestore() {
  const cols = new Map<string, Map<string, any>>();
  const col = (n: string) => cols.get(n) || cols.set(n, new Map()).get(n)!;
  const st = { reads: 0, writes: 0, opsLeft: Infinity, failWith: new Error('queda simulada') };
  const op = () => {
    if (st.opsLeft-- <= 0) throw st.failWith;
  };
  const snapOf = (n: string, id: string) => {
    const v = col(n).get(id);
    st.reads += v === undefined ? 1 : Math.ceil(sizeOf(v) / 4096);
    return { id, exists: v !== undefined, data: () => structuredClone(v), ref: ref(n, id) };
  };
  const write = (n: string, id: string, d: any) => {
    const size = sizeOf(d);
    if (size > 1_048_000) throw new Error('documento passou de 1 MiB');
    if (JSON.stringify(d, (_k, v) => (v === undefined ? '__undef' : v)).includes('__undef')) throw new Error('undefined no documento');
    st.writes += Math.ceil(size / 1024);
    col(n).set(id, structuredClone(d));
  };
  const erase = (n: string, id: string) => {
    st.writes += 1;
    col(n).delete(id);
  };
  const ref = (n: string, id: string): any => ({
    n, id,
    get: async () => snapOf(n, id),
    set: async (d: any) => { op(); write(n, id, d); },
    delete: async () => { op(); erase(n, id); },
  });
  return {
    st, cols,
    collection: (n: string) => ({
      doc: (id: string) => ref(n, id),
      get: async () => ({ docs: [...col(n).keys()].map((id) => snapOf(n, id)) }),
      where: () => { throw new Error('consulta sem índice varre a coleção inteira'); },
    }),
    getAll: async (...refs: any[]) => refs.map((r) => snapOf(r.n, r.id)),
    batch: () => {
      const ops: Array<() => void> = [];
      return {
        set: (r: any, d: any) => ops.push(() => write(r.n, r.id, d)),
        delete: (r: any) => ops.push(() => erase(r.n, r.id)),
        commit: async () => { op(); if (ops.length > 500) throw new Error('lote grande demais'); ops.forEach((f) => f()); },
      };
    },
  };
}
