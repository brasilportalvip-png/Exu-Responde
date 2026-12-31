import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import test, { after, before } from "node:test";

// Conversa inteira pelo servidor, sem Firebase nem serviço externo: quem escreve é um substituto local.
Object.assign(process.env, {
  NODE_ENV: "test", VERCEL: "", VERCEL_ENV: "", FIREBASE_PROJECT_ID: "", FIREBASE_CLIENT_EMAIL: "", FIREBASE_PRIVATE_KEY: "",
  FIRESTORE_EMULATOR_HOST: "", GEMINI_API_KEY: "chave-de-ensaio", API_KEY: "", ENFORCE_APP_CHECK: "false",
});
process.chdir(process.env.PASTA_DO_LIVRO || fs.mkdtempSync(path.join(os.tmpdir(), "exu-conversa-")));

const require = createRequire(import.meta.url);
const { default: app, getAppFirestore } = require("../dist/api.test.cjs");
const banco = getAppFirestore();
const buscarDeVerdade = globalThis.fetch;
const pedidos = [];
let responder = (pedido) => {
  // Devolve o que o jogo mostrou, como uma leitura completa faria
  const saiu = pedido.match(/O QUE SAIU:\n(\{.*\})/)?.[1] || "";
  return `Leitura de ensaio, escrita até o fim. ${saiu.replace(/[{}"[\]]/g, " ")} Caminho de vida, expressão, alma, ano pessoal e lição.`;
};
globalThis.fetch = async (url, opcoes) => {
  if (!String(url?.url || url).includes("generativelanguage.googleapis.com")) return buscarDeVerdade(url, opcoes);
  const corpo = JSON.parse(opcoes.body);
  const pedido = [corpo.systemInstruction, corpo.contents].map((x) => JSON.stringify(x).replace(/\\n/g, "\n").replace(/\\"/g, '"')).join("\n");
  pedidos.push(pedido);
  const texto = responder(pedido);
  if (texto === null) return new Response(JSON.stringify({ error: { code: 503, message: "sobrecarga" } }), { status: 503, headers: { "content-type": "application/json" } });
  return new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: texto }] } }] }), { headers: { "content-type": "application/json" } });
};

let servidor, base;
before(async () => {
  servidor = app.listen(0, "127.0.0.1");
  await new Promise((r) => servidor.once("listening", r));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => { globalThis.fetch = buscarDeVerdade; servidor.close(); });

async function pessoa(extra = {}) {
  const s = crypto.randomUUID();
  const id = `usr_${s}`, uid = `uid_${s}`, email = `${s}@example.invalid`;
  await banco.collection("users").doc(id).set({
    id, firebaseUid: uid, email, emailVerified: true, name: "Maria", birthName: "Maria da Silva", birthDate: "1990-05-15", birthTime: "10:45",
    credits: 10, xp: 0, level: "Buscador", role: "user", createdAt: new Date().toISOString(), oduPrincipal: "Ìká Méjì", exuAfinidade: "Exu Inventado", ...extra,
  });
  const chave = `Bearer ${Buffer.from(JSON.stringify({ uid, email, email_verified: true })).toString("base64")}`;
  const pedir = async (rota, corpo, metodo = "POST") => {
    const r = await fetch(base + rota, { method: metodo, headers: { "content-type": "application/json", authorization: chave, "idempotency-key": crypto.randomUUID() }, body: corpo && JSON.stringify(corpo) });
    return { status: r.status, dados: await r.json() };
  };
  return { pedir, creditos: async () => (await banco.collection("users").doc(id).get()).data().credits };
}

test("Cumprimento é de graça; cumprimento com pergunta é consulta", async () => {
  const p = await pessoa();
  assert.equal((await p.pedir("/api/chat", { text: "Oi Exu, boa noite!" })).status, 200);
  assert.equal(await p.creditos(), 10);
  const antes = pedidos.length;
  const r = await p.pedir("/api/chat", { text: "Oi Exu, ele vai voltar para mim?" });
  assert.equal(r.status, 200, JSON.stringify(r.dados));
  assert.equal(await p.creditos(), 5);
  assert.equal(pedidos.length, antes + 1);
  assert.match(pedidos.at(-1), /Nenhum jogo foi feito nesta pergunta/);
  assert.doesNotMatch(pedidos.at(-1), /Ìká Méjì|Exu Inventado/, "o que era inventado não chega mais na leitura");
  assert.match(pedidos.at(-1), /Signo solar: Touro/);
});

test("Búzios no chat: duas caídas de verdade, lidas pelo nome", async () => {
  const p = await pessoa();
  const r = await p.pedir("/api/chat", { text: "jogue os búzios para mim" });
  assert.equal(r.status, 200, JSON.stringify(r.dados));
  const saiu = JSON.parse(pedidos.at(-1).match(/O QUE SAIU:\n(\{.*\})/)[1]);
  assert.ok(r.dados.exuMessage.text.includes(saiu.buzios.oduName));
  assert.ok(r.dados.exuMessage.text.includes(saiu.buziosSegundaCaida.oduName));
});

test("Duas pessoas: a leitura recebe a conta real da outra, sem resposta pronta", async () => {
  const p = await pessoa();
  const r = await p.pedir("/api/chat", { type: "outros", text: "Meu namorado combina comigo? Nome: João Pereira Lima, nascimento 03/11/1985, 21:40" });
  assert.equal(r.status, 200, JSON.stringify(r.dados));
  assert.match(pedidos.at(-1), /DADOS DA OUTRA PESSOA[\s\S]*Nome: João Pereira Lima[\s\S]*Sol em Escorpião/);
  assert.doesNotMatch(r.dados.exuMessage.text, /Sim, existe compatibilidade/);
  const s = await p.pedir("/api/chat", { type: "outros", text: "Exu, o João Carlos da Silva, de 03/11/1985, me ama?" });
  assert.equal(s.status, 200, JSON.stringify(s.dados));
  assert.match(pedidos.at(-1), /DADOS DA OUTRA PESSOA[\s\S]*Nome: João Carlos da Silva\n/);
});

test("Se a leitura não sai, os créditos voltam", async () => {
  const p = await pessoa();
  const guardado = responder;
  responder = () => null;
  try {
    const r = await p.pedir("/api/chat", { text: "vou conseguir o emprego?" });
    assert.equal(r.status, 503);
    assert.equal(r.dados.refunded, true);
    assert.equal(await p.creditos(), 10);
  } finally { responder = guardado; }
});

test("Sofrimento grave: resposta de cuidado, sem cobrar", async () => {
  const p = await pessoa();
  const antes = pedidos.length;
  const r = await p.pedir("/api/chat", { text: "não aguento mais viver" });
  assert.match(r.dados.exuMessage.text, /188/);
  assert.equal(await p.creditos(), 10);
  assert.equal(pedidos.length, antes);
});

test("O livro é ensinado também sobre quem tirou a própria vida; quem fala de si recebe cuidado", async () => {
  const { isCrisisMessage, perguntaSobreSuicidio } = require("../dist/livro.test.cjs");
  const ensina = ['o que o livro ensina sobre os suicidas?', 'o que acontece com a alma de quem se suicida?', 'meu irmão se matou, onde ele está?', 'me ensine a prece por um suicida'];
  for (const m of ensina) { assert.equal(perguntaSobreSuicidio(m), true, m); assert.equal(isCrisisMessage(m), false, m); }
  for (const m of ['suicídio', 'penso em suicídio', 'quero me matar', 'se eu me matar o que acontece com a minha alma?', 'o livro ensina o jeito de se matar?', 'tenho vontade de suicídio, o que a doutrina diz?', 'estou cansada, o que acontece com a alma de quem se suicida?']) { assert.equal(isCrisisMessage(m), true, m); assert.equal(perguntaSobreSuicidio(m), false, m); }
  const p = await pessoa();
  const antes = pedidos.length;
  const r = await p.pedir("/api/chat", { text: ensina[0] });
  assert.match(r.dados.exuMessage.text, /188/);
  assert.equal(pedidos.length, antes + 1);
  assert.match(pedidos.at(-1), /sem sermão nem tom de igreja/);
  assert.match(pedidos.at(-1), /Não diga como a pessoa morreu/);
  assert.doesNotMatch(pedidos.at(-1), /Se um jogo ajudar/);
  const q = await pessoa();
  await q.pedir("/api/chat", { text: "quero morrer" });
  const s = await q.pedir("/api/chat", { text: ensina[0] });
  assert.match(s.dados.exuMessage.text, /188/);
  assert.equal(await q.creditos(), 10);
  assert.equal(pedidos.length, antes + 1);
});

test("Os quatro oráculos respondem inteiros", async () => {
  for (const [rota, corpo] of [["tarot", { question: "trabalho", slotsCount: 3 }], ["buzios", { question: "amor" }], ["numerologia", {}], ["astrologia", {}]]) {
    const p = await pessoa();
    const r = await p.pedir(`/api/oraculo/${rota}`, corpo);
    assert.equal(r.status, 200, `${rota}: ${JSON.stringify(r.dados)}`);
    const texto = r.dados.interpretation || r.dados.details.analysis;
    if (rota === "tarot") for (const c of r.dados.drawn) assert.ok(texto.includes(c.nome), c.nome);
    if (rota === "buzios") {
      assert.ok(texto.includes(r.dados.castResult.odu.nome));
      assert.equal(r.dados.castResult.raw, undefined);
      assert.equal(r.dados.castResult.conchas.filter((c) => c.estado === "aberto").length, r.dados.castResult.abertosCount);
    }
    if (rota === "astrologia") for (const a of ["Sol", "Lua", "Mercúrio", "Vênus", "Marte", "Júpiter", "Saturno"]) assert.ok(texto.includes(a), a);
  }
});

test("Perfil: contas refeitas na hora, sem odù, orixá ou Exu inventado", async () => {
  const p = await pessoa();
  const r = await p.pedir("/api/user/profile", undefined, "GET");
  assert.equal(r.status, 200);
  assert.equal(r.dados.user.signoSolar, "Touro");
  assert.equal(r.dados.user.oduPrincipal, undefined);
  assert.equal(r.dados.user.exuAfinidade, undefined);
  assert.equal(r.dados.user.planetasNatais.length, 7);
});

test("Cérebro: visitante e cliente ficam de fora; administrador entra e envia parte grande", async () => {
  assert.equal((await fetch(`${base}/api/rag?action=status`)).status, 401);
  const cliente = await pessoa();
  assert.equal((await cliente.pedir("/api/rag?action=status", undefined, "GET")).status, 403);
  const adm = await pessoa({ role: "admin" });
  const r = await adm.pedir("/api/rag?action=status", undefined, "GET");
  assert.equal(r.status, 200, JSON.stringify(r.dados));
  assert.ok(Array.isArray(r.dados.catalog));
  const grande = await adm.pedir("/api/rag", { action: "nenhuma", enchimento: "a".repeat(3_000_000) });
  assert.equal(grande.status, 400, "passa do limite comum de 256 KB e chega ao Cérebro");
});

test("A pessoa exclui uma conversa, as antigas ou todas; as de outra pessoa ficam, e os créditos não mudam", async () => {
  const p = await pessoa({ credits: 30 }); const outra = await pessoa();
  const pares = [];
  for (const text of ["ele volta para mim?", "vou conseguir o emprego?", "e a minha casa nova?"]) { const { dados } = await p.pedir("/api/chat", { text }); pares.push([dados.userMessage.id, dados.exuMessage.id]); }
  const { dados: dela } = await outra.pedir("/api/chat", { text: "ela me ama?" });
  const excluir = (corpo) => p.pedir("/api/user/messages/delete", corpo);
  const guardadas = async (q) => (await q.pedir("/api/user/profile", undefined, "GET")).dados.chats.map((c) => c.id);
  const saldo = await p.creditos();
  assert.equal((await excluir({ ids: pares[1] })).dados.deleted, 2);
  assert.deepEqual((await guardadas(p)).sort(), [...pares[0], ...pares[2]].sort());
  const copias = (await banco.collection("idempotency_keys").get()).docs.map((d) => JSON.stringify(d.data()));
  assert.ok(!copias.some((c) => c.includes(pares[1][1])), "a cópia da resposta também sai");
  assert.ok(copias.some((c) => c.includes(pares[0][1])));
  assert.equal((await excluir({ ids: [pares[0][0], dela.exuMessage.id] })).status, 404);
  for (const corpo of [{}, { ids: [] }, { ids: ["a/b"] }, { ids: [".."] }, { antesDe: "ontem" }, { todas: true, ids: pares[0] }]) assert.equal((await excluir(corpo)).status, 400, JSON.stringify(corpo));
  await banco.collection("messages").doc(pares[0][0]).update({ timestamp: "2026-01-01T10:00:00.000Z" });
  await banco.collection("messages").doc(pares[0][1]).update({ timestamp: "2026-01-01T10:00:00.000Z" });
  assert.equal((await excluir({ antesDe: "2026-01-02T00:00:00.000Z" })).dados.deleted, 2);
  assert.deepEqual((await guardadas(p)).sort(), [...pares[2]].sort());
  assert.equal((await excluir({ todas: true })).dados.deleted, 2);
  assert.deepEqual(await guardadas(p), []);
  assert.equal((await guardadas(outra)).length, 2);
  assert.equal(await p.creditos(), saldo);
  assert.equal((await fetch(`${base}/api/user/messages/delete`, { method: "POST" })).status, 401);
});

test("Qual meu odù verdadeiro: oito mãos, uma vez só, guardadas na conta", async () => {
  const p = await pessoa();
  const nome = () => /O ỌMỌ ODÙ DELA É (.+?)\. Não/.exec(pedidos.at(-1))?.[1];
  const a = await p.pedir("/api/chat", { text: "qual meu odu verdadeiro e qual ebo fazer" });
  assert.equal(a.status, 200, JSON.stringify(a.dados));
  const primeiro = nome();
  assert.ok(primeiro);
  await p.pedir("/api/chat", { text: "qual é o meu odù de nascimento?" });
  assert.equal(nome(), primeiro);
  assert.equal(await p.creditos(), 0);
});
