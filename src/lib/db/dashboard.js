import prisma from "@/lib/prisma";
import {
  buildTimeBuckets,
  CHART_GRANULARITIES,
  toBucketKey,
} from "@/lib/dashboard/dateRange";
import {
  calculateConversionRate,
  calculateEpc,
  calculateNetProfit,
  calculateRoas,
  calculateRoi,
  calculateVariation,
  classifyTrafficSource,
  resolveCombinedCurrencyState,
  summarizeMonetaryByCurrency,
  toDecimalNumber,
} from "@/lib/dashboard/metrics";

const ALLOWED_SORT_FIELDS = {
  sale_date: "sale_date",
  sale_amount: "sale_amount",
  product_name: "product_name",
  sale_status: "sale_status",
};

const SALE_STATUS_LABELS = {
  APPROVED: "Aprovada",
  PENDING: "Pendente",
  REFUNDED: "Reembolsada",
  CANCELLED: "Cancelada",
  REJECTED: "Rejeitada",
  CHARGEBACK: "Chargeback",
};

function normalizeFilters(filters = {}) {
  return {
    campaignId: filters.campaignId ? String(filters.campaignId).trim() : "",
    productName: filters.productName ? String(filters.productName).trim() : "",
    platformId: filters.platformId ? String(filters.platformId).trim() : "",
    trafficSource: filters.trafficSource ? String(filters.trafficSource).trim() : "",
    saleStatus: filters.saleStatus ? String(filters.saleStatus).trim().toUpperCase() : "",
    currency: filters.currency ? String(filters.currency).trim().toUpperCase() : "",
    granularity: Object.values(CHART_GRANULARITIES).includes(filters.granularity)
      ? filters.granularity
      : CHART_GRANULARITIES.DAILY,
  };
}

function buildSaleWhere({ userId, startDate, endDate, filters, matchingCampaignIds }) {
  const where = {
    user_id: userId,
    sale_date: { gte: startDate, lte: endDate },
  };

  if (filters.campaignId) {
    where.campaign_id = filters.campaignId;
  } else if (matchingCampaignIds !== null) {
    where.campaign_id = { in: matchingCampaignIds };
  }

  if (filters.productName) {
    where.product_name = filters.productName;
  }
  if (filters.platformId) {
    where.affiliate_platform_id = filters.platformId;
  }
  if (filters.saleStatus && filters.saleStatus !== "ALL") {
    where.sale_status = filters.saleStatus;
  }
  if (filters.currency && filters.currency !== "ALL") {
    where.currency = filters.currency;
  }

  return where;
}

/**
 * Consulta consolidada do Dashboard Avançado com isolamento obrigatório por user_id.
 */
export async function getDashboardData({
  userId,
  startDate,
  endDate,
  prevStartDate,
  prevEndDate,
  page = 1,
  pageSize = 8,
  sortBy = "sale_date",
  sortOrder = "desc",
  filters: rawFilters = {},
} = {}) {
  if (!userId || typeof userId !== "string") {
    throw new Error("userId autenticado é obrigatório para consultar o Dashboard.");
  }

  const filters = normalizeFilters(rawFilters);
  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(50, Math.max(1, Number(pageSize) || 8));
  const safeSortField = ALLOWED_SORT_FIELDS[sortBy] || "sale_date";
  const safeSortOrder = sortOrder === "asc" ? "asc" : "desc";

  // Catálogos do usuário para popular filtros globais e resolver relacionamentos
  const [campaignsList, platformsList] = await Promise.all([
    prisma.campaign.findMany({
      where: { user_id: userId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        product_name: true,
        traffic_source: true,
        affiliate_platform_id: true,
        status: true,
      },
    }),
    prisma.affiliatePlatform.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  const campaignMap = new Map(campaignsList.map((c) => [c.id, c]));
  const platformMap = new Map(platformsList.map((p) => [p.id, p]));

  // Se houver filtro por produto, plataforma ou origem de tráfego, filtra campanhas compatíveis
  let matchingCampaignIds = null;
  if (filters.productName || filters.platformId || filters.trafficSource) {
    matchingCampaignIds = campaignsList
      .filter((c) => {
        if (filters.campaignId && c.id !== filters.campaignId) return false;
        if (filters.productName && c.product_name !== filters.productName) return false;
        if (filters.platformId && c.affiliate_platform_id !== filters.platformId) return false;
        if (filters.trafficSource) {
          const classified = classifyTrafficSource({ campaignSource: c.traffic_source });
          if (
            c.traffic_source !== filters.trafficSource &&
            classified !== filters.trafficSource
          ) {
            return false;
          }
        }
        return true;
      })
      .map((c) => c.id);
  }

  const clickWhereCurrent = {
    user_id: userId,
    clicked_at: { gte: startDate, lte: endDate },
    ...(filters.campaignId
      ? { campaign_id: filters.campaignId }
      : matchingCampaignIds !== null
      ? { campaign_id: { in: matchingCampaignIds } }
      : {}),
  };

  const clickWherePrev = {
    user_id: userId,
    clicked_at: { gte: prevStartDate, lte: prevEndDate },
    ...(filters.campaignId
      ? { campaign_id: filters.campaignId }
      : matchingCampaignIds !== null
      ? { campaign_id: { in: matchingCampaignIds } }
      : {}),
  };

  const presellWhereCurrent = {
    user_id: userId,
    created_at: { gte: startDate, lte: endDate },
    ...(filters.campaignId
      ? { campaign_id: filters.campaignId }
      : matchingCampaignIds !== null
      ? { campaign_id: { in: matchingCampaignIds } }
      : {}),
  };

  const presellWherePrev = {
    user_id: userId,
    created_at: { gte: prevStartDate, lte: prevEndDate },
    ...(filters.campaignId
      ? { campaign_id: filters.campaignId }
      : matchingCampaignIds !== null
      ? { campaign_id: { in: matchingCampaignIds } }
      : {}),
  };

  const saleWhereCurrent = buildSaleWhere({
    userId,
    startDate,
    endDate,
    filters,
    matchingCampaignIds,
  });

  const saleWherePrev = buildSaleWhere({
    userId,
    startDate: prevStartDate,
    endDate: prevEndDate,
    filters,
    matchingCampaignIds,
  });

  const investmentWhereCurrent = {
    user_id: userId,
    investment_date: { gte: startDate, lte: endDate },
    ...(filters.campaignId
      ? { campaign_id: filters.campaignId }
      : matchingCampaignIds !== null
      ? { campaign_id: { in: matchingCampaignIds } }
      : {}),
    ...(filters.trafficSource ? { traffic_source: filters.trafficSource } : {}),
    ...(filters.currency && filters.currency !== "ALL"
      ? { currency: filters.currency }
      : {}),
  };

  const investmentWherePrev = {
    user_id: userId,
    investment_date: { gte: prevStartDate, lte: prevEndDate },
    ...(filters.campaignId
      ? { campaign_id: filters.campaignId }
      : matchingCampaignIds !== null
      ? { campaign_id: { in: matchingCampaignIds } }
      : {}),
    ...(filters.trafficSource ? { traffic_source: filters.trafficSource } : {}),
    ...(filters.currency && filters.currency !== "ALL"
      ? { currency: filters.currency }
      : {}),
  };

  const [
    currentClicks,
    prevClicks,
    currentPresellEvents,
    prevPresellEvents,
    currentSales,
    prevSales,
    currentInvestments,
    prevInvestments,
    recentSalesRows,
    recentSalesTotal,
    distinctCurrenciesSales,
    distinctCurrenciesInv,
  ] = await Promise.all([
    prisma.click.findMany({
      where: clickWhereCurrent,
      select: {
        id: true,
        campaign_id: true,
        visitor_id: true,
        click_id: true,
        gclid: true,
        fbclid: true,
        utm_source: true,
        clicked_at: true,
      },
    }),
    prisma.click.findMany({
      where: clickWherePrev,
      select: {
        id: true,
        visitor_id: true,
        click_id: true,
      },
    }),
    prisma.presellEvent.findMany({
      where: presellWhereCurrent,
      select: {
        campaign_id: true,
        visitor_id: true,
        visit_id: true,
        event_type: true,
        created_at: true,
      },
    }),
    prisma.presellEvent.findMany({
      where: presellWherePrev,
      select: {
        visitor_id: true,
        visit_id: true,
        event_type: true,
      },
    }),
    prisma.sale.findMany({
      where: saleWhereCurrent,
      select: {
        id: true,
        campaign_id: true,
        affiliate_platform_id: true,
        product_name: true,
        sale_amount: true,
        commission_amount: true,
        currency: true,
        sale_status: true,
        sale_date: true,
      },
    }),
    prisma.sale.findMany({
      where: saleWherePrev,
      select: {
        id: true,
        sale_amount: true,
        commission_amount: true,
        currency: true,
        sale_status: true,
      },
    }),
    prisma.adInvestment.findMany({
      where: investmentWhereCurrent,
      select: {
        id: true,
        campaign_id: true,
        traffic_source: true,
        investment_date: true,
        amount: true,
        currency: true,
      },
    }),
    prisma.adInvestment.findMany({
      where: investmentWherePrev,
      select: {
        amount: true,
        currency: true,
      },
    }),
    prisma.sale.findMany({
      where: saleWhereCurrent,
      orderBy: { [safeSortField]: safeSortOrder },
      take: safePageSize,
      skip: (safePage - 1) * safePageSize,
      select: {
        id: true,
        transaction_id: true,
        product_name: true,
        sale_amount: true,
        commission_amount: true,
        currency: true,
        sale_status: true,
        sale_date: true,
        campaign: {
          select: { id: true, name: true, traffic_source: true },
        },
        affiliate_platform: {
          select: { id: true, name: true, slug: true },
        },
      },
    }),
    prisma.sale.count({ where: saleWhereCurrent }),
    prisma.sale.findMany({
      where: { user_id: userId },
      distinct: ["currency"],
      select: { currency: true },
    }),
    prisma.adInvestment.findMany({
      where: { user_id: userId },
      distinct: ["currency"],
      select: { currency: true },
    }),
  ]);

  // 1. Cliques e Visitantes Únicos (atual e anterior)
  const currentClicksCount = currentClicks.length;
  const prevClicksCount = prevClicks.length;

  const currentVisitorSet = new Set();
  for (const c of currentClicks) {
    currentVisitorSet.add(c.visitor_id || c.click_id);
  }
  for (const ev of currentPresellEvents) {
    if (ev.visitor_id) currentVisitorSet.add(ev.visitor_id);
  }
  const currentUniqueVisitors = currentVisitorSet.size;

  const prevVisitorSet = new Set();
  for (const c of prevClicks) {
    prevVisitorSet.add(c.visitor_id || c.click_id);
  }
  for (const ev of prevPresellEvents) {
    if (ev.visitor_id) prevVisitorSet.add(ev.visitor_id);
  }
  const prevUniqueVisitors = prevVisitorSet.size;

  // 2. Presell: Visitantes de presell e Cliques em CTAs
  const currentPresellVisitorSet = new Set(
    currentPresellEvents.map((e) => e.visitor_id || e.visit_id).filter(Boolean)
  );
  const prevPresellVisitorSet = new Set(
    prevPresellEvents.map((e) => e.visitor_id || e.visit_id).filter(Boolean)
  );
  const currentPresellVisitors = currentPresellVisitorSet.size;
  const prevPresellVisitors = prevPresellVisitorSet.size;

  const currentCtaClicks = currentPresellEvents.filter(
    (e) => e.event_type === "cta_click"
  ).length;
  const prevCtaClicks = prevPresellEvents.filter(
    (e) => e.event_type === "cta_click"
  ).length;

  // 3. Vendas por status (atual e anterior)
  const currentApproved = currentSales.filter((s) => s.sale_status === "APPROVED");
  const currentPending = currentSales.filter((s) => s.sale_status === "PENDING");
  const currentRefunded = currentSales.filter((s) =>
    ["REFUNDED", "CHARGEBACK"].includes(s.sale_status)
  );

  const prevApproved = prevSales.filter((s) => s.sale_status === "APPROVED");
  const prevPending = prevSales.filter((s) => s.sale_status === "PENDING");
  const prevRefunded = prevSales.filter((s) =>
    ["REFUNDED", "CHARGEBACK"].includes(s.sale_status)
  );

  // 4. Faturamento bruto & Comissões recebidas (APENAS APPROVED, sem misturar moedas)
  const grossSummary = summarizeMonetaryByCurrency(
    currentApproved,
    (s) => s.sale_amount,
    (s) => s.currency
  );
  const prevGrossSummary = summarizeMonetaryByCurrency(
    prevApproved,
    (s) => s.sale_amount,
    (s) => s.currency
  );

  const commSummary = summarizeMonetaryByCurrency(
    currentApproved,
    (s) => s.commission_amount ?? s.sale_amount,
    (s) => s.currency
  );
  const prevCommSummary = summarizeMonetaryByCurrency(
    prevApproved,
    (s) => s.commission_amount ?? s.sale_amount,
    (s) => s.currency
  );

  // 5. Investimentos em anúncios
  const invSummary = summarizeMonetaryByCurrency(
    currentInvestments,
    (i) => i.amount,
    (i) => i.currency
  );
  const prevInvSummary = summarizeMonetaryByCurrency(
    prevInvestments,
    (i) => i.amount,
    (i) => i.currency
  );

  const combinedCurrency = resolveCombinedCurrencyState(
    commSummary.currencies,
    invSummary.currencies
  );
  const prevCombinedCurrency = resolveCombinedCurrencyState(
    prevCommSummary.currencies,
    prevInvSummary.currencies
  );

  const hasInvestmentData = currentInvestments.length > 0 && invSummary.total > 0;
  const currencyCode = combinedCurrency.primaryCurrency || "USD";

  // 6. Lucro líquido estimado, Taxa de conversão, ROI, ROAS, EPC
  const currentGrossRevenue = grossSummary.hasMultipleCurrencies ? null : grossSummary.total;
  const prevGrossRevenue = prevGrossSummary.hasMultipleCurrencies
    ? null
    : prevGrossSummary.total;

  const currentCommissions = commSummary.hasMultipleCurrencies ? null : commSummary.total;
  const prevCommissions = prevCommSummary.hasMultipleCurrencies
    ? null
    : prevCommSummary.total;

  const currentInvestment = invSummary.hasMultipleCurrencies
    ? null
    : currentInvestments.length > 0
    ? invSummary.total
    : null;
  const prevInvestment = prevInvSummary.hasMultipleCurrencies
    ? null
    : prevInvestments.length > 0
    ? prevInvSummary.total
    : null;

  const currentNetProfit =
    combinedCurrency.hasMultipleCurrencies ||
    (currentApproved.length === 0 && currentInvestments.length === 0)
      ? null
      : calculateNetProfit(currentCommissions ?? 0, currentInvestment ?? 0);

  const prevNetProfit =
    prevCombinedCurrency.hasMultipleCurrencies ||
    (prevApproved.length === 0 && prevInvestments.length === 0)
      ? null
      : calculateNetProfit(prevCommissions ?? 0, prevInvestment ?? 0);

  const currentConversionRate = calculateConversionRate(
    currentApproved.length,
    currentClicksCount
  );
  const prevConversionRate = calculateConversionRate(
    prevApproved.length,
    prevClicksCount
  );

  const currentRoi =
    combinedCurrency.hasMultipleCurrencies || !hasInvestmentData
      ? null
      : calculateRoi(currentCommissions ?? 0, currentInvestment);
  const prevRoi =
    prevCombinedCurrency.hasMultipleCurrencies || !prevInvestment || prevInvestment <= 0
      ? null
      : calculateRoi(prevCommissions ?? 0, prevInvestment);

  const currentRoas =
    combinedCurrency.hasMultipleCurrencies || !hasInvestmentData
      ? null
      : calculateRoas(currentCommissions ?? 0, currentInvestment);
  const prevRoas =
    prevCombinedCurrency.hasMultipleCurrencies || !prevInvestment || prevInvestment <= 0
      ? null
      : calculateRoas(prevCommissions ?? 0, prevInvestment);

  const currentEpc =
    commSummary.hasMultipleCurrencies || currentClicksCount <= 0
      ? null
      : calculateEpc(currentCommissions ?? 0, currentClicksCount);
  const prevEpc =
    prevCommSummary.hasMultipleCurrencies || prevClicksCount <= 0
      ? null
      : calculateEpc(prevCommissions ?? 0, prevClicksCount);

  // 7. Séries temporais (diária, semanal ou mensal)
  const buckets = buildTimeBuckets(startDate, endDate, filters.granularity);
  const bucketMap = new Map(
    buckets.map((b) => [
      b.key,
      {
        dateKey: b.key,
        label: b.label,
        clicks: 0,
        sales: 0,
        grossRevenue: 0,
        commissions: 0,
        investment: 0,
        conversionRate: 0,
      },
    ])
  );

  for (const click of currentClicks) {
    const key = toBucketKey(click.clicked_at, filters.granularity);
    const entry = bucketMap.get(key);
    if (entry) entry.clicks += 1;
  }

  for (const sale of currentApproved) {
    const key = toBucketKey(sale.sale_date, filters.granularity);
    const entry = bucketMap.get(key);
    if (entry) {
      entry.sales += 1;
      if (!grossSummary.hasMultipleCurrencies) {
        entry.grossRevenue += toDecimalNumber(sale.sale_amount);
      }
      if (!commSummary.hasMultipleCurrencies) {
        entry.commissions += toDecimalNumber(sale.commission_amount ?? sale.sale_amount);
      }
    }
  }

  for (const inv of currentInvestments) {
    const key = toBucketKey(inv.investment_date, filters.granularity);
    const entry = bucketMap.get(key);
    if (entry && !invSummary.hasMultipleCurrencies) {
      entry.investment += toDecimalNumber(inv.amount);
    }
  }

  const timeSeries = Array.from(bucketMap.values()).map((b) => ({
    ...b,
    grossRevenue: Number(b.grossRevenue.toFixed(2)),
    commissions: Number(b.commissions.toFixed(2)),
    investment: Number(b.investment.toFixed(2)),
    conversionRate:
      b.clicks > 0 ? Number(((b.sales / b.clicks) * 100).toFixed(2)) : 0,
  }));

  // 8. Distribuição por Origem de Tráfego
  const trafficAgg = new Map();
  const ensureTraffic = (name) => {
    if (!trafficAgg.has(name)) {
      trafficAgg.set(name, {
        name,
        clicks: 0,
        approvedSales: 0,
        commissions: 0,
        investment: 0,
      });
    }
    return trafficAgg.get(name);
  };

  for (const c of currentClicks) {
    const camp = campaignMap.get(c.campaign_id);
    const source = classifyTrafficSource({
      gclid: c.gclid,
      fbclid: c.fbclid,
      utm_source: c.utm_source,
      campaignSource: camp?.traffic_source,
    });
    ensureTraffic(source).clicks += 1;
  }

  for (const s of currentApproved) {
    const camp = campaignMap.get(s.campaign_id);
    const source = classifyTrafficSource({ campaignSource: camp?.traffic_source });
    const entry = ensureTraffic(source);
    entry.approvedSales += 1;
    if (!commSummary.hasMultipleCurrencies) {
      entry.commissions += toDecimalNumber(s.commission_amount ?? s.sale_amount);
    }
  }

  for (const inv of currentInvestments) {
    const source = classifyTrafficSource({ campaignSource: inv.traffic_source });
    const entry = ensureTraffic(source);
    if (!invSummary.hasMultipleCurrencies) {
      entry.investment += toDecimalNumber(inv.amount);
    }
  }

  const trafficDistribution = Array.from(trafficAgg.values())
    .sort((a, b) => b.clicks - a.clicks)
    .map((t) => ({
      ...t,
      commissions: Number(t.commissions.toFixed(2)),
      investment: Number(t.investment.toFixed(2)),
    }));

  // 9. Desempenho por Campanha (Top 8 no gráfico)
  const campAgg = new Map();
  const ensureCamp = (campaignId) => {
    if (!campAgg.has(campaignId)) {
      const c = campaignMap.get(campaignId);
      campAgg.set(campaignId, {
        campaignId,
        name: c?.name || "Sem campanha",
        trafficSource: c?.traffic_source || "—",
        clicks: 0,
        approvedSales: 0,
        grossRevenue: 0,
        commissions: 0,
        investment: 0,
      });
    }
    return campAgg.get(campaignId);
  };

  for (const c of currentClicks) {
    if (c.campaign_id) ensureCamp(c.campaign_id).clicks += 1;
  }
  for (const s of currentApproved) {
    if (s.campaign_id) {
      const entry = ensureCamp(s.campaign_id);
      entry.approvedSales += 1;
      if (!grossSummary.hasMultipleCurrencies) {
        entry.grossRevenue += toDecimalNumber(s.sale_amount);
      }
      if (!commSummary.hasMultipleCurrencies) {
        entry.commissions += toDecimalNumber(s.commission_amount ?? s.sale_amount);
      }
    }
  }
  for (const inv of currentInvestments) {
    if (inv.campaign_id && !invSummary.hasMultipleCurrencies) {
      ensureCamp(inv.campaign_id).investment += toDecimalNumber(inv.amount);
    }
  }

  const campaignPerformance = Array.from(campAgg.values())
    .sort((a, b) => b.commissions - a.commissions || b.clicks - a.clicks)
    .slice(0, 8)
    .map((c) => ({
      ...c,
      grossRevenue: Number(c.grossRevenue.toFixed(2)),
      commissions: Number(c.commissions.toFixed(2)),
      investment: Number(c.investment.toFixed(2)),
    }));

  // 10. Distribuição de vendas por Plataforma
  const platAgg = new Map();
  for (const s of currentSales) {
    const plat = platformMap.get(s.affiliate_platform_id);
    const key = s.affiliate_platform_id;
    if (!platAgg.has(key)) {
      platAgg.set(key, {
        platformId: key,
        name: plat?.name || "Plataforma",
        slug: plat?.slug || "",
        totalSales: 0,
        approvedSales: 0,
        commissions: 0,
      });
    }
    const entry = platAgg.get(key);
    entry.totalSales += 1;
    if (s.sale_status === "APPROVED") {
      entry.approvedSales += 1;
      if (!commSummary.hasMultipleCurrencies) {
        entry.commissions += toDecimalNumber(s.commission_amount ?? s.sale_amount);
      }
    }
  }
  const salesByPlatform = Array.from(platAgg.values())
    .sort((a, b) => b.approvedSales - a.approvedSales || b.totalSales - a.totalSales)
    .map((p) => ({ ...p, commissions: Number(p.commissions.toFixed(2)) }));

  // 11. Distribuição por Status das Vendas
  const statusAgg = new Map();
  for (const s of currentSales) {
    const status = s.sale_status || "UNKNOWN";
    if (!statusAgg.has(status)) {
      statusAgg.set(status, {
        status,
        label: SALE_STATUS_LABELS[status] || status,
        count: 0,
        amount: 0,
      });
    }
    const entry = statusAgg.get(status);
    entry.count += 1;
    if (!grossSummary.hasMultipleCurrencies) {
      entry.amount += toDecimalNumber(s.sale_amount);
    }
  }
  const salesByStatus = Array.from(statusAgg.values()).map((st) => ({
    ...st,
    amount: Number(st.amount.toFixed(2)),
  }));

  // Opções disponíveis para filtros globais
  const filterOptions = {
    campaigns: campaignsList.map((c) => ({
      id: c.id,
      name: c.name,
      product_name: c.product_name,
      traffic_source: c.traffic_source,
    })),
    products: Array.from(
      new Set(campaignsList.map((c) => c.product_name).filter(Boolean))
    ).sort(),
    platforms: platformsList,
    trafficSources: Array.from(
      new Set(
        campaignsList
          .map((c) => classifyTrafficSource({ campaignSource: c.traffic_source }))
          .filter(Boolean)
      )
    ).sort(),
    currencies: Array.from(
      new Set([
        ...distinctCurrenciesSales.map((x) => x.currency),
        ...distinctCurrenciesInv.map((x) => x.currency),
      ])
    )
      .filter(Boolean)
      .sort(),
    saleStatuses: Object.entries(SALE_STATUS_LABELS).map(([value, label]) => ({
      value,
      label,
    })),
  };

  return {
    currency: currencyCode,
    currencyState: {
      hasMultipleCurrencies: combinedCurrency.hasMultipleCurrencies,
      currencies: combinedCurrency.currencies,
      salesTotalsByCurrency: commSummary.totalsByCurrency,
      grossTotalsByCurrency: grossSummary.totalsByCurrency,
      investmentTotalsByCurrency: invSummary.totalsByCurrency,
    },
    granularity: filters.granularity,
    kpis: {
      clicks: {
        value: currentClicksCount,
        previous: prevClicksCount,
        variation: calculateVariation(currentClicksCount, prevClicksCount),
        source: "Tabela clicks",
        available: true,
      },
      unique_visitors: {
        value: currentUniqueVisitors,
        previous: prevUniqueVisitors,
        variation: calculateVariation(currentUniqueVisitors, prevUniqueVisitors),
        source: "Tabelas clicks e presell_events",
        available: true,
      },
      presell_visitors: {
        value: currentPresellVisitors,
        previous: prevPresellVisitors,
        variation: calculateVariation(currentPresellVisitors, prevPresellVisitors),
        source: "Tabela presell_events",
        available: currentPresellEvents.length > 0,
        unavailableReason:
          currentPresellEvents.length === 0
            ? "Nenhum evento de presell registrado no período"
            : null,
      },
      cta_clicks: {
        value: currentCtaClicks,
        previous: prevCtaClicks,
        variation: calculateVariation(currentCtaClicks, prevCtaClicks),
        source: "Tabela presell_events (cta_click)",
        available: currentPresellEvents.length > 0,
        unavailableReason:
          currentPresellEvents.length === 0
            ? "Nenhum evento de presell registrado no período"
            : null,
      },
      total_sales: {
        value: currentSales.length,
        previous: prevSales.length,
        variation: calculateVariation(currentSales.length, prevSales.length),
        source: "Tabela sales (todos os status)",
        available: true,
      },
      approved_sales: {
        value: currentApproved.length,
        previous: prevApproved.length,
        variation: calculateVariation(currentApproved.length, prevApproved.length),
        source: "Tabela sales (APPROVED)",
        available: true,
        isConfirmed: true,
      },
      pending_sales: {
        value: currentPending.length,
        previous: prevPending.length,
        variation: calculateVariation(currentPending.length, prevPending.length),
        source: "Tabela sales (PENDING)",
        available: true,
      },
      refunded_sales: {
        value: currentRefunded.length,
        previous: prevRefunded.length,
        variation: calculateVariation(currentRefunded.length, prevRefunded.length),
        source: "Tabela sales (REFUNDED / CHARGEBACK)",
        available: true,
      },
      gross_revenue: {
        value: currentGrossRevenue,
        previous: prevGrossRevenue,
        variation: calculateVariation(currentGrossRevenue, prevGrossRevenue),
        source: "Tabela sales (sale_amount APPROVED)",
        available: !grossSummary.hasMultipleCurrencies && currentApproved.length > 0,
        isConfirmed: true,
        unavailableReason: grossSummary.hasMultipleCurrencies
          ? `Múltiplas moedas (${grossSummary.currencies.join(", ")}). Filtre por uma moeda.`
          : currentApproved.length === 0
          ? "Nenhuma venda aprovada no período"
          : null,
      },
      commissions_received: {
        value: currentCommissions,
        previous: prevCommissions,
        variation: calculateVariation(currentCommissions, prevCommissions),
        source: "Tabela sales (commission_amount APPROVED)",
        available: !commSummary.hasMultipleCurrencies && currentApproved.length > 0,
        isConfirmed: true,
        unavailableReason: commSummary.hasMultipleCurrencies
          ? `Múltiplas moedas (${commSummary.currencies.join(", ")}). Filtre por uma moeda.`
          : currentApproved.length === 0
          ? "Nenhuma comissão confirmada no período"
          : null,
      },
      investment: {
        value: currentInvestment,
        previous: prevInvestment,
        variation: calculateVariation(currentInvestment, prevInvestment),
        source: "Tabela ad_investments",
        available: !invSummary.hasMultipleCurrencies && currentInvestments.length > 0,
        unavailableReason: invSummary.hasMultipleCurrencies
          ? `Múltiplas moedas (${invSummary.currencies.join(", ")}). Filtre por uma moeda.`
          : currentInvestments.length === 0
          ? "Nenhum investimento lançado no período"
          : null,
      },
      estimated_net_profit: {
        value: currentNetProfit,
        previous: prevNetProfit,
        variation: calculateVariation(currentNetProfit, prevNetProfit),
        source: "Calculado: comissões - investimento",
        available: currentNetProfit !== null,
        isEstimated: true,
        unavailableReason: combinedCurrency.hasMultipleCurrencies
          ? `Moedas divergentes (${combinedCurrency.currencies.join(", ")}). Filtre por uma moeda.`
          : currentApproved.length === 0 && currentInvestments.length === 0
          ? "Sem vendas ou investimentos no período"
          : null,
      },
      conversion_rate: {
        value: currentConversionRate,
        previous: prevConversionRate,
        variation: calculateVariation(currentConversionRate, prevConversionRate),
        source: "Calculado: (vendas aprovadas ÷ cliques) × 100",
        available: currentConversionRate !== null,
        unavailableReason:
          currentClicksCount <= 0 ? "Sem cliques registrados no período" : null,
      },
      roi: {
        value: currentRoi,
        previous: prevRoi,
        variation: calculateVariation(currentRoi, prevRoi),
        source: "Calculado: (lucro líquido ÷ investimento) × 100",
        available: currentRoi !== null,
        isEstimated: true,
        unavailableReason: combinedCurrency.hasMultipleCurrencies
          ? `Moedas divergentes (${combinedCurrency.currencies.join(", ")}).`
          : !hasInvestmentData
          ? "Sem investimento registrado no período"
          : null,
      },
      roas: {
        value: currentRoas,
        previous: prevRoas,
        variation: calculateVariation(currentRoas, prevRoas),
        source: "Calculado: comissões ÷ investimento",
        available: currentRoas !== null,
        isEstimated: true,
        unavailableReason: combinedCurrency.hasMultipleCurrencies
          ? `Moedas divergentes (${combinedCurrency.currencies.join(", ")}).`
          : !hasInvestmentData
          ? "Sem investimento registrado no período"
          : null,
      },
      epc: {
        value: currentEpc,
        previous: prevEpc,
        variation: calculateVariation(currentEpc, prevEpc),
        source: "Calculado: comissões ÷ cliques",
        available: currentEpc !== null,
        unavailableReason: commSummary.hasMultipleCurrencies
          ? `Múltiplas moedas (${commSummary.currencies.join(", ")}).`
          : currentClicksCount <= 0
          ? "Sem cliques registrados no período"
          : null,
      },
    },
    charts: {
      timeSeries,
      salesByPlatform,
      campaignPerformance,
      salesByStatus,
      trafficDistribution,
    },
    recentSales: {
      items: recentSalesRows.map((s) => ({
        ...s,
        sale_amount: toDecimalNumber(s.sale_amount),
        commission_amount:
          s.commission_amount !== null ? toDecimalNumber(s.commission_amount) : null,
      })),
      pagination: {
        page: safePage,
        pageSize: safePageSize,
        total: recentSalesTotal,
        totalPages: Math.max(1, Math.ceil(recentSalesTotal / safePageSize)),
      },
    },
    filterOptions,
  };
}
