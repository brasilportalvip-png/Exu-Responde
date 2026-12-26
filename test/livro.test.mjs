import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

process.env.NODE_ENV = "test";
process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), "exu-livro-")));
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(import.meta.url);
const L = require("../dist/livro.test.cjs");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");
const FUSO = "America/Sao_Paulo";
const natal = { fullName: "Maria da Silva", birthDate: "1990-05-15", birthTime: "10:45", timezone: FUSO };

test("Jogo só quando a pessoa pede", () => {
  for (const m of ["jogue os búzios para mim", "tire uma carta sobre meu trabalho", "Exu, consulte o Ifá para mim", "abra o tarot pra mim", "quero um jogo de búzios", "faça minha numerologia", "qual é o meu signo?", "jogue as três moedas", "Exu, qual meu anjo da guarda?", "faça um jogo para mim"]) {
    assert.equal(L.pediuJogo(m), true, m);
  }
  for (const m of ["ele vai voltar para mim?", "vou passar na entrevista amanhã?", "o que é o jogo de búzios?", "como funciona o tarot?", "me explique melhor essa carta", "ele está fazendo um jogo comigo?", "recebi uma carta do banco, e agora?", "quero abrir um negócio", "qual a história do Ifá? historia do ifa", "o que essa carta que saiu quer dizer?"]) {
    assert.equal(L.pediuJogo(m), false, m);
  }
});

test("Sem jogo, Exu é avisado de que nada saiu; com jogo, recebe tudo que saiu", () => {
  const comum = L.abrirMesa("ele vai voltar para mim?", natal, FUSO);
  assert.equal(comum.raw, undefined);
  assert.match(comum.regra, /Nenhum jogo foi feito/);
  assert.ok(comum.perguntas.length > 0, "a pergunta comum também procura no livro");

  const buzios = L.abrirMesa("jogue os búzios para mim", natal, FUSO);
  assert.equal(buzios.pecas.length, 2);
  assert.ok(buzios.regra.includes(buzios.raw.buzios.oduName));

  const odu = L.abrirMesa("o que é o odù Obará?", natal, FUSO);
  assert.equal(odu.raw, undefined);
  assert.match(odu.regra, /não diga que este odù saiu/);

  const semData = L.abrirMesa("faça minha numerologia", null, FUSO);
  assert.equal(semData.raw, undefined);
  assert.match(semData.regra, /Meu Perfil/);
});

test("Nenhuma leitura sai com peça faltando", async () => {
  const pecas = [{ titulo: "Carta: A Torre", nomes: ["A Torre"] }, { titulo: "Carta: Ás de Copas", nomes: ["Ás de Copas"] }];
  const respostas = ["A Torre caiu na sua frente e pede coragem para mudar.", "O Ás de Copas abre o coração depois disso."];
  const pedidos = [];
  const ai = { models: { generateContent: async (p) => { pedidos.push(p.contents); return { text: respostas.shift(), candidates: [{ finishReason: "STOP" }] }; } } };
  const texto = await L.lerComLivro({ ai, sistema: "s", pedido: "p", perguntas: [], pecas, inicio: Date.now() });
  assert.deepEqual(L.pecasQueFaltam(texto, pecas), []);
  assert.match(pedidos[1], /Ás de Copas/);

  // Se o complemento falhar, a peça aparece ao menos pelo nome
  const teimoso = { models: { generateContent: async () => ({ text: "A Torre caiu na sua frente e pede coragem.", candidates: [{ finishReason: "STOP" }] }) } };
  assert.match(await L.lerComLivro({ ai: teimoso, sistema: "s", pedido: "p", perguntas: [], pecas, inicio: Date.now() }), /Na mesa também saiu: Carta: Ás de Copas/);
});

test("Texto cortado no meio nunca é entregue", async () => {
  const ai = { models: { generateContent: async () => ({ text: "Uma leitura que parou no meio da", candidates: [{ finishReason: "MAX_TOKENS" }] }) } };
  await assert.rejects(L.lerComLivro({ ai, sistema: "s", pedido: "p", perguntas: [], inicio: Date.now() }));
});

test("Lua do nascimento só é afirmada quando é certa", () => {
  const nascimentos = Array.from({ length: 31 }, (_, i) => `1990-05-${String(i + 1).padStart(2, "0")}`);
  const incertas = nascimentos.filter((d) => !L.perfilNatal("Ana Lima", d, "").luaNatal);
  assert.ok(incertas.length >= 9 && incertas.length <= 15, `a Lua troca de signo a cada 2 dias e meio: ${incertas.length}`);
  assert.ok(nascimentos.every((d) => L.perfilNatal("Ana Lima", d, "08:00").luaNatal));
  // Horário de verão da época: 15/01/1990 às 12h em Brasília eram 14h em Greenwich
  assert.equal(L.instanteDoNascimento("1990-01-15", 12).toISOString(), "1990-01-15T14:00:00.000Z");
  assert.equal(L.instanteDoNascimento("1990-05-15", 12).toISOString(), "1990-05-15T15:00:00.000Z");
});

test("Recados: 30 do livro e 30 de agrado, sem repetir antes da volta completa", () => {
  assert.equal(L.RECADOS.livro.length, 30);
  assert.equal(L.RECADOS.agrado.length, 30);
  const volta = Array.from({ length: 60 }, (_, i) => L.proximoRecado(i, false, false));
  assert.equal(new Set(volta.map((r) => r.chamada)).size, 60);
  assert.ok(volta.every((r, i) => r.tipo === (i % 2 ? "agrado" : "livro")));
  assert.equal(L.proximoRecado(4, true, false).tipo, "agrado");
  assert.equal(L.proximoRecado(4, false, true).tipo, "livro");
  assert.equal(L.proximoRecado(4, true, true), null);
  const textos = JSON.stringify(L.RECADOS) + JSON.stringify(L.LIVRO_PARTES);
  assert.doesNotMatch(textos, /\bIA\b|intelig[eê]ncia artificial|simb[oó]lic|rob[oô]/i);
  assert.match(L.AGRADO_AVISO, /voluntário/);
  assert.ok(L.RECADOS.agrado.every((r) => r.desenho), "todo agrado tem desenho");
});

test("Sofrimento grave não vira consulta", () => {
  assert.equal(L.isCrisisMessage("não aguento mais viver"), true);
  assert.equal(L.isCrisisMessage("ele vai voltar?"), false);
});

test("Tela: Magia do Tarot só nos Planos, livro e agrado na inicial, Cérebro só no painel do administrador", () => {
  const app = ler("src/App.tsx");
  assert.doesNotMatch(app, /TAROT|<SpecialTarotPlan/);
  assert.match(app, /<SpecialOrderReturn \/>/);
  assert.match(app, /<RecadosDeExu/);
  assert.match(ler("src/components/PremiumCredits.tsx"), /<SpecialTarotPlan/);
  assert.doesNotMatch(app, /KnowledgeBrain|Cérebro/);
  assert.match(ler("src/components/AdminPanel.tsx"), /user\.role !== "admin"[\s\S]*<KnowledgeBrain \/>/);
  assert.match(ler("api/index.ts"), /"\/api\/rag",\s+requireFirebaseAuth,\s+requirePortalUser,\s+requirePortalAdmin,/);
  assert.match(ler(".gitignore"), /data\/rag-brain\//);
});

test("O baralho da casa tem as 78 cartas do livro, com O Louco", () => {
  const codigo = ler("api/index.ts");
  const baralho = codigo.slice(codigo.indexOf("const TAROT_MARSEILLE_78"), codigo.indexOf("/** O jogo da casa no formato"));
  const nomes = [...baralho.matchAll(/nome: "([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(nomes).size, 78);
  assert.ok(nomes.includes("O Louco"));
  assert.ok(!nomes.includes("O Cometa"));
});

test("Cada assunto na sua página: a conversa não divide espaço com livro, oráculos nem agrado", () => {
  const app = ler("src/App.tsx");
  const i = app.indexOf('{tela === "conversa" && (');
  const conversa = app.slice(i, app.indexOf('{tela !== "conversa" && (', i));
  assert.ok(i > 0 && conversa.includes("chat_container") && conversa.includes("campo_pergunta_gpt"));
  assert.doesNotMatch(conversa, /<BookOffer|<Oraculos|<PaginaAgrado/);
  assert.match(conversa, /h-\[calc\(100dvh-128px\)\]/, "a conversa cabe na tela do celular, entre o topo e o menu");
  for (const janela of new Set([...app.matchAll(/setActiveModal\("(\w+)"\)/g)].map((m) => m[1]))) {
    assert.ok(app.includes(`{activeModal === "${janela}" && user`), `botão sem tela: ${janela}`);
  }
  assert.match(app, /tela === "livro" && <BookOffer \/>/);
  assert.match(app, /tela === "agrado" && <PaginaAgrado \/>/);
  assert.match(app, /tela === "oraculos" && \(user \?/);
  for (const f of ["App.tsx", "components/Oraculos.tsx", "components/PortalEntrance.tsx", "components/PremiumCredits.tsx", "components/PaginaAgrado.tsx"]) {
    assert.doesNotMatch(ler(`src/${f}`), /text-\[(\d|10|11)(\.\d)?px\]/, `${f}: letra pequena demais`);
  }
  const tela = ler("src/components/Oraculos.tsx");
  for (const id of ["draw_tarot_action", "launch_buzios_action", "calc_numerology_action", "calc_astrology_action"]) assert.ok(tela.includes(id), id);
  for (const campo of ["personalityNumber", "karmicLessons", "moonSign"]) assert.ok(tela.includes(campo), campo);
  assert.doesNotMatch(tela, /odu\.elemento|\bIA\b|simb[oó]lic|cabal[ií]stic/i);
});

test("Toda chamada ao servidor leva sessão e selo antibot", () => {
  const arquivos = fs.readdirSync(path.join(raiz, "src"), { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !/(^|[\\/])api\.ts$/.test(f));
  for (const f of arquivos) assert.doesNotMatch(ler(path.join("src", f)), /(^|[^\w.])fetch\(/m, `${f}: use apiFetch`);
});
