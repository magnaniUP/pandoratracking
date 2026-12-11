/**
 * Regras de cálculo do Dashboard Avançado Pandoratracking (Etapa 09).
 * Garante precisão matemática, proteção contra divisão por zero,
 * separação clara entre faturamento bruto, comissões e lucro líquido estimado,
 * e tratamento rigoroso de múltiplas moedas.
 */

export function toDecimalNumber(value) {
  if (value === null || value === undefined || value === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Taxa de conversão: (Vendas aprovadas / Cliques) * 100
 * Retorna null quando não há cliques registrados no período.
 */
export function calculateConversionRate(approvedSales, clicks) {
  const safeClicks = Number(clicks) || 0;
  if (safeClicks <= 0) return null;
  const safeSales = Number(approvedSales) || 0;
  return (safeSales / safeClicks) * 100;
}

/**
 * Lucro líquido estimado: Comissões recebidas - Investimento em anúncios
 */
export function calculateNetProfit(commissionsReceived, investment) {
  if (commissionsReceived === null || commissionsReceived === undefined) return null;
  const safeCommissions = Number(commissionsReceived);
  const safeInvestment = Number(investment || 0);
  if (!Number.isFinite(safeCommissions) || !Number.isFinite(safeInvestment)) {
    return null;
  }
  return safeCommissions - safeInvestment;
}

/**
 * ROAS: Receita atribuída / Investimento em anúncios
 * Retorna null quando o investimento não está cadastrado ou é <= 0.
 */
export function calculateRoas(revenue, investment) {
  if (
    revenue === null ||
    revenue === undefined ||
    investment === null ||
    investment === undefined
  ) {
    return null;
  }
  const safeInvestment = Number(investment);
  const safeRevenue = Number(revenue);
  if (!Number.isFinite(safeInvestment) || safeInvestment <= 0) {
    return null;
  }
  if (!Number.isFinite(safeRevenue)) return null;
  return safeRevenue / safeInvestment;
}

/**
 * ROI: ((Lucro líquido / Investimento em anúncios) * 100)
 * Retorna null quando o investimento não está cadastrado ou é <= 0.
 */
export function calculateRoi(commissionsOrRevenue, investment, alreadyNetProfit = false) {
  if (
    commissionsOrRevenue === null ||
    commissionsOrRevenue === undefined ||
    investment === null ||
    investment === undefined
  ) {
    return null;
  }
  const safeInvestment = Number(investment);
  if (!Number.isFinite(safeInvestment) || safeInvestment <= 0) {
    return null;
  }
  const baseValue = Number(commissionsOrRevenue);
  if (!Number.isFinite(baseValue)) return null;
  const netProfit = alreadyNetProfit ? baseValue : baseValue - safeInvestment;
  return (netProfit / safeInvestment) * 100;
}

/**
 * EPC (Ganho por clique): Comissões recebidas / Cliques
 * Retorna null quando não há cliques registrados.
 */
export function calculateEpc(commissionsReceived, clicks) {
  if (commissionsReceived === null || commissionsReceived === undefined) return null;
  const safeClicks = Number(clicks) || 0;
  if (safeClicks <= 0) return null;
  const safeCommissions = Number(commissionsReceived);
  if (!Number.isFinite(safeCommissions)) return null;
  return safeCommissions / safeClicks;
}

/**
 * CPA (Custo por aquisição): Investimento / Vendas aprovadas
 * Retorna null quando não há vendas aprovadas ou investimento <= 0.
 */
export function calculateCpa(investment, approvedSales) {
  if (investment === null || investment === undefined) return null;
  const safeInvestment = Number(investment);
  const safeSales = Number(approvedSales) || 0;
  if (!Number.isFinite(safeInvestment) || safeInvestment <= 0 || safeSales <= 0) {
    return null;
  }
  return safeInvestment / safeSales;
}

/**
 * Taxa de aprovação: (Vendas aprovadas / Total de vendas) * 100
 */
export function calculateApprovalRate(approvedSales, totalSales) {
  const safeTotal = Number(totalSales) || 0;
  if (safeTotal <= 0) return null;
  const safeApproved = Number(approvedSales) || 0;
  return (safeApproved / safeTotal) * 100;
}

/**
 * Ticket médio: Comissões / Vendas aprovadas
 */
export function calculateAverageTicket(commissions, approvedSales) {
  if (commissions === null || commissions === undefined) return null;
  const safeSales = Number(approvedSales) || 0;
  if (safeSales <= 0) return null;
  const safeCommissions = Number(commissions);
  if (!Number.isFinite(safeCommissions)) return null;
  return safeCommissions / safeSales;
}

/**
 * Tempo médio de permanência: soma dos tempos válidos / quantidade de visitas válidas
 */
export function calculateAverageTimeOnPage(sumValidSeconds, validVisitsCount) {
  const safeCount = Number(validVisitsCount) || 0;
  if (safeCount <= 0) return null;
  const safeSum = Number(sumValidSeconds) || 0;
  return safeSum / safeCount;
}

/**
 * Taxa de clique no CTA: (visitas com clique no CTA / visitantes únicos) * 100
 */
export function calculateCtaClickRate(visitsWithCta, uniqueVisitors) {
  const safeVisitors = Number(uniqueVisitors) || 0;
  if (safeVisitors <= 0) return null;
  const safeCtaVisits = Number(visitsWithCta) || 0;
  return (safeCtaVisits / safeVisitors) * 100;
}

/**
 * Agrupa valores monetários por moeda sem somar moedas distintas.
 */
export function summarizeMonetaryByCurrency(items = [], getAmount, getCurrency) {
  const totalsByCurrency = {};

  for (const item of items) {
    const currency = String(getCurrency(item) || "USD").trim().toUpperCase() || "USD";
    const amount = toDecimalNumber(getAmount(item));
    totalsByCurrency[currency] = (totalsByCurrency[currency] || 0) + amount;
  }

  const currencies = Object.keys(totalsByCurrency).sort();
  const hasMultipleCurrencies = currencies.length > 1;
  const primaryCurrency = currencies.length === 1 ? currencies[0] : null;
  const total =
    currencies.length === 0
      ? 0
      : currencies.length === 1
      ? totalsByCurrency[primaryCurrency]
      : null;

  return {
    currencies,
    totalsByCurrency,
    hasMultipleCurrencies,
    primaryCurrency,
    total,
  };
}

/**
 * Resolve moeda única combinada entre vendas e investimentos.
 * Impede soma ou subtração entre moedas diferentes sem conversão cambial.
 */
export function resolveCombinedCurrencyState(salesCurrencies = [], investmentCurrencies = []) {
  const combined = Array.from(
    new Set(
      [...salesCurrencies, ...investmentCurrencies]
        .filter(Boolean)
        .map((c) => String(c).trim().toUpperCase())
    )
  ).sort();

  return {
    currencies: combined,
    hasMultipleCurrencies: combined.length > 1,
    primaryCurrency: combined.length === 1 ? combined[0] : combined.length === 0 ? "USD" : null,
  };
}

/**
 * Calcula variação percentual em relação ao período anterior.
 * Retorna null quando não há dados suficientes no período anterior (previous <= 0).
 */
export function calculateVariation(currentValue, previousValue) {
  const curr = Number(currentValue);
  const prev = Number(previousValue);

  if (
    currentValue === null ||
    currentValue === undefined ||
    previousValue === null ||
    previousValue === undefined ||
    !Number.isFinite(curr) ||
    !Number.isFinite(prev) ||
    prev <= 0
  ) {
    return null;
  }

  const diffPercent = ((curr - prev) / prev) * 100;
  const rounded = Math.round(diffPercent * 10) / 10;
  const isPositive = rounded >= 0;
  const sign = isPositive ? "+" : "";

  return {
    value: rounded,
    formatted: `${sign}${rounded.toLocaleString("pt-BR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    })}%`,
    isPositive,
  };
}

/**
 * Classifica a origem do tráfego com base nos campos existentes do schema
 * (gclid, fbclid, utm_source e campaign.traffic_source).
 */
export function classifyTrafficSource({ gclid, fbclid, utm_source, campaignSource } = {}) {
  const raw = `${utm_source || ""} ${campaignSource || ""}`.toLowerCase();

  if (gclid || raw.includes("google") || raw.includes("adwords") || raw.includes("youtube")) {
    return "Google Ads";
  }

  if (
    fbclid ||
    raw.includes("meta") ||
    raw.includes("facebook") ||
    raw.includes("instagram") ||
    raw.includes("fb") ||
    raw.includes("ig")
  ) {
    return "Meta Ads";
  }

  if (utm_source && utm_source.trim()) {
    return utm_source.trim();
  }

  if (campaignSource && campaignSource.trim()) {
    return campaignSource.trim();
  }

  return "Outras origens";
}
