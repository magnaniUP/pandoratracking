import assert from "assert/strict";
import fs from "fs";
import path from "path";
import {
  isBlockedIpAddress,
  validatePublicUrl,
} from "../src/lib/adGenerator/ssrf.js";
import { extractPageContent } from "../src/lib/adGenerator/pageAnalyzer.js";
import {
  AD_LANGUAGES,
  normalizeLanguageCode,
} from "../src/lib/adGenerator/languages.js";
import {
  GOOGLE_ADS_LIMITS,
  countAdCharacters,
  validateAdBundle,
  validateDescription,
  validateHeadline,
  validateSitelink,
} from "../src/lib/adGenerator/validators.js";
import { getAiConfigurationStatus } from "../src/lib/adGenerator/aiProvider.js";

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

test("1. Proteção SSRF bloqueia localhost, IPs privados, metadados de cloud e protocolos inválidos", () => {
  const blockedUrls = [
    "http://localhost:3000/admin",
    "http://127.0.0.1/secret",
    "http://169.254.169.254/latest/meta-data/",
    "http://metadata.google.internal/computeMetadata/v1/",
    "http://10.0.0.1/internal",
    "http://192.168.1.10/router",
    "http://172.16.5.4/app",
    "http://[::1]:8080/",
    "http://servico.internal/api",
    "file:///etc/passwd",
    "ftp://example.com/file",
    "https://user:pass@example.com/oferta",
  ];

  for (const url of blockedUrls) {
    const res = validatePublicUrl(url);
    assert.equal(res.valid, false, `Deveria bloquear: ${url}`);
  }

  assert.equal(isBlockedIpAddress("::ffff:127.0.0.1"), true);
  assert.equal(isBlockedIpAddress("::ffff:7f00:1"), true);
  assert.equal(isBlockedIpAddress("8.8.8.8"), false);

  const ok = validatePublicUrl("https://exemplo-produto.com/oferta");
  assert.equal(ok.valid, true);
});

test("2. Lista de idiomas contém todos os 13 idiomas obrigatórios e normalização", () => {
  const required = [
    "pl",
    "it",
    "pt-BR",
    "pt-PT",
    "es",
    "en",
    "de",
    "fr",
    "ro",
    "hu",
    "cs",
    "sk",
    "nl",
  ];
  for (const code of required) {
    assert.ok(
      AD_LANGUAGES.some((l) => l.code === code),
      `Idioma ausente: ${code}`
    );
  }
  assert.equal(normalizeLanguageCode("pl-PL"), "pl");
  assert.equal(normalizeLanguageCode("it-IT"), "it");
  assert.equal(normalizeLanguageCode("pt-BR"), "pt-BR");
  assert.equal(normalizeLanguageCode("pt-PT"), "pt-PT");
  assert.equal(normalizeLanguageCode("auto"), null);
});

test("3. Extração de página em Português, Polonês e Italiano sem executar scripts", () => {
  const pages = [
    {
      lang: "pt-BR",
      url: "https://loja.exemplo.com.br/produto",
      html: `<html lang="pt-BR"><head><title>Creme Conforto</title><script>alert(1)</script></head><body><h1>Creme Conforto</h1><p>De R$ 199 por R$ 99</p><a href="/entrega">Entrega</a></body></html>`,
      expectedLang: "pt-BR",
      expectedLink: "https://loja.exemplo.com.br/entrega",
    },
    {
      lang: "pl",
      url: "https://sklep.przyklad.pl/artroflex",
      html: `<html lang="pl-PL"><head><title>Artroflex Active</title></head><body><h1>Artroflex Active</h1><p>99 zł zamiast 198 zł</p><a href="/zamowienie">Zamówienie</a></body></html>`,
      expectedLang: "pl",
      expectedLink: "https://sklep.przyklad.pl/zamowienie",
    },
    {
      lang: "it",
      url: "https://negozio.esempio.it/offerta",
      html: `<html lang="it"><head><title>Benessere Quotidiano</title></head><body><h1>Benessere Quotidiano</h1><p>Spedizione gratuita</p><a href="https://altro-dominio.it/spam">Externo</a></body></html>`,
      expectedLang: "it",
      expectedLink: null,
    },
  ];

  for (const p of pages) {
    const extracted = extractPageContent(p.html, p.url);
    assert.equal(extracted.detectedLanguageHint, p.expectedLang);
    assert.ok(!extracted.bodyText.includes("alert(1)"));
    if (p.expectedLink) {
      assert.ok(
        extracted.internalLinks.some((l) => l.url === p.expectedLink),
        `Deveria extrair link interno ${p.expectedLink}`
      );
    } else {
      assert.equal(extracted.internalLinks.length, 0);
    }
  }
});

test("4. Contagem Unicode e validação de limites do Google Ads", () => {
  const polishText = "Zamiast 198 zł tylko 99 zł!";
  assert.equal(countAdCharacters(polishText), 27);
  assert.equal(validateHeadline(polishText).valid, true);
  assert.equal(validateHeadline("a".repeat(GOOGLE_ADS_LIMITS.headline + 1)).valid, false);

  assert.equal(validateDescription("a".repeat(90)).valid, true);
  assert.equal(validateDescription("a".repeat(91)).valid, false);

  const validSitelink = {
    title: "Confira a oferta oficial",
    description1: "Veja condições reais de compra",
    description2: "Acesse a página do produto",
    url: "https://exemplo.com/produto",
  };
  assert.equal(validateSitelink(validSitelink).valid, true);

  assert.equal(validateHeadline({ original: polishText, pt: "Em vez de 198 só 99!" }).valid, true);
  assert.equal(validateDescription({ original: "a".repeat(90), pt: "a".repeat(90) }).valid, true);
  assert.equal(validateDescription({ original: "a".repeat(91), pt: "a".repeat(50) }).valid, false);

  const validBundle = validateAdBundle({
    headlines: {
      product: Array(30).fill({ original: "Produto Oficial", pt: "Produto Oficial" }),
      promotion: Array(30).fill({ original: "Oferta Especial", pt: "Oferta Especial" }),
      benefits: Array(30).fill({ original: "Mais conforto", pt: "Mais conforto" }),
    },
    descriptions: Array(30).fill({
      original: "Descrição válida dentro do limite.",
      pt: "Descrição válida dentro do limite.",
    }),
    sitelinks: Array(10).fill(validSitelink),
  });
  assert.equal(validBundle.allValid, true);
  assert.equal(validBundle.countsValid, true);

  const invalidBundle = validateAdBundle({
    headlines: {
      product: Array(30).fill("Produto Oficial"),
      promotion: Array(30).fill("Oferta Especial"),
      benefits: Array(29).fill("Mais conforto"), // falta 1
    },
    descriptions: Array(30).fill("Descrição válida dentro do limite."),
    sitelinks: Array(10).fill(validSitelink),
  });
  assert.equal(invalidBundle.allValid, false);
  assert.equal(invalidBundle.countsValid, false);
});

test("5. Credenciais de IA não são expostas no frontend e não há simulação", () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevOpenAi = process.env.OPENAI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    const status = getAiConfigurationStatus();
    assert.equal(status.configured, false);
  } finally {
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
  }

  const pageFile = fs.readFileSync(
    path.join(process.cwd(), "src/app/titulos-descricoes-sitelinks/page.jsx"),
    "utf8"
  );
  assert.ok(!pageFile.includes("GEMINI_API_KEY"));
  assert.ok(!pageFile.includes("OPENAI_API_KEY"));
});

(async () => {
  let passed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`✔ ${t.name}`);
      passed += 1;
    } catch (err) {
      console.error(`✖ ${t.name}`);
      console.error(err);
      process.exitCode = 1;
    }
  }

  console.log(`\nResultado: ${passed}/${tests.length} testes passaram.`);
})();
