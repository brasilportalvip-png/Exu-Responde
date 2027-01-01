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
  const volta = Array.from({ length: 60 }, (_, i) => L.proximoRecado(i));
  assert.equal(new Set(volta.map((r) => r.chamada)).size, 60);
  assert.ok(volta.every((r, i) => r.tipo === (i % 2 ? "agrado" : "livro")));
  const textos = JSON.stringify(L.RECADOS) + JSON.stringify(L.LIVRO_PARTES);
  assert.doesNotMatch(textos, /\bIA\b|intelig[eê]ncia artificial|simb[oó]lic|rob[oô]/i);
  assert.match(L.AGRADO_AVISO, /voluntário/);
  assert.doesNotMatch(ler("src/components/RecadosDeExu.tsx"), /[Vv]oluntário|Não mostrar mais/, "o recado convida, não desanima");
  for (const { foto } of [...L.RECADOS.agrado, ...L.AGRADOS]) assert.ok(fs.existsSync(path.join(raiz, `public/images/agrados/${foto}.webp`)), `sem foto: ${foto}`);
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

test("Só duas telas, conversa e livro; o agrado abre por cima e a conversa não divide espaço", () => {
  const app = ler("src/App.tsx");
  assert.deepEqual([...app.slice(app.indexOf("const TELAS"), app.indexOf("const telaDoEndereco")).matchAll(/id: "(\w+)"/g)].map((m) => m[1]), ["conversa", "livro"]);
  const i = app.indexOf('{tela === "conversa" && (');
  const conversa = app.slice(i, app.indexOf('{tela !== "conversa" && (', i));
  assert.ok(i > 0 && conversa.includes("chat_container") && conversa.includes("campo_pergunta_gpt"));
  assert.doesNotMatch(conversa, /<BookOffer|<JanelaAgrado/);
  assert.match(conversa, /h-\[calc\(100dvh-128px\)\]/, "a conversa cabe na tela do celular, entre o topo e o menu");
  for (const janela of new Set([...app.matchAll(/setActiveModal\("(\w+)"\)/g)].map((m) => m[1]))) {
    assert.ok(app.includes(`{activeModal === "${janela}" && user`), `botão sem tela: ${janela}`);
  }
  assert.match(app, /tela === "livro" && <BookOffer \/>/);
  assert.match(app, /agradoAberto && <JanelaAgrado/);
  for (const f of ["App.tsx", "components/PortalEntrance.tsx", "components/PremiumCredits.tsx", "components/JanelaAgrado.tsx", "components/CaminhosDaConversa.tsx", "components/RecadosDeExu.tsx"]) {
    assert.doesNotMatch(ler(`src/${f}`), /text-\[(\d|10|11)(\.\d)?px\]/, `${f}: letra pequena demais`);
  }
});

test("Todo jogo oferecido na conversa é entendido e feito inteiro pelo servidor", () => {
  const feitos = new Set();
  for (const j of L.JOGOS) {
    const frase = j.pedido.endsWith(" ") ? `${j.pedido}a minha vida` : j.pedido;
    const mesa = L.abrirMesa(frase, natal, FUSO);
    assert.ok(mesa.raw, `${j.nome}: "${frase}" não abriu jogo`);
    assert.ok(mesa.pecas.length > 0, `${j.nome}: sem peças`);
    assert.ok(mesa.perguntas.length > 0, `${j.nome}: não procurou no livro`);
    feitos.add(L.requestedOracle(frase));
  }
  assert.equal(feitos.size, L.JOGOS.length, "cada botão é um jogo diferente");
  assert.equal(L.abrirMesa("Tire três cartas do tarot para mim sobre meu trabalho", natal, FUSO).pecas.map((p) => p.titulo.split(":")[0]).join(), "Passado,Presente,Futuro");
  assert.equal(L.abrirMesa("tire uma carta sobre meu trabalho", natal, FUSO).pecas.length, 1);
  for (const t of ["é sobre amor, ele sumiu", "minha loja não vende", "preciso de emprego", "minha mãe e eu", "inveja no meu caminho", "me fale de Tranca-Rua", "devo mudar de cidade?", "e agora?"]) {
    for (const c of L.continuacoes(t).filter((c) => c.rotulo.startsWith("Pedir"))) assert.ok(L.abrirMesa(c.texto, natal, FUSO).raw, c.texto);
    for (let vez = 0; vez < 6; vez++) {
      const r = L.escolherRecado({ vez, nome: "Ana", tema: L.temaDe(t), creditos: 50 });
      if (r.pedido) assert.ok(L.abrirMesa(r.pedido, natal, FUSO).raw, r.pedido);
      if (r.foto) assert.ok(fs.existsSync(path.join(raiz, `public/images/agrados/${r.foto}.webp`)), r.foto);
    }
  }
});

test("Exu recebe a pessoa só com o que ela cadastrou ou já perguntou", () => {
  const agora = new Date(2026, 11, 28, 20, 0); // segunda-feira
  const pessoa = { id: "u", name: "Ana Lima", birthDate: "1990-05-15", signoSolar: "Touro", luaNatal: "Aquário", destinyNumber: 3, personalYear: 5, credits: 50 };
  const nova = L.saudacaoDeExu(pessoa, [], agora);
  assert.match(nova, /Boa noite, Ana\..*segunda/);
  assert.match(nova, /Touro.*Aquário.*\*\*3\*\*.*expressão, criatividade e alegria/s);
  assert.match(nova, /ano pessoal \*\*5\*\*: mudar, viajar, libertar-se/);
  const semData = L.saudacaoDeExu({ id: "u", name: "Ana", credits: 0 }, [], agora);
  assert.match(semData, /não sei o dia em que você nasceu/);
  const fala = (text, dias) => [{ id: "1", userId: "u", sender: "user", text, timestamp: new Date(agora.getTime() - dias * 864e5).toISOString() }];
  const volta = L.saudacaoDeExu(pessoa, fala("Será que o Paulo ainda me ama?", 3), agora);
  assert.match(volta, /Faz 3 dias que você me perguntou: \*\*“Será que o Paulo ainda me ama\?”/);
  assert.match(L.saudacaoDeExu(pessoa, fala("Vou conseguir o emprego?", 1), agora), /Ontem você me perguntou/);
  for (const dor of ["minha mãe está no hospital", "não aguento mais viver assim"]) {
    const s = L.saudacaoDeExu(pessoa, fala(dor, 2), agora);
    assert.doesNotMatch(s, /hospital|viver assim/);
    assert.match(s, /Como você está hoje/);
  }
});

test("Na hora da dor Exu não oferece nada, e fora dela não ameaça nem inventa", () => {
  for (const vez of [0, 1, 2, 3, 4, 5]) assert.equal(L.escolherRecado({ vez, nome: "Ana", tema: "saude", creditos: 0 }), null);
  const base = { creditos: 50, quantas: 2, jogou: false };
  assert.match(L.fechoDaResposta({ ...base, pergunta: "meu pai faleceu ontem" }), /Não ofereça jogo, livro, recarga nem agrado/);
  assert.match(L.fechoDaResposta({ ...base, pergunta: "ele volta?" }), /o site escreve o convite/);
  assert.match(L.ofertaDoSite({ ...base, pergunta: "ele volta?" }), /Veja na tela O livro/);
  assert.equal(L.ofertaDoSite({ ...base, pergunta: "meu pai faleceu ontem" }), "");
  assert.equal(L.ofertaDoSite({ ...base, pergunta: "ele volta?", quantas: 0 }), "");
  assert.match(L.ofertaDoSite({ ...base, pergunta: "ele volta?", creditos: 0 }), /Recarga/);
  assert.match(L.fechoDaResposta({ ...base, pergunta: "ele volta?", quantas: 0 }), /Sem oferecer nada/);
  assert.equal(L.escolherRecado({ vez: 0, nome: "Ana", tema: "amor", creditos: 0 }).tipo, "recarga");
  const tudo = ["amor", "dinheiro", "trabalho", "familia", "protecao", "fe", "decisao"].flatMap((tema) => [0, 1, 2].map((vez) => L.escolherRecado({ vez: 0, nome: "Ana", tema, creditos: 50, passo: vez * 2 })));
  assert.equal(new Set(tudo.map((r) => r.chamada)).size, 21);
  assert.ok(tudo.every((r) => r.marca.startsWith("Ana, ")));
  assert.doesNotMatch(JSON.stringify([tudo, L.RECADOS, L.AGRADOS]), /últim[ao]s? (chance|vaga|hora)|só hoje|castigo|vai se arrepender|Exu (exige|cobra|manda você pagar)|Exu viu|\bIA\b|simb[oó]lic/i);
  assert.equal(L.agradosPara("amor")[0].nome, "Rosas vermelhas");
  assert.equal(L.agradosPara().length, L.AGRADOS.length);
});

test("A memória vem do registro e o mapa da casa bate com o site", () => {
  const agora = new Date("2026-12-26T15:00:00Z");
  assert.match(L.memoriaDaPessoa([], FUSO, agora), /primeira pergunta/);
  const falas = [["Será que o Paulo ainda me ama?", 20], ["O Paulo vai voltar para mim?", 5], ["Consigo o emprego na loja?", 1]].flatMap(([text, d]) => [
    { sender: "user", text, timestamp: new Date(agora.getTime() - d * 864e5).toISOString() }, { sender: "exu", text: "resposta guardada", timestamp: "" }]);
  const m = L.memoriaDaPessoa(falas, FUSO, agora);
  assert.match(m, /Primeira pergunta guardada: 06\/12\/2026\. Perguntas guardadas: 3\. Última: ontem/);
  assert.match(m, /amor \(2\)/);
  assert.match(m, /Paulo/);
  assert.doesNotMatch(m, /resposta guardada/);
  const planos = ler("src/components/PremiumCredits.tsx");
  assert.match(planos, /price: 49[\s\S]*credits: 50[\s\S]*price: 120[\s\S]*credits: 125/);
  assert.match(L.MAPA_DA_CASA, /R\$ 49 por 50 créditos[\s\S]*R\$ 120 por 125 créditos/);
  for (const [parte] of L.LIVRO_PARTES) assert.ok(L.MAPA_DA_CASA.includes(parte), parte);
  for (const j of L.JOGOS) assert.ok(L.MAPA_DA_CASA.includes(j.nome), j.nome);
});

test("Toda chamada ao servidor leva sessão e selo antibot", () => {
  const arquivos = fs.readdirSync(path.join(raiz, "src"), { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !/(^|[\\/])api\.ts$/.test(f));
  for (const f of arquivos) assert.doesNotMatch(ler(path.join("src", f)), /(^|[^\w.])fetch\(/m, `${f}: use apiFetch`);
});

test("Tudo que o servidor importa tem extensão .js, como a Vercel exige", () => {
  const vistos = new Set();
  const seguir = (arquivo) => {
    if (vistos.has(arquivo)) return;
    vistos.add(arquivo);
    const codigo = fs.readFileSync(arquivo, "utf8");
    for (const [linha, caminho] of codigo.matchAll(/^(?:import|export)\s(?!type\b)[^;]*?from\s*["'](\.[^"']+)["']/gm)) {
      assert.match(caminho, /\.js$/, `${path.relative(raiz, arquivo)}: ${linha.slice(-80)}`);
      const js = path.resolve(path.dirname(arquivo), caminho);
      const ts = js.replace(/\.js$/, ".ts");
      if (fs.existsSync(ts)) seguir(ts); else assert.ok(fs.existsSync(js), `não existe: ${caminho}`);
    }
  };
  seguir(path.join(raiz, "api/index.ts"));
  assert.ok(vistos.size > 20);
});

test("Quem pede ebó recebe o ebó do livro, e não sermão", () => {
  for (const m of ["ebo de odi", "ebó de odi para dinheiro", "qual o ebo de Obará?"]) {
    const mesa = L.abrirMesa(m, natal, FUSO);
    assert.ok(mesa.ensina, m);
    assert.match(String(mesa.perguntas[0].wholeSection.chapter), /º Odu/, m);
    assert.ok(mesa.perguntas.some((q) => q.wholeSection && !q.wholeSection.keep && /ebó/i.test(q.names?.[0] || "")), "vão os cuidados inteiros");
    assert.equal(L.modoDaResposta(m, false, mesa.ensina), "receita");
  }
  assert.ok(L.abrirMesa("Odi", natal, FUSO).ensina);
  assert.equal(L.modoDaResposta("banho para abrir caminho", false), "receita");
  assert.equal(L.modoDaResposta("quem é Tranca-Rua?", false), "ensino");
  assert.equal(L.modoDaResposta("ele vai voltar para mim?", false), "vida");
  assert.match(L.regraDaResposta("receita"), /copiado pelo site, inteiro e sem cortes[\s\S]*PROIBIDO[\s\S]*Sermão/);
  const api = ler("api/index.ts");
  assert.doesNotMatch(api, /O consulente não procura informação|- Professor|Entregue apenas leitura principal, alerta e conselho|Use entre 2 e 4 parágrafos|Você não entrega aula|Banho tradicional sugerido|sabedoria ancestral pura/);
});

test("Pergunta sobre o dia faz os búzios caírem de verdade", () => {
  for (const m of ["como vaiser meu dia hoje", "como vai ser meu dia amanhã?", "bom dia exu o que posso esperar oje?", "o que posso esperar para amanha", "Um bom conselho", "mais 1 dica?"]) {
    const mesa = L.abrirMesa(m, natal, FUSO);
    assert.ok(mesa.raw?.buzios, m);
    assert.equal(mesa.pecas.length, 2, m);
  }
  assert.equal(L.abrirMesa("ele vem hoje?", natal, FUSO).raw, undefined);
});

test("Os recados do assunto não se repetem e dão lugar aos gerais", () => {
  const passos = (respostas, n = 10) => Array.from({ length: n }, (_, passo) => L.escolherRecado({ vez: passo, nome: "Ana", tema: "amor", creditos: 50, respostas, passo }));
  const visita = passos(1);
  assert.deepEqual([0, 2, 4].map((i) => visita[i].tipo), ["livro", "jogo", "agrado"]);
  assert.equal(new Set(visita.map((r) => r.chamada)).size, 10, "dez recados diferentes na visita");
  assert.equal(passos(2)[0].tipo, "jogo", "a pergunta seguinte começa por outro");
});

test("As páginas do Google abrem de verdade e dizem o que o site faz", () => {
  const main = ler("src/main.tsx");
  for (const [, rota] of ler("public/sitemap.xml").matchAll(/vercel\.app\/([\w-]+)<\/loc>/g)) assert.ok(main.includes(`'${rota}'`), `sem página: ${rota}`);
  const paginas = ler("src/components/PublicLegalPage.tsx") + ler("src/components/LegalModal.tsx");
  assert.match(paginas, /Google Analytics/);
  assert.match(paginas, /ficam guardadas na sua conta/);
  assert.doesNotMatch(paginas, /CSPRNG|fail-closed|processados transitoriamente|exu-responde\.com\b/);
});

test("O que é chamado pelo nome abre a ficha certa do livro", () => {
  const cap = (m) => L.abrirMesa(m, natal, FUSO).perguntas.map((q) => `${q.wholeSection?.chapter || ""} ${q.wholeSection?.start || ""} ${q.line || ""} ${q.names?.join() || ""} ${q.query}`).join("\n");
  assert.match(cap("sonhei com cobra"), /significado dos sonhos[\s\S]*/);
  assert.match(cap("quem é Belial na goetia"), /Nº: 68 — Espírito/);
  assert.match(cap("a carta Os Ratos no baralho cigano"), /O Rato|Os Ratos/);
  assert.match(cap("significado da carta O Diabo"), /O Diabo/);
  assert.match(cap("o número 7 na numerologia"), /sentido dos n/);
  assert.match(cap("reza para Ogum"), /rezas e cantigas do terreiro/);
  assert.match(cap("o que oferecer para Oxum"), /oferendas de cada orix/);
  assert.match(cap("o que é uma falange?"), /falanges de Exu e Pombagira/);
  assert.match(cap("como assentar Exu"), /assentamentos de Exu/);
  assert.match(cap("vou perder meu emprego?"), /achar um bom emprego/, "pergunta da vida leva uma receita do livro");
  assert.doesNotMatch(cap("minha mãe faleceu"), /material como se faz/);
  const nomes = ["okanran", "ejioko", "etaogunda", "irosun", "oxe", "obara", "odi", "ejionile", "ossa", "ofun", "owarin", "ejilaxebora", "ejiologbon", "ika", "obeogunda", "alafia"];
  nomes.forEach((n, i) => {
    const q = L.abrirMesa(`ebo de ${n}`, natal, FUSO).perguntas[0];
    assert.equal(q.wholeSection.numero, i + 1, n);
  });
  assert.equal(L.temaDe("minha mãe morta apareceu no sonho"), "saude");
});

test("Porta: a primeira palavra usa a conta verdadeira do dia, sem buraco e sem palavra proibida", () => {
  const numeros = new Set(), anos = new Set();
  for (let i = 0; i < 900; i++) {
    const dia = new Date(Date.UTC(1930, 0, 1) + i * 32 * 86_400_000).toISOString().slice(0, 10);
    if (dia > "2008") break;
    const p = L.perfilNatal("", dia, null), { conta, pergunta } = L.palavraDaPorta(dia, p);
    numeros.add(p.destinyNumber); anos.add(p.personalYear);
    assert.ok(conta.includes(p.signoSolar) && /nasceu num/.test(conta) && conta.includes(`**${p.destinyNumber}**`), dia);
    assert.doesNotMatch(conta + pergunta, /undefined|null|NaN|simb[oó]lic|\bIA\b|intelig[eê]ncia/i, dia);
    assert.ok(pergunta.endsWith("?"), pergunta);
  }
  for (let n = 1; n <= 9; n++) { assert.ok(numeros.has(n), `destino ${n}`); assert.ok(anos.has(n), `ano ${n}`); }
  assert.equal(L.perfilNatal("", "1990-05-15", null).signoSolar, "Touro");
  assert.match(L.chamadoDaPorta(new Date(2026, 0, 1, 20)), /Boa noite/);
});

test("Porta: o dia escrito à mão vira data certa, e o ano pessoal começa no aniversário", () => {
  assert.equal(L.comBarras("15051990"), "15/05/1990"); assert.equal(L.comBarras("5/3/1980"), "05/03/1980"); assert.equal(L.comBarras("1990-05-15"), "15/05/1990");
  assert.equal(L.diaEscrito("15/05/1990"), "1990-05-15"); assert.equal(L.diaEscrito("31/02/1990"), ""); assert.equal(L.diaEscrito("15/05/90"), "");
  assert.match(L.palavraDaPorta("1990-05-14", L.perfilNatal("", "1990-05-14", null)).conta, /segunda-feira\*\*, que é o meu dia/);
  assert.equal(L.anoDoCicloPessoal("1990-05-15", new Date("2027-05-14T15:00:00Z")), 2026);
  assert.equal(L.anoDoCicloPessoal("1990-05-15", new Date("2027-05-15T15:00:00Z")), 2027);
});

test("Outra pessoa: o nome sai inteiro, sem cortar no \"da Silva\" e sem engolir a data", () => {
  const casos = [
    ['Exu, e o João Carlos da Silva, 03/11/1985?','João Carlos da Silva'],['nome: João Carlos da Silva nascido em 03/11/1985','João Carlos da Silva'],
    ['Nome completo dele: joão carlos da silva 03/11/1985','joão carlos da silva'],['Nome: Maria das Dores de Souza e Silva\nNascimento: 03/11/1985','Maria das Dores de Souza e Silva'],
    ['Exu João Carlos da Silva 03/11/1985 me ama?','João Carlos da Silva'],['Jogue Tarot para mim com Ana Paula dos Santos (03/11/1985)','Ana Paula dos Santos'],
    ['Meu Marido Pedro Henrique de Souza nasceu em 03/11/1985','Pedro Henrique de Souza'],['Eu sou Ana Lima e ele é Carlos Eduardo Reis, 03/11/1985','Carlos Eduardo Reis'],
    ['JOÃO CARLOS DA SILVA 03/11/1985','JOÃO CARLOS DA SILVA'],["Antônio D'Ávila Sá-Pereira 03/11/1985","Antônio D'Ávila Sá-Pereira"],['ele nasceu em 03/11/1985','' ],['O João nasceu 03/11/1985','' ],
    ['03/11/1985 Rita de Cássia Moura','Rita de Cássia Moura'],['Nome dela: Fernanda','Fernanda'],['Boa noite Exu quero saber da Bia Dias Tardelli 03/11/1985','Bia Dias Tardelli'],
    ['nome: Emanuel Domingos Asafe 03/11/1985','Emanuel Domingos Asafe'],['Nome: Dona Rosa Dias 03/11/1985','Rosa Dias']
  ];
  for (const [escrito, nome] of casos) assert.equal(L.nomeDaOutraPessoa(escrito), nome, escrito);
});

test("Exu abre o capítulo pedido, o verbete do sonho e o ensino dos dezesseis fechados", async () => {
  const texto = (t) => `${t} `.repeat(40);
  const livro = [
    "# O vampirismo espiritual", texto("Quando um suga a força do outro, os dois adoecem."),
    "# Letra B", "boi — manso: trabalho com lucro\n\nbarco — em águas calmas: amor que chega",
    "# Letra C", "cobra — matar: vitória sobre quem atrapalhava\n\ncama — vazia: saudade",
    "# O jogo de búzios (V): as qualidades e o Òpírá", "## O Òpírá: os dezesseis búzios fechados", texto("O número da caída é zero e pede limpeza com urgência."),
  ].join("\n\n");
  const chave = process.env.GEMINI_API_KEY; process.env.GEMINI_API_KEY = "";
  const db = L.fakeFirestore();
  const preparar = async () => { for (let i = 0; i < 50; i++) if ((await L.cloudPrepare()).done) return; assert.fail("não terminou"); };
  const pergunta = (m) => L.getBookContext(L.abrirMesa(m, natal, FUSO).perguntas);
  try {
    L.__useCloudForTests(db);
    await L.cloudIngest([{ title: "Livro da casa", tradition: "Umbanda", content: livro }]);
    await preparar();
    // Livro que já estava no Cérebro: sem a lista de capítulos, "Preparar busca" completa sem reenviar.
    const [ficha] = [...db.cols.get("rag_books").values()];
    delete ficha.store.titulos;
    await db.collection("rag_meta").doc("state").set({ revision: "antiga" });
    L.__useCloudForTests(db);
    assert.doesNotMatch(await pergunta("Exu, sonhei com cobras"), /Sonho: cobra/);
    assert.equal(await L.cloudPending(), true);
    await preparar();
    L.__useCloudForTests(db);
    assert.match(await pergunta("Exu, me explique o vampirismo espiritual"), /suga a força/);
    const sonho = await pergunta("Exu, sonhei com cobras, o que significa?");
    assert.match(sonho, /Sonho: cobra — matar: vitória/);
    assert.doesNotMatch(sonho, /Sonho: cama/);
    assert.match(await L.getBookContext(L.oracleBookQuestions({ buzios: { openCount: 0, oduName: "Òpìrà" } }, "")), /pede limpeza com urgência/);
  } finally {
    L.__useCloudForTests(null);
    process.env.GEMINI_API_KEY = chave ?? "";
  }
});

test("Odù pelo número: ensina, com os ebós do livro, sem abrir jogo", () => {
  const plano = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (const q of ["odu 7 o que diz e ebos para positivo", "me fala do odu número 7", "7º odu", "sete búzios abertos, o que quer dizer?"]) {
    const m = L.abrirMesa(q, natal, FUSO);
    assert.equal(m.pecas.length, 0, q);
    assert.equal(m.raw, undefined, q);
    assert.equal(plano(m.rotulo), "Odi", q);
    assert.match(m.regra, /Nenhum jogo foi feito[\s\S]*na ordem de chegada de Ifá, o 7º é/, q);
  }
  assert.equal(plano(L.abrirMesa("odu 7 de ifá, o que ele ensina?", natal, FUSO).rotulo), "Obara Meji");
  for (const q of ["qual ebó para dinheiro?", "o que o livro diz de ebó para amor", "quais os odus?"]) assert.equal(L.pediuJogo(q), false, q);
  for (const q of ["jogue os búzios e me diga o ebó", "tire as cartas para mim", "qual o meu odu?"]) assert.equal(L.pediuJogo(q), true, q);
});

test("Cada pergunta e a sua resposta são uma conversa; a saudação fica de fora", () => {
  const f = (id, sender) => ({ id, userId: "u", sender, text: "x", timestamp: "2026-12-31T10:00:00.000Z" });
  const c = L.conversasDe([f("msg_init", "exu"), f("msg_u_1", "user"), f("msg_b_1", "exu"), f("exu_welcome_1", "exu"), f("msg_u_2", "user"), f("msg_u_3", "user"), f("msg_b_3", "exu")]);
  assert.deepEqual(c.map((x) => x.ids), [["msg_init"], ["msg_u_1", "msg_b_1"], ["msg_u_2"], ["msg_u_3", "msg_b_3"]]);
  assert.match(L.saudacaoDeExu({ name: "flavio costa" }, []), /Flavio/);
});

test("Ebó pedido pelo número abre aquele ebó, sem jogo", () => {
  assert.deepEqual(L.ebosPedidos('ebó 268'), [268]);
  assert.deepEqual(L.ebosPedidos('me ensina os ebós 256, 268 e 271'), [256, 268, 271]);
  for (const q of ['e o 268?', '268', 'me ensina o 268']) assert.deepEqual(L.ebosPedidos(q), [268]);
  for (const q of ['tenho 268 reais, compro?', 'nasci em 78, e agora?']) assert.deepEqual(L.ebosPedidos(q), []);
  assert.deepEqual(L.ebosPedidos('como faz o ebó número 280 passo a passo?'), [280]);
  for (const q of ['ebó de 7 dias', 'ebó 7 velas', 'ebó com 2 pombos', 'ebó 700', 'qual ebó para dinheiro?']) assert.deepEqual(L.ebosPedidos(q), []);
  for (const [n, odu] of [[2, 1], [45, 2], [77, 2], [78, 3], [281, 7], [282, 8], [666, 16]]) {
    const s = L.eboPeloNumero(n).wholeSection;
    assert.ok(s.chapter.test(`${odu}º Odu: x`));
    assert.ok(s.keep.test(`Nº — Para quê | O que se faz\n${n} — sorte | um galo`));
    assert.ok(!s.keep.test(`${n}0 — sorte | um galo\n1${n} — outra`));
  }
  assert.ok(L.eboPeloNumero(1).wholeSection.start.test('Ebó 1: para adquirir sabedoria'));
  const m = L.abrirMesa("ebó 268 passo a passo", natal, FUSO);
  assert.equal(m.pecas.length, 0);
  assert.match(m.regra, /Nenhum jogo foi feito[\s\S]*268 \(odù Odi Meji\)/);
});

test("a lista dos ebós do odù sai inteira, na ordem, e sem asterisco solto", () => {
  const livro = `1. [Livro | 7º Odu: Odi Meji | p. 1]: "246 — amuleto de proteção | folhas 248 — problemas conjugais | uma galinha 252 — segurança da casa | folhas secas 281 — recuperar um doente | um coco"`;
  const escrito = "Òdí fala da cova.\n\n**Ebó 248**\n* *Para que serve:* Reatar laços.\n\n**O livro traz ainda:**\n* Ebó 245: Graça de um Egum.\n* Ebó 254: Dinheiro.\n\nQual deles toca você?";
  const saiu = L.completarEbos(escrito, livro, 7);
  const citados = [...saiu.matchAll(/Ebó (\d+)/g)].map((m) => Number(m[1]));
  assert.deepEqual([...new Set(citados)].sort((a, b) => a - b), Array.from({ length: 37 }, (_, i) => 245 + i));
  assert.deepEqual(citados.slice(1), [...citados.slice(1)].sort((a, b) => a - b));
  assert.ok(saiu.includes('- Ebó 252: Segurança da casa.'));
  assert.equal(saiu.endsWith('\n\nQual deles toca você?'), true);
  assert.equal(L.completarEbos(saiu, livro, 7), saiu);
  assert.match(L.completarEbos('Òdí fala da cova.\n\nQual deles toca você?', livro, 7), /^Òdí fala da cova\.\n\n\*\*O livro traz ainda\*\*\n- Ebó 245: Alcançar[\s\S]*\n\nQual deles toca você\?$/);
  const todos = Array.from({ length: 16 }, (_, i) => L.numerosDoOdu(i + 1)).flat();
  assert.deepEqual(todos, Array.from({ length: 665 }, (_, i) => i + 2));
  assert.equal(L.abrirMesa('me fala do odu odi e seu ebo', natal, 'America/Sao_Paulo').ebosDe, 7);
  for (const q of ['qual ebó do odu odi para dinheiro?', 'me fala do odu odi']) assert.equal(L.abrirMesa(q, natal, 'America/Sao_Paulo').ebosDe, undefined, q);
});

const CAPITULO = [
  '# Ìrosùn Òtúrúpọ̀n (Irosotrupon)', 'Sinal no opelê: perna direita Ìrosùn, perna esquerda Òtúrúpọ̀n.',
  '## 1. Reza do odù', 'Reza de ensaio, com palavras de teste.',
  '## 2. O que Ìrosùn Òtúrúpọ̀n diz na consulta', '• Primeira fala de ensaio do odù.',
  '## 3. O que nasceu neste odù', '• Nasceu a coisa de ensaio.',
  '## 4. Preceitos', '• Preceito de ensaio, só para teste.',
  '## 6. Amuleto de defesa (atrás da porta)', 'Material de ensaio dentro de um pano vermelho.',
  '## 7. Resumo para a leitura', '• Conselho central: conselho de ensaio.',
  '# Ọ̀yẹ̀kú Ogbè (Oyekunilogbe)', '## 2. O que Ọ̀yẹ̀kú Ogbè diz na consulta', '• Fala de viagem e de demora.',
  '## 6. Trabalhos de Ọ̀yẹ̀kú Ogbè', '1. Pó para conseguir coisas boas. Modo de ensaio um.\n\n2. Banho. Modo de ensaio dois.\n\n3. Para agradar Ọ̀ṣun. Modo de ensaio três.',
  '# Os sentidos ampliados de cada carta', '• 4 A Casa — Sentido de ensaio da casa.\n\n• 14 A Raposa — Sentido de ensaio da raposa.',
].join('\n\n');

test("O odù da vida sai das oito mãos, como no exemplo do livro", () => {
  assert.equal(L.oduDasMaos([3, 6, 8, 7, 9, 13, 15, 2]).name, "Ìká Òdí");
  for (const q of ["qual meu odu verdadeiro e qual ebo fazer", "Qual é o meu odù de nascimento?", "qual odu me rege?", "qual o meu odu"]) assert.equal(L.pedeOduDaVida(q), true, q);
  for (const q of ["qual meu odu de hoje", "consulte o Ifá para mim", "me fala do odu 7", "ebó de Odi"]) assert.equal(L.pedeOduDaVida(q), false, q);
});

test("O capítulo do odù chega inteiro, e nenhum trabalho dele fica de fora", async () => {
  L.__useCloudForTests(L.fakeFirestore());
  await L.cloudIngest([{ title: "Livro da casa", tradition: "Umbanda", content: CAPITULO }]);
  for (let i = 0; i < 50; i++) if ((await L.cloudPrepare()).done) break;
  const livro = await L.getBookContext(L.oracleBookQuestions({ ifa: L.ifaOdu(4, 11) }, ""));
  for (const t of ["Reza de ensaio", "Nasceu a coisa", "Amuleto de defesa", "pano vermelho"]) assert.ok(livro.includes(t), t);
  assert.match(L.escreverTrabalhos("Leitura dele.\n\nO que você teme?", livro, "Ìrosùn Òtúrúpọ̀n"), /Amuleto de defesa[\s\S]*pano vermelho[\s\S]*O que você teme\?$/);
  const carta = await L.getBookContext(L.oracleBookQuestions({ baralhoCigano: { cards: [{ card: { number: 4, name: "A Casa" } }] } }, ""));
  assert.ok(carta.includes("Sentido de ensaio da casa") && !carta.includes("ensaio da raposa"));
  L.__useCloudForTests(null);
});

test("os trabalhos do odù saem todos, e o pedido pelo nome vem inteiro", () => {
  const linha = (cap, secao, texto) => `1. [Livro | ${cap} › ${secao} | p. 1]: "${texto}"`;
  const livro = [
    linha("Subtítulo solto", "2. O que Ọ̀yẹ̀kú Ogbè diz na consulta", "• Fala de ensaio."),
    linha("Autor | Tradição | Subtítulo solto", "5. Trabalhos", "Explicação de ensaio: 1. Paz de ensaio. Modo um. 2. Porta de ensaio. Modo dois com pólvora."),
    linha("Ọ̀yẹ̀kú Ogbè (x)", "6. Èṣù de Ọ̀yẹ̀kú Ogbè: Èṣù Fulano", "Carga de ensaio."),
    linha("Ọ̀yẹ̀kú Ogbè (x)", "3. Itan", "O barco de ensaio. Aqui um homem de ensaio foi viajar. Voltou com ¶ duas canoas."),
    linha("Subtítulo solto", "7. Resumo para a leitura", "• Ire: viagem, casa própria. • Osogbo: prisão, traição. • Conselho: esperar."),
  ].join("\n");
  const todos = L.montarOdu("Perigo iminente. Fala da viagem.\n\n[[ITAN 1]]", livro, "Ọ̀yẹ̀kú Ogbè", { abertura: "Abertura.", leitura: true, ebo: true, pergunta: "qual ebó fazer" });
  for (const t of ["Abertura.", "O que Ọ̀yẹ̀kú Ogbè diz na consulta, como está no livro", "- Fala de ensaio.", "**Ire:** viagem, casa própria.", "sentença:** prisão, traição.", "Itan de Ọ̀yẹ̀kú Ogbè, como está no livro: O barco de ensaio", "duas canoas", "Explicação de ensaio:", "Modo um.", "Modo dois", "Pólvora queima", "Èṣù Fulano."]) assert.ok(todos.includes(t), t);
  assert.ok(!/Carga de ensaio|iminente|ITAN 1/.test(todos) && todos.endsWith("proteção?"));
  assert.ok(L.escreverTrabalhos("Certo.", livro, "Ọ̀yẹ̀kú Ogbè", "trabalho Exu Fulano Oyeku Ogbe").includes("Carga de ensaio."));
  assert.equal(L.continuaOdu("Inimigo", todos), "Ebó de Ọ̀yẹ̀kú Ogbè para Inimigo");
  assert.equal(L.continuaOdu("meu amor vai voltar?", todos), "meu amor vai voltar?");
  const comPreceitos = L.escreverPreceitos("Fala.\n\nQuer?", linha("Ọ̀yẹ̀kú Ogbè (x)", "5. Preceitos", "• O awo não come. • Regra dois."), "Ọ̀yẹ̀kú Ogbè");
  assert.match(comPreceitos, /\n- O awo não come\.\n- Regra dois\.\n\nQuer\?$/);
  assert.ok(L.pedeTrabalho("qual ebó fazer?") && !L.pedeTrabalho("vou arrumar trabalho? joga ifá") && !L.pedeTrabalho("me ensina a reza de Osa Meji"));
});

const F = L.fala;
const tem = (t, parte) => assert.ok(t.includes(parte), t);
const fim = (t, parte) => assert.ok(t.endsWith(parte), t);
const DO_LIVRO = [
  '1. [Casa — Parte IX | Os axés da casa › Axé de ensaio para união | p. 1]: "• Material: um pote de teste, mel e fitas. Ponha o mel no pote e amarre com as fitas; deixe numa praça."',
  '2. [Casa — Parte XII | As 78 cartas e as suas traduções › XXI — O Mundo | p. 2]: "• Rege: Ensaio • Em resumo: Realização de teste. • Conselho: siga de teste."',
  '3. [Casa — Parte V | As divindades › Orixá de Ensaio | p. 3]: "O dono do teste. Vive na mata de ensaio e veste verde."',
  '4. [Casa — Parte IX | 7º Odu: Odi Meji › Abertura | p. 4]: "Nº — Para quê | O que se faz 245 — sorte de teste | um galo 246 — proteção de teste | folhas secas 247 — casa de teste | um coco"',
].join('\n');
const DE_CABECA = `Decida isso sem pressa, porque a escolha é sua. O livro diz: "a coruja azul manda esperar". Esse fundamento ensina calma.

Para resolver, o livro prescreve um preceito simples:

Tome um banho de alecrim com sal grosso. Ferva a água e acenda uma vela roxa. Depois devolva os restos à terra.

O que você ainda não me contou?`;

test('receita, citação e "o livro diz" só saem pela mão do site', () => {
  const vida = F.montarFala(`${DE_CABECA}\n[[LIVRO 1]]`, DO_LIVRO, { modo: 'vida', pergunta: 'meu amor esfriou' });
  assert.doesNotMatch(vida, /coruja|alecrim|vela roxa|restos|fundamento|preceito|\[\[/);
  tem(vida, 'Decida isso sem pressa, porque a escolha é sua.');
  tem(vida, '**Axé de ensaio para união, com as palavras do livro**\n**Material:** um pote de teste, mel e fitas. Ponha o mel no pote e amarre com as fitas; deixe numa praça.');
  fim(vida, 'O que você ainda não me contou?');
  // Quem disse que nada serve é respeitado; número que não existe não derruba a resposta.
  assert.doesNotMatch(F.montarFala('Decida você.\n[[LIVRO 0]]', DO_LIVRO, { modo: 'vida', pergunta: 'x' }), /com as palavras do livro/);
  assert.match(F.montarFala('[[LIVRO 99]]', DO_LIVRO, { modo: 'receita', pergunta: 'axé de união' }), /pote de teste/);
});

test('"o livro ensina que você…" vira fala dele; o resto que ele põe na boca do livro sai', () => {
  const limpa = (t) => F.limparFala(t, DO_LIVRO, 'e o trabalho?');
  assert.equal(limpa('Com O Mundo na mesa, o livro ensina que você fecha um ciclo.'), 'Com O Mundo na mesa, você fecha um ciclo.');
  assert.equal(limpa('Vá com calma. O livro ensina que tartaruga dourada carrega montanha.'), 'Vá com calma.');
  assert.equal(limpa('Vá com calma. Isso se chama Ọ̀tùnbàjẹ́ na língua antiga.'), 'Vá com calma.');
  assert.equal(limpa('O livro da casa custa R$ 97 e está na tela O livro.'), 'O livro da casa custa R$ 97 e está na tela O livro.');
});

test('o que saiu no jogo leva o texto do livro, e o ensino vem do trecho apontado', () => {
  const jogo = F.montarFala('O Mundo diz que um ciclo seu termina.\n[[LIVRO 0]]', DO_LIVRO, { modo: 'jogo', pergunta: 'x', pecas: [{ titulo: 'Coringa: O Mundo', nomes: ['O Mundo'] }], frase: 'Abro a mesa.' });
  assert.match(jogo, /^Abro a mesa\.\n\n/);
  tem(jogo, '**Coringa: O Mundo**\n- **Rege:** Ensaio\n- **Em resumo:** Realização de teste.\n- **Conselho:** siga de teste.');
  const quem = F.moldeDaFala(DO_LIVRO, { modo: 'ensino', pergunta: 'quem é o orixá de ensaio?' });
  const n = /(\d+)\. Orixá de Ensaio/.exec(quem)[1];
  tem(F.montarFala(`[[LIVRO ${n}]]`, DO_LIVRO, { modo: 'ensino', pergunta: 'quem é?' }), '**Orixá de Ensaio, com as palavras do livro**\nO dono do teste. Vive na mata de ensaio e veste verde.');
});

test('ebó pelo número e lista do odù saem inteiros, na ordem, com as palavras do livro', () => {
  assert.equal(F.montarFala('', DO_LIVRO, { modo: 'receita', ebos: [246] }), '**Ebó 246, com as palavras do livro**\n**Para quê:** proteção de teste\n**O que se faz:** folhas secas');
  const lista = F.ebosInteiros(DO_LIVRO, 7);
  tem(lista, '- **Ebó 245, para quê: sorte de teste.** um galo\n- **Ebó 246, para quê: proteção de teste.** folhas secas');
  const citados = [...lista.matchAll(/^- \**Ebó (\d+)/gm)].map((m) => Number(m[1]));
  assert.deepEqual(citados, Array.from({ length: 37 }, (_, i) => 245 + i));
});

const DE_TIPOS = [
  '1. [Casa — Parte IX | Os axés da casa › Axé de ensaio para união de casal | p. 1]: "• Material: um pote de teste, mel e fitas. Ponha o mel no pote e amarre com as fitas; deixe numa praça."',
  '2. [Casa — Parte IX | Os banhos de ensaio › Banho de ensaio para o amor | p. 2]: "• Material: pétalas de teste e canela. Ferva a água, junte as pétalas de teste e jogue do pescoço para baixo."',
  '3. [Casa — Parte IX | As rezas de ensaio › Reza de ensaio para a casa | p. 3]: "• Diga três vezes as palavras de teste, com a mão no peito, antes de dormir e ao levantar."',
  '4. [Casa — Parte XII | As 78 cartas e as suas traduções › XXI — O Mundo | p. 4]: "• Rege: Ensaio • Em resumo: Realização de teste. • Conselho: siga de teste."',
].join('\n');
const MESA = [{ titulo: 'Coringa: O Mundo', nomes: ['O Mundo'] }];

test('pediu banho no jogo, recebe banho; pediu banho e reza, recebe um de cada', () => {
  const banho = 'Tire o tarot para mim: meu amor esfriou. O que eu faço, e qual banho o livro manda fazer?';
  assert.doesNotMatch(F.moldeDaFala(DE_TIPOS, { modo: 'jogo', pergunta: banho, pecas: MESA }), /\d\. Axé de ensaio/);
  for (const marca of ['[[LIVRO 1]]', '[[LIVRO 0]]', '[[LIVRO 99]]', '']) {
    const r = F.montarFala(`O Mundo fecha um ciclo.\n${marca}`, DE_TIPOS, { modo: 'jogo', pergunta: banho, pecas: MESA });
    tem(r, '**Banho de ensaio para o amor, com as palavras do livro**');
    assert.doesNotMatch(r, /pote de teste|Procurei no livro/);
  }
  const dois = F.montarFala('O Mundo fecha um ciclo.\n[[LIVRO 1]]', DE_TIPOS, { modo: 'jogo', pergunta: 'tire as cartas para mim: qual banho e qual reza para a minha casa?', pecas: MESA });
  tem(dois, '**Banho de ensaio para o amor');
  tem(dois, '**Reza de ensaio para a casa');
  // Doença não tira da pessoa o que ela pediu com todas as letras.
  tem(F.montarFala('O Mundo fecha um ciclo.\n[[LIVRO 0]]', DE_TIPOS, { modo: 'jogo', pergunta: 'tire as cartas para mim: qual banho para a minha saúde?', pecas: MESA, acolher: true }), '**Banho de ensaio');
});

test('o que o livro não tem é dito com franqueza, e quem não pediu receita não recebe à força', () => {
  const r = F.montarFala('[[LIVRO 1]]', DE_TIPOS, { modo: 'receita', pergunta: 'me ensina uma defumação para união' });
  assert.match(r, /^Procurei no livro e não achei uma defumação para isso\. O que ele traz para o seu caso está abaixo, inteiro\.\n\n\*\*/);
  assert.doesNotMatch(F.montarFala('O Mundo fecha um ciclo.\n[[LIVRO 0]]', DE_TIPOS, { modo: 'jogo', pergunta: 'tire as cartas para mim: meu amor volta?', pecas: MESA }), /Banho de ensaio|Axé de ensaio|Procurei/);
});

test('entende o que foi pedido, e procura no livro a seção certa', () => {
  assert.deepEqual(L.tiposPedidos('qual banho e qual vela eu faço?'), ['banho', 'vela']);
  assert.deepEqual(L.tiposPedidos('me ensina uma reza'), ['reza']);
  assert.deepEqual(L.tiposPedidos('a minha reza foi ouvida?'), []);
  assert.deepEqual(L.tiposPedidos('meu amor volta?'), []);
  const nomes = (t) => L.doTipoPedido(t).filter((q) => q.exato).map((q) => q.query);
  tem(nomes('qual banho para trazer meu amor?').join('|'), 'amor');
  assert.match(nomes('qual banho para ganhar dinheiro?')[0], /financeira/);
  assert.match(nomes('uma reza contra inveja')[0], /perigo|mau-olhado/);
  assert.deepEqual(L.doTipoPedido('meu amor volta?'), []);
});

test('resposta que é só o número do trecho é resposta, e não vazio', async () => {
  const ai = (text) => ({ models: { generateContent: async () => ({ text, candidates: [{ finishReason: 'STOP' }] }) } });
  const p = { systemInstruction: 's', prompt: 'p', tempoTotalMs: 9_000 };
  assert.equal((await L.escreverLeitura({ ...p, ai: ai('[[LIVRO 2]]') })).texto, '[[LIVRO 2]]');
  await assert.rejects(L.escreverLeitura({ ...p, ai: ai('ok') }));
});

test('mandou jogar e também quer aprender: joga', () => {
  assert.equal(L.pediuJogo('Tire o tarot para mim e me ensina um banho para amor'), true);
  assert.equal(L.pediuJogo('me ensina como jogar búzios'), false);
});

test('no Ifá, o que o capítulo do odù não traz vem de outra parte do livro, e o convite não se repete', () => {
  const livro = `${DE_TIPOS}\n5. [Casa — Parte I | Ogbè Ensaio (Ogbensaio) › 5. Trabalhos | p. 5]: "• Casa de teste: um coco na porta."`;
  const escrito = '**Os trabalhos de Ogbè Ensaio, como está no livro**\n- **Casa de teste:** um coco na porta.\n\nCONVITE';
  const r = F.completarPedido(escrito, livro, 'Ogbè Ensaio', 'consulte o Ifá para mim: qual banho para o amor?', 'CONVITE');
  tem(r, 'Nos trabalhos do capítulo de Ogbè Ensaio não vem um banho. Em outra parte, o livro traz:\n\n**Banho de ensaio para o amor, com as palavras do livro**');
  assert.equal(String(r.split('CONVITE').length), '2');
  fim(r, 'CONVITE');
  assert.equal(F.completarPedido(escrito, livro, 'Ogbè Ensaio', 'consulte o Ifá para mim sobre amor', 'CONVITE'), escrito);
});

test('o nome citado conta: reza de um orixá não vira reza de outro nome parecido', () => {
  const livro = [
    '1. [Casa — Parte I | Ìká Ògúndá › 1. Reza do odù | p. 1]: "Palavras de teste do odù, ditas de pé, três vezes, com a mão no peito e a porta aberta."',
    '2. [Casa — Parte V | Oríkìs, rezas e cantigas do terreiro › Ògún | p. 2]: "Palavras de teste do orixá, ditas de joelhos, sete vezes, com a mão no chão e a luz acesa."',
    '3. [Casa — Parte IX | Os banhos de ensaio › Banho de ensaio para o amor | p. 3]: "• Ferva pétalas de teste e jogue do pescoço para baixo, numa noite de lua crescente."',
    '4. [Casa — Parte IX | Os banhos de ensaio › Banho de Maria Padilha de ensaio para atrair | p. 4]: "• Ferva rosas de teste e jogue do pescoço para baixo, numa segunda-feira de lua cheia."',
  ].join('\n');
  const pede = (pergunta) => F.montarFala('[[LIVRO 1]]', livro, { modo: 'receita', pergunta });
  assert.match(pede('reza de Ogum'), /^\*\*Ògún, com as palavras do livro\*\*/);
  assert.match(pede('banho de Maria Padilha para amor'), /^\*\*Banho de Maria Padilha de ensaio/);
  assert.match(pede('Maria Padilha, qual banho para amor?'), /^\*\*Banho de ensaio para o amor/);
});
