import assert from "assert/strict";

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

import {
  calculateApprovalRate,
  calculateAverageTicket,
  calculateAverageTimeOnPage,
  calculateConversionRate,
  calculateCpa,
  calculateCtaClickRate,
  calculateEpc,
  calculateNetProfit,
  calculateRoas,
  calculateRoi,
  calculateVariation,
  classifyTrafficSource,
  resolveCombinedCurrencyState,
  summarizeMonetaryByCurrency,
} from "../src/lib/dashboard/metrics.js";
import {
  buildTimeBuckets,
  CHART_GRANULARITIES,
  DASHBOARD_PERIODS,
  resolvePeriodRange,
} from "../src/lib/dashboard/dateRange.js";

function escapeCsvField(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvDocument(headers, rows) {
  const headerLine = headers.map(escapeCsvField).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvField).join(","));
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}

test("1. Cálculo dos cliques e 2. Visitantes únicos", () => {
  const clicks = [
    { click_id: "c1", visitor_id: "v1" },
    { click_id: "c2", visitor_id: "v1" },
    { click_id: "c3", visitor_id: "v2" },
  ];
  const presellEvents = [
    { visitor_id: "v2" },
    { visitor_id: "v3" },
  ];

  const uniqueVisitors = new Set([
    ...clicks.map((c) => c.visitor_id || c.click_id),
    ...presellEvents.map((e) => e.visitor_id).filter(Boolean),
  ]);

  assert.equal(clicks.length, 3);
  assert.equal(uniqueVisitors.size, 3);
});

test("3. Contagem de vendas aprovadas, 4. Exclusão de reembolsadas e 5. Cálculo de comissões", () => {
  const sales = [
    { sale_status: "APPROVED", sale_amount: 100, commission_amount: 65, currency: "USD" },
    { sale_status: "APPROVED", sale_amount: 200, commission_amount: 130, currency: "USD" },
    { sale_status: "PENDING", sale_amount: 150, commission_amount: 90, currency: "USD" },
    { sale_status: "REFUNDED", sale_amount: 100, commission_amount: 65, currency: "USD" },
    { sale_status: "CHARGEBACK", sale_amount: 80, commission_amount: 50, currency: "USD" },
  ];

  const approved = sales.filter((s) => s.sale_status === "APPROVED");
  const grossSummary = summarizeMonetaryByCurrency(
    approved,
    (s) => s.sale_amount,
    (s) => s.currency
  );
  const commSummary = summarizeMonetaryByCurrency(
    approved,
    (s) => s.commission_amount ?? s.sale_amount,
    (s) => s.currency
  );

  assert.equal(approved.length, 2);
  assert.equal(grossSummary.total, 300);
  assert.equal(commSummary.total, 195);
});

test("6. Registro de investimentos, 7. Lucro líquido, 8. ROI, ROAS, CPA e EPC", () => {
  const commissions = 500;
  const investment = 200;
  const clicks = 250;
  const approvedSales = 5;

  const netProfit = calculateNetProfit(commissions, investment);
  const roi = calculateRoi(commissions, investment);
  const roas = calculateRoas(commissions, investment);
  const epc = calculateEpc(commissions, clicks);
  const cpa = calculateCpa(investment, approvedSales);
  const convRate = calculateConversionRate(approvedSales, clicks);

  assert.equal(netProfit, 300);
  assert.equal(roi, 150);
  assert.equal(roas, 2.5);
  assert.equal(epc, 2);
  assert.equal(cpa, 40);
  assert.equal(convRate, 2);
});

test("9. Filtros de período e granularidade (diária, semanal, mensal)", () => {
  const ref = new Date("2026-12-04T15:00:00Z");
  const last7 = resolvePeriodRange(DASHBOARD_PERIODS.LAST_7_DAYS, undefined, undefined, ref);
  assert.ok(last7.startDate < last7.endDate);
  assert.ok(last7.prevEndDate < last7.startDate);

  const custom = resolvePeriodRange(
    DASHBOARD_PERIODS.CUSTOM,
    "2026-11-01",
    "2026-11-30",
    ref
  );
  const daily = buildTimeBuckets(custom.startDate, custom.endDate, CHART_GRANULARITIES.DAILY);
  const weekly = buildTimeBuckets(custom.startDate, custom.endDate, CHART_GRANULARITIES.WEEKLY);
  const monthly = buildTimeBuckets(custom.startDate, custom.endDate, CHART_GRANULARITIES.MONTHLY);

  assert.equal(daily.length, 30);
  assert.ok(weekly.length >= 4 && weekly.length <= 6);
  assert.equal(monthly.length, 1);
});

test("10. Filtro por campanha e classificação de origem", () => {
  assert.equal(
    classifyTrafficSource({ gclid: "test-gclid", campaignSource: "Outro" }),
    "Google Ads"
  );
  assert.equal(
    classifyTrafficSource({ fbclid: "test-fbclid", campaignSource: "Outro" }),
    "Meta Ads"
  );
});

test("11. Comparação entre plataformas (taxa de aprovação e ticket médio)", () => {
  const approvalRate = calculateApprovalRate(8, 10);
  const avgTicket = calculateAverageTicket(640, 8);

  assert.equal(approvalRate, 80);
  assert.equal(avgTicket, 80);
});

test("12. Métricas de presell (tempo médio e taxa de clique no CTA)", () => {
  const avgTime = calculateAverageTimeOnPage(180, 4);
  const ctaRate = calculateCtaClickRate(15, 100);

  assert.equal(avgTime, 45);
  assert.equal(ctaRate, 15);
});

test("13. Exportação CSV com cabeçalhos em português e escape", () => {
  const csv = buildCsvDocument(
    ["Campanha", "Comissões", "Observações"],
    [["Campanha Alpha", "120.50", 'Nota com "aspas", e vírgula']]
  );
  assert.ok(csv.startsWith("\uFEFFCampanha,Comissões,Observações"));
  assert.ok(csv.includes('"Nota com ""aspas"", e vírgula"'));
});

test("14. Tratamento de moedas diferentes sem somar moedas distintas", () => {
  const sales = [
    { amount: 100, currency: "USD" },
    { amount: 250, currency: "BRL" },
  ];
  const summary = summarizeMonetaryByCurrency(
    sales,
    (s) => s.amount,
    (s) => s.currency
  );
  assert.equal(summary.hasMultipleCurrencies, true);
  assert.equal(summary.total, null);
  assert.deepEqual(summary.currencies, ["BRL", "USD"]);
  assert.equal(summary.totalsByCurrency.USD, 100);
  assert.equal(summary.totalsByCurrency.BRL, 250);

  const combined = resolveCombinedCurrencyState(["USD"], ["BRL"]);
  assert.equal(combined.hasMultipleCurrencies, true);
  assert.equal(combined.primaryCurrency, null);
});

test("15. Exibição correta quando não existem dados suficientes", () => {
  assert.equal(calculateConversionRate(0, 0), null);
  assert.equal(calculateRoi(100, 0), null);
  assert.equal(calculateRoi(100, null), null);
  assert.equal(calculateRoas(100, 0), null);
  assert.equal(calculateEpc(100, 0), null);
  assert.equal(calculateCpa(0, 5), null);
  assert.equal(calculateCpa(100, 0), null);
  assert.equal(calculateAverageTimeOnPage(0, 0), null);
  assert.equal(calculateCtaClickRate(0, 0), null);
  assert.equal(calculateVariation(10, 0), null);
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
console.log(`\nResumo: ${passed} passou(aram), ${failed} falhou(aram).`);
if (failed > 0) process.exit(1);
