import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiFetch } from "../api";
import { auth } from "../firebase";
import { compraEsperando, guardarCompra } from "../lib/compra";

/** Lido uma vez, antes de a conversa trocar o endereço. */
const volta = typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(window.location.search);
type Aviso = { tipo: "espera" | "certo" | "erro"; texto: string };

/** Quem volta do Mercado Pago vê a confirmação aqui. Pix pago depois é conferido em silêncio na visita seguinte. */
export default function VoltaDaCompra({ userId, onCreditos }: { userId?: string; onCreditos: (saldo: number) => void }) {
  const [aviso, setAviso] = useState<Aviso | null>(null);

  useEffect(() => {
    if (!userId) return;
    const situacao = volta.get("payment");
    const orderId = volta.get("pedido") || compraEsperando();
    if (!orderId) return;
    volta.delete("payment"); volta.delete("pedido");
    if (situacao) {
      window.history.replaceState({}, "", window.location.pathname + window.location.hash);
      setAviso({ tipo: "espera", texto: "Conferindo o seu pagamento no Mercado Pago…" });
    }
    let parar = false, vezes = 0;
    let relogio: number | undefined;
    const conferir = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        const res = await apiFetch("/api/credits/check", { method: "POST", token, body: JSON.stringify({ orderId }) });
        const d: any = await res.json().catch(() => ({}));
        if (parar) return;
        if (res.ok && d.credited) {
          guardarCompra("");
          if (typeof d.creditsLeft === "number") onCreditos(d.creditsLeft);
          setAviso({ tipo: "certo", texto: `Pagamento aprovado. Os seus ${d.credits} créditos já estão na conta.` });
          return;
        }
        if ([400, 404].includes(res.status)) { guardarCompra(""); setAviso(null); return; }
        if (["rejected", "cancelled"].includes(d.status) || (situacao === "failure" && res.ok && d.status !== "in_process")) {
          guardarCompra("");
          if (situacao) setAviso({ tipo: "erro", texto: "O Mercado Pago não concluiu este pagamento. Você pode tentar de novo em Recarga." });
          return;
        }
      } catch { /* sem internet por um instante: confere de novo */ }
      if (parar || !situacao) return;
      setAviso({ tipo: "espera", texto: "O Mercado Pago está confirmando. Assim que aprovar, os créditos entram sozinhos." });
      if (++vezes < 36) relogio = window.setTimeout(conferir, 5000);
    };
    void conferir();
    return () => { parar = true; window.clearTimeout(relogio); };
  }, [userId]);

  if (!aviso) return null;
  const cor = { certo: "border-emerald-400 bg-emerald-950", erro: "border-red-400 bg-red-950", espera: "border-yellow-500 bg-zinc-950" }[aviso.tipo];
  return (
    <div role="status" data-testid="volta-da-compra" className={`fixed inset-x-3 top-20 z-[300] mx-auto flex max-w-lg items-start gap-3 rounded-2xl border-2 p-4 text-lg leading-snug text-white shadow-[0_0_50px_#000] ${cor}`}>
      <p className="flex-1">{aviso.texto}</p>
      <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso" className="-m-2 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-black/40 cursor-pointer"><X className="h-5 w-5" /></button>
    </div>
  );
}
