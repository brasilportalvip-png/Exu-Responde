import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  calculateSpiritualProfile,
  formatSpiritualProfileForPrompt
} = require("../dist/api.test.cjs");

test("Spiritual Profile: calculateSpiritualProfile gera mapa completo com signos, elementos, planeta e números", () => {
  const profile = calculateSpiritualProfile(
    "Clarice Lispector dos Santos",
    "1990-05-15",
    "10:45",
    "Recife - PE"
  );

  assert.ok(profile, "Perfil deve existir");
  assert.equal(profile.signoSolar, "Touro");
  assert.equal(profile.elementoSigno, "Terra");
  assert.equal(profile.planetaRegente, "Vênus");

  // Odù, orixá e Exu não saem de conta de nome e data: não podem voltar a aparecer aqui.
  for (const campo of ["oduPrincipal", "oduNumero", "orixaAfinidade", "exuAfinidade", "arquetipoDominante", "assinaturaEnergetica"]) {
    assert.equal(profile[campo], undefined, campo);
  }
  // Conta feita à parte: 15/05/1990 → 6 + 5 + 1 = 12 → 3
  assert.equal(profile.destinyNumber, 3);
  // Lua em Capricórnio e Vênus em Áries no céu daquele dia
  assert.equal(profile.luaNatal, "Capricórnio");
  assert.ok(profile.planetasNatais.some((a) => a.astro === "Vênus" && a.signo === "Áries"));

  assert.equal(typeof profile.destinyNumber, "number");
  assert.equal(typeof profile.soulNumber, "number");
  assert.equal(typeof profile.expressionNumber, "number");
  assert.equal(typeof profile.personalYear, "number");

  assert.ok(profile.mapaVibracional, "Mapa vibracional deve existir");
  const { Fogo, Terra, Ar, Agua } = profile.mapaVibracional;
  assert.ok(Math.abs(Fogo + Terra + Ar + Agua - 100) <= 2, "As partes somam 100%");
});

test("Spiritual Profile Prompt: perfil calculado chega ao prompt Gemini sem nenhum campo 'Não calculado'", () => {
  const user = {
    name: "Clarice",
    birthName: "Clarice Lispector dos Santos",
    birthDate: "1990-05-15",
    birthTime: "10:45",
    birthPlace: "Recife - PE"
  };

  const spiritualProps = calculateSpiritualProfile(
    user.birthName,
    user.birthDate,
    user.birthTime,
    user.birthPlace
  );

  const fullUser = {
    ...user,
    ...spiritualProps
  };

  const promptBlock = formatSpiritualProfileForPrompt(fullUser);

  // Validações rigorosas de contrato do prompt
  assert.ok(promptBlock.includes("- Signo solar: Touro"), "Prompt deve conter o signo correto");
  assert.ok(promptBlock.includes("- Elemento astrológico: Terra"), "Prompt deve conter o elemento astrológico");
  assert.ok(promptBlock.includes("- Planeta regente: Vênus"), "Prompt deve conter o planeta regente");
  assert.ok(promptBlock.includes(`- Número de destino (caminho de vida): ${spiritualProps.destinyNumber}`), "Prompt deve conter número de destino");
  assert.ok(promptBlock.includes(`- Número da alma: ${spiritualProps.soulNumber}`), "Prompt deve conter número da alma");
  assert.ok(promptBlock.includes(`- Número de expressão: ${spiritualProps.expressionNumber}`), "Prompt deve conter número de expressão");
  assert.ok(promptBlock.includes(`- Ano pessoal: ${spiritualProps.personalYear}`), "Prompt deve conter ano pessoal");

  assert.ok(!/afinidade|arquétipo/i.test(promptBlock), "Nada de odù, orixá ou Exu inventado");
  assert.ok(promptBlock.includes("isso só se sabe em jogo próprio"));

  // Garante que não sobrou nenhum fallback "Não calculado" ou "Não informado" no mapa completo
  assert.ok(!promptBlock.includes("Não calculado"), "Não deve haver nenhum 'Não calculado' com perfil preenchido");
  assert.ok(!promptBlock.includes("Não calculada"), "Não deve haver nenhum 'Não calculada'");
  assert.ok(!promptBlock.includes("Não informado"), "Não deve haver nenhum 'Não informado'");
});
