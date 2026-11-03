import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import test, { beforeEach } from "node:test";

// Valores exclusivamente simulados, definidos antes de carregar a API.
// Strings vazias impedem dotenv de importar credenciais reais neste processo.
Object.assign(process.env, {
  NODE_ENV: "test", VERCEL: "", VERCEL_ENV: "",
  FIREBASE_PROJECT_ID: "", FIREBASE_CLIENT_EMAIL: "", FIREBASE_PRIVATE_KEY: "",
  FIRESTORE_EMULATOR_HOST: "", ENFORCE_APP_CHECK: "false",
  GEMINI_API_KEY: "MY_GEMINI_API_KEY", API_KEY: "MY_GEMINI_API_KEY",
  MERCADO_PAGO_ACCESS_TOKEN: "TEST-local-only-not-a-real-token",
  MERCADO_PAGO_WEBHOOK_SECRET: "local-test-secret-not-for-production",
  APP_URL: "https://exu-test.example.invalid",
  SMTP_HOST: "", SMTP_USER: "", SMTP_PASS: "", ADMIN_SALES_EMAIL: "",
});
const SECRET = process.env.MERCADO_PAGO_WEBHOOK_SECRET;
const ACCESS_TOKEN = process.env.MERCADO_PAGO_ACCESS_TOKEN;
const require = createRequire(import.meta.url);
// Mesmo módulo CommonJS utilizado pelo bundle da API.
const { Payment, Preference } = require("mercadopago");
const { default: app, getAppFirestore } = require("../dist/api.test.cjs");
const firestore = getAppFirestore();
const payments = new Map();
let paymentCalls;
let preferenceBodies;
let nextId = 900000000;
const paymentId = () => String(++nextId);

beforeEach((t) => {
  process.env.NODE_ENV = "test";
  process.env.MERCADO_PAGO_WEBHOOK_SECRET = SECRET;
  process.env.MERCADO_PAGO_ACCESS_TOKEN = ACCESS_TOKEN;
  payments.clear();
  paymentCalls = [];
  preferenceBodies = [];
  t.mock.method(Payment.prototype, "get", async ({ id }) => {
    paymentCalls.push(String(id));
    assert.ok(payments.has(String(id)), "Pagamento não preparado no mock; acesso externo proibido");
    return structuredClone(payments.get(String(id)));
  });
  t.mock.method(Preference.prototype, "create", async ({ body }) => {
    preferenceBodies.push(structuredClone(body));
    return { id: `pref_${crypto.randomUUID()}`, init_point: "https://checkout.example.invalid/mock" };
  });
  // Bloqueia fetch externo caso alguma integração tente sair dos mocks.
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", (input, options) => {
    const url = new URL(typeof input === "string" ? input : input.url || input);
    assert.equal(url.hostname, "127.0.0.1", "Rede externa proibida neste teste");
    return realFetch(input, options);
  });
});

async function request(path, options = {}) {
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, options);
    return { status: response.status, body: await response.json() };
  } finally {
    server.closeIdleConnections?.();
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

function signature(id, requestId, timestamp = Date.now()) {
  const hash = crypto.createHmac("sha256", SECRET)
    .update(`id:${id};request-id:${requestId};ts:${timestamp};`).digest("hex");
  return `ts=${timestamp},v1=${hash}`;
}

async function notify(id, options = {}) {
  const requestId = crypto.randomUUID();
  const signed = signature(options.signedId ?? id, requestId, options.timestamp);
  return request(options.withoutQuery ? "/api/mercadopago/webhook" :
    `/api/mercadopago/webhook?data.id=${encodeURIComponent(id)}&type=payment`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json", "x-request-id": requestId,
      "x-signature": options.badSignature ? signed.replace(/v1=./, match => match === "v1=0" ? "v1=1" : "v1=0") : signed,
      ...options.headers,
    },
    body: JSON.stringify({ type: "payment", data: { id: options.bodyId ?? id } }),
  });
}

async function createUser() {
  const id = `usr_${crypto.randomUUID()}`;
  const uid = `uid_${crypto.randomUUID()}`;
  const email = `${uid}@example.invalid`;
  const user = { id, firebaseUid: uid, email, emailVerified: true,
    name: "Comprador Teste", credits: 5, xp: 0, level: "Buscador", role: "user", isBlocked: false };
  await firestore.collection("users").doc(id).set(user);
  return { ...user, authorization: `Bearer ${Buffer.from(JSON.stringify({ uid, email, email_verified: true })).toString("base64")}` };
}

async function buySpecial(user, extra = {}) {
  return request("/api/especial/buy", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: user.authorization },
    body: JSON.stringify({ planId: "tarot-marselha", ...extra }),
  });
}

async function specialFixture() {
  const user = await createUser();
  const res = await buySpecial(user);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const orderId = res.body.orderId;
  const id = paymentId();
  payments.set(id, { id, status: "approved", live_mode: true, currency_id: "BRL", transaction_amount: 290,
    external_reference: orderId, metadata: { user_id: user.id, order_id: orderId, plan_id: "tarot-marselha", kind: "special_plan" } });
  return { user, orderId, id };
}

const order = async (orderId) => (await firestore.collection("special_orders").doc(orderId).get()).data();

test("Plano Especial (tarot): sem login não compra", async () => {
  const res = await request("/api/especial/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ planId: "tarot-marselha" }) });
  assert.ok([401, 403].includes(res.status), String(res.status));
  assert.equal(preferenceBodies.length, 0);
});

test("Plano Especial (tarot): preço R$ 290 vem do servidor, mesmo com payload adulterado; plano inválido é recusado", async () => {
  const user = await createUser();
  const res = await buySpecial(user, { price: 1, amount: 1 });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.match(res.body.orderId, /^esp_[a-f0-9]{32}$/);
  assert.equal(preferenceBodies[0].items[0].unit_price, 290);
  assert.equal(preferenceBodies[0].external_reference, res.body.orderId);
  assert.match(preferenceBodies[0].back_urls.success, new RegExp(`\\?especial=${res.body.orderId}&pagamento=sucesso$`));
  const saved = await order(res.body.orderId);
  assert.equal(saved.price, 290); assert.equal(saved.userId, user.id); assert.equal(saved.status, "pending");
  const bad = await buySpecial(user, { planId: "plan_ouro" });
  assert.equal(bad.status, 400);
});

test("Plano Especial (tarot): pago uma única vez, não credita Axé e a tela do comprovante vê o pagamento", async () => {
  const f = await specialFixture();
  const responses = await Promise.all([notify(f.id), notify(f.id)]);
  for (const r of responses) { assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.special, true); assert.equal(r.body.credited, false); }
  assert.deepEqual(responses.map(r => r.body.result).sort(), ["already_processed", "paid"]);
  const saved = await order(f.orderId);
  assert.equal(saved.status, "paid"); assert.equal(saved.paymentId, f.id);
  const user = (await firestore.collection("users").doc(f.user.id).get()).data();
  assert.equal(user.credits, 5, "plano especial não mexe nos créditos Axé");
  const ledger = await firestore.collection("credit_ledger").where("userId", "==", f.user.id).get();
  assert.equal(ledger.docs.length, 0);
  const st = await request(`/api/especial/order?id=${f.orderId}`);
  assert.equal(st.status, 200); assert.equal(st.body.data.paid, true); assert.equal(st.body.data.paymentId, f.id);
});

test("Plano Especial (tarot): valor errado não vira pago; Pix pendente fica pendente; estorno marca estornado", async () => {
  const wrong = await specialFixture(); payments.get(wrong.id).transaction_amount = 289.99;
  const r1 = await notify(wrong.id);
  assert.equal(r1.status, 200); assert.equal(r1.body.result, "amount_mismatch");
  assert.equal((await order(wrong.orderId)).status, "amount_mismatch");

  const pend = await specialFixture(); payments.get(pend.id).status = "pending";
  const r2 = await notify(pend.id);
  assert.equal(r2.status, 200); assert.equal((await order(pend.orderId)).status, "pending_payment");
  payments.get(pend.id).status = "approved";
  assert.equal((await notify(pend.id)).body.result, "paid");
  payments.get(pend.id).status = "refunded";
  assert.equal((await notify(pend.id)).body.result, "reversed");
  assert.equal((await order(pend.orderId)).status, "refunded");
});

test("Plano Especial (tarot): consulta de pedido com id inválido é recusada", async () => {
  assert.equal((await request("/api/especial/order?id=../../users")).status, 400);
  assert.equal((await request(`/api/especial/order?id=esp_${"0".repeat(32)}`)).status, 404);
});
