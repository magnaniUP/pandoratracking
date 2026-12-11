import assert from "assert/strict";
import fs from "fs";
import path from "path";
import {
  hasExistingAdmin,
  isEmailAlreadyRegistered,
  validateSignupInput,
} from "../src/lib/auth/signup.js";

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

test("1. Validação aprova cadastro válido do primeiro administrador", () => {
  const res = validateSignupInput({
    fullName: "Tiago Barreto",
    email: "Admin@Pandora.com",
    password: "Password123",
    confirmPassword: "Password123",
  });
  assert.equal(res.valid, true);
  assert.equal(res.data.email, "admin@pandora.com");
  assert.equal(res.data.fullName, "Tiago Barreto");
});

test("2. Rejeita cadastro com e-mail inválido", () => {
  const res = validateSignupInput({
    fullName: "Tiago Barreto",
    email: "email-invalido",
    password: "Password123",
    confirmPassword: "Password123",
  });
  assert.equal(res.valid, false);
  assert.match(res.error, /e-mail válido/i);
});

test("3. Rejeita senhas diferentes na confirmação", () => {
  const res = validateSignupInput({
    fullName: "Tiago Barreto",
    email: "admin@pandora.com",
    password: "Password123",
    confirmPassword: "Password456",
  });
  assert.equal(res.valid, false);
  assert.match(res.error, /confirmação/i);
});

test("4. Rejeita senha inválida (curta ou sem letras/números)", () => {
  const shortRes = validateSignupInput({
    fullName: "Tiago Barreto",
    email: "admin@pandora.com",
    password: "Ab1",
    confirmPassword: "Ab1",
  });
  assert.equal(shortRes.valid, false);

  const lettersOnlyRes = validateSignupInput({
    fullName: "Tiago Barreto",
    email: "admin@pandora.com",
    password: "abcdefghij",
    confirmPassword: "abcdefghij",
  });
  assert.equal(lettersOnlyRes.valid, false);
});

test("5. Backend detecta administrador existente e bloqueia segundo cadastro", async () => {
  const mockDbEmpty = { $queryRaw: async () => [{ cnt: 0 }] };
  const mockDbHasAdmin = { $queryRaw: async () => [{ cnt: 1 }] };

  assert.equal(await hasExistingAdmin(mockDbEmpty), false);
  assert.equal(await hasExistingAdmin(mockDbHasAdmin), true);
});

test("6. Backend detecta e-mail já cadastrado", async () => {
  const mockDbFound = { $queryRaw: async () => [{ id: "user-1" }] };
  const mockDbNotFound = { $queryRaw: async () => [] };

  assert.equal(await isEmailAlreadyRegistered(mockDbFound, "a@b.com"), true);
  assert.equal(await isEmailAlreadyRegistered(mockDbNotFound, "a@b.com"), false);
});

test("7. Middleware libera /signup e Login/Signup possuem links bidirecionais", () => {
  const middleware = fs.readFileSync(
    path.join(process.cwd(), "src/middleware.js"),
    "utf8"
  );
  const loginPage = fs.readFileSync(
    path.join(process.cwd(), "src/app/login/page.jsx"),
    "utf8"
  );
  const signupPage = fs.readFileSync(
    path.join(process.cwd(), "src/app/signup/page.jsx"),
    "utf8"
  );

  assert.ok(middleware.includes('"/signup"'));
  assert.ok(loginPage.includes("Ainda não tem uma conta? Criar conta"));
  assert.ok(loginPage.includes('href="/signup"'));
  assert.ok(signupPage.includes("Já tem uma conta? Fazer login"));
  assert.ok(signupPage.includes('href="/login"'));
});

(async () => {
  let passed = 0;
  let failed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      passed += 1;
      console.log(`PASS: ${t.name}`);
    } catch (err) {
      failed += 1;
      console.error(`FAIL: ${t.name}`, err);
    }
  }
  console.log(`\nResumo Signup: ${passed} passou(aram), ${failed} falhou(aram).`);
  if (failed > 0) process.exit(1);
})();
