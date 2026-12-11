import assert from "assert/strict";
import fs from "fs";
import path from "path";
import cryptoMod from "../src/lib/crypto.js";
import {
  checkRateLimit,
  clearRateLimit,
  recordFailedAttempt,
} from "../src/lib/security/rateLimit.js";
import { assertSameOrigin } from "../src/lib/security/csrf.js";

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

test("1. Criptografia e descriptografia AES-256-GCM + proteção contra adulteração", () => {
  const secret = "tg_bot_token_123456:ABCDEF";
  const encrypted = cryptoMod.encrypt(secret);
  assert.ok(encrypted && encrypted.split(":").length === 3);
  assert.notEqual(encrypted, secret);

  const decrypted = cryptoMod.decrypt(encrypted);
  assert.equal(decrypted, secret);

  const parts = encrypted.split(":");
  const tampered = `${parts[0]}:${parts[1]}:${"0".repeat(parts[2].length)}`;
  assert.throws(() => cryptoMod.decrypt(tampered));
});

test("2. Produção exige ENCRYPTION_SECRET_KEY explícita", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevKey = process.env.ENCRYPTION_SECRET_KEY;
  try {
    process.env.NODE_ENV = "production";
    delete process.env.ENCRYPTION_SECRET_KEY;
    assert.throws(() => cryptoMod.encrypt("segredo"), /ENCRYPTION_SECRET_KEY/);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevKey !== undefined) process.env.ENCRYPTION_SECRET_KEY = prevKey;
  }
});

test("3. Anonimização de IP e redação de segredos em logs", () => {
  const hash1 = cryptoMod.hashIp("192.168.1.50");
  const hash2 = cryptoMod.hashIp("192.168.1.50");
  assert.ok(hash1 && hash1.length === 64);
  assert.equal(hash1, hash2);

  const redacted = cryptoMod.redactSecrets(
    "Bearer abc123xyz token=meu_segredo&client_secret=xyz999"
  );
  assert.ok(!redacted.includes("abc123xyz"));
  assert.ok(!redacted.includes("meu_segredo"));
  assert.ok(!redacted.includes("xyz999"));
  assert.ok(redacted.includes("[REDACTED]"));
});

test("4. Rate limiting protege contra tentativas excessivas de login", () => {
  const key = "test-login:127.0.0.1:admin@example.com";
  clearRateLimit(key);

  for (let i = 0; i < 5; i += 1) {
    assert.equal(checkRateLimit(key, { maxAttempts: 5 }).allowed, true);
    recordFailedAttempt(key);
  }

  const blocked = checkRateLimit(key, { maxAttempts: 5 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  clearRateLimit(key);
  assert.equal(checkRateLimit(key, { maxAttempts: 5 }).allowed, true);
});

test("5. Proteção CSRF bloqueia Origin divergente em requisições mutáveis", () => {
  const mkReq = (method, origin, host) => ({
    method,
    headers: {
      get: (name) => {
        if (name === "origin") return origin;
        if (name === "host") return host;
        return null;
      },
    },
  });

  assert.equal(
    assertSameOrigin(mkReq("POST", "https://app.exemplo.com", "app.exemplo.com")).ok,
    true
  );
  assert.equal(
    assertSameOrigin(mkReq("POST", "https://atacante.com", "app.exemplo.com")).ok,
    false
  );
  assert.equal(
    assertSameOrigin(mkReq("GET", "https://atacante.com", "app.exemplo.com")).ok,
    true
  );
});

test("6. Rotas administrativas exigem autenticação no servidor", () => {
  const protectedRoutes = [
    "src/app/api/settings/route.js",
    "src/app/api/audit/route.js",
    "src/app/api/backup/route.js",
    "src/app/api/retention/cleanup/route.js",
    "src/app/api/dashboard/route.js",
    "src/app/api/investments/route.js",
    "src/app/api/reports/route.js",
  ];

  for (const rel of protectedRoutes) {
    const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.ok(
      content.includes("getAuthenticatedUser"),
      `Rota ${rel} deve validar getAuthenticatedUser`
    );
  }
});

test("7. .env.example não contém credenciais reais", () => {
  const envExample = fs.readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
  assert.ok(!envExample.includes("xxlanqihlykvjyohehzd"));
  assert.ok(!envExample.includes("sb_publishable_"));
  assert.ok(envExample.includes("ENCRYPTION_SECRET_KEY"));
  assert.ok(envExample.includes("IP_SALT"));
});

let passed = 0;
let failed = 0;
for (const t of tests) {
  try {
    t.fn();
    passed += 1;
    console.log(`PASS: ${t.name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${t.name}`, err);
  }
}
console.log(`\nResumo Etapa 10: ${passed} passou(aram), ${failed} falhou(aram).`);
if (failed > 0) process.exit(1);
