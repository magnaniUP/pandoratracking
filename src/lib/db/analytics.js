import prisma from "@/lib/prisma";
import { buildTimeBuckets, CHART_GRANULARITIES, toBucketKey } from "@/lib/dashboard/dateRange";
import {
  calculateApprovalRate,
  calculateAverageTicket,
  calculateAverageTimeOnPage,
  calculateConversionRate,
  calculateCpa,
  calculateCtaClickRate,
  calculateNetProfit,
  calculateRoas,
  calculateRoi,
  classifyTrafficSource,
  resolveCombinedCurrencyState,
  summarizeMonetaryByCurrency,
  toDecimalNumber,
} from "@/lib/dashboard/metrics";

function formatBrDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function escapeCsvField(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvDocument(headers, rows) {
  const headerLine = headers.map(escapeCsvField).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvField).join(","));
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}

/**
 * 1. Análise de Desempenho por Campanha
 */
export async function getCampaignsAnalytics({
  userId,
  startDate,
  endDate,
  trafficSource = "",
  platformId = "",
  currency = "",
  sortBy = "sales",
  sortOrder = "desc",
  page = 1,
  pageSize = 20,
} = {}) {
  if (!userId) throw new Error("userId é obrigatório.");

  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const cleanCurrency = currency && currency !== "ALL" ? currency.toUpperCase() : "";

  const campaignWhere = { user_id: userId };
  if (platformId) campaignWhere.affiliate_platform_id = platformId;

  const [campaigns, clicks, sales, investments] = await Promise.all([
    prisma.campaign.findMany({
      where: campaignWhere,
      include: {
        affiliate_platform: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.click.findMany({
      where: {
        user_id: userId,
        clicked_at: { gte: startDate, lte: endDate },
      },
      select: { campaign_id: true, visitor_id: true, click_id: true },
    }),
    prisma.sale.findMany({
      where: {
        user_id: userId,
        sale_date: { gte: startDate, lte: endDate },
        ...(cleanCurrency ? { currency: cleanCurrency } : {}),
      },
      select: {
        campaign_id: true,
        sale_status: true,
        sale_amount: true,
        commission_amount: true,
        currency: true,
      },
    }),
    prisma.adInvestment.findMany({
      where: {
        user_id: userId,
        investment_date: { gte: startDate, lte: endDate },
        ...(cleanCurrency ? { currency: cleanCurrency } : {}),
      },
      select: {
        campaign_id: true,
        amount: true,
        currency: true,
      },
    }),
  ]);

  const clicksByCamp = new Map();
  for (const c of clicks) {
    if (!clicksByCamp.has(c.campaign_id)) {
      clicksByCamp.set(c.campaign_id, { count: 0, visitors: new Set() });
    }
    const entry = clicksByCamp.get(c.campaign_id);
    entry.count += 1;
    entry.visitors.add(c.visitor_id || c.click_id);
  }

  const salesByCamp = new Map();
  for (const s of sales) {
    if (!s.campaign_id) continue;
    if (!salesByCamp.has(s.campaign_id)) salesByCamp.set(s.campaign_id, []);
    salesByCamp.get(s.campaign_id).push(s);
  }

  const invByCamp = new Map();
  for (const i of investments) {
    if (!i.campaign_id) continue;
    if (!invByCamp.has(i.campaign_id)) invByCamp.set(i.campaign_id, []);
    invByCamp.get(i.campaign_id).push(i);
  }

  let rows = campaigns
    .filter((c) => {
      if (!trafficSource) return true;
      const classified = classifyTrafficSource({ campaignSource: c.traffic_source });
      return c.traffic_source === trafficSource || classified === trafficSource;
    })
    .map((c) => {
      const clickStats = clicksByCamp.get(c.id) || { count: 0, visitors: new Set() };
      const campSales = salesByCamp.get(c.id) || [];
      const approvedSales = campSales.filter((s) => s.sale_status === "APPROVED");
      const campInv = invByCamp.get(c.id) || [];

      const commSummary = summarizeMonetaryByCurrency(
        approvedSales,
        (s) => s.commission_amount ?? s.sale_amount,
        (s) => s.currency
      );
      const invSummary = summarizeMonetaryByCurrency(
        campInv,
        (i) => i.amount,
        (i) => i.currency
      );
      const combined = resolveCombinedCurrencyState(
        commSummary.currencies,
        invSummary.currencies
      );

      const commissions = commSummary.hasMultipleCurrencies ? null : commSummary.total;
      const investment = invSummary.hasMultipleCurrencies
        ? null
        : campInv.length > 0
        ? invSummary.total
        : null;

      const netProfit =
        combined.hasMultipleCurrencies ||
        (approvedSales.length === 0 && campInv.length === 0)
          ? null
          : calculateNetProfit(commissions ?? 0, investment ?? 0);

      const conversionRate = calculateConversionRate(
        approvedSales.length,
        clickStats.count
      );
      const roi =
        combined.hasMultipleCurrencies || !investment || investment <= 0
          ? null
          : calculateRoi(commissions ?? 0, investment);
      const roas =
        combined.hasMultipleCurrencies || !investment || investment <= 0
          ? null
          : calculateRoas(commissions ?? 0, investment);
      const cpa =
        combined.hasMultipleCurrencies || !investment || investment <= 0
          ? null
          : calculateCpa(investment, approvedSales.length);

      return {
        id: c.id,
        name: c.name,
        product_name: c.product_name,
        traffic_source: c.traffic_source,
        platform_name: c.affiliate_platform?.name || "—",
        status: c.status,
        clicks: clickStats.count,
        unique_visitors: clickStats.visitors.size,
        total_sales: campSales.length,
        approved_sales: approvedSales.length,
        commissions,
        investment,
        net_profit: netProfit,
        conversion_rate: conversionRate,
        roi,
        roas,
        cpa,
        currency: combined.primaryCurrency || "USD",
        hasMultipleCurrencies: combined.hasMultipleCurrencies,
        currencies: combined.currencies,
      };
    });

  // Ordenação
  const dir = sortOrder === "asc" ? 1 : -1;
  const sortFieldMap = {
    sales: "approved_sales",
    commissions: "commissions",
    profit: "net_profit",
    roi: "roi",
    conversion_rate: "conversion_rate",
    cpa: "cpa",
    clicks: "clicks",
  };
  const key = sortFieldMap[sortBy] || "approved_sales";

  rows.sort((a, b) => {
    const valA = a[key];
    const valB = b[key];
    if (valA === null && valB === null) return b.clicks - a.clicks;
    if (valA === null) return 1;
    if (valB === null) return -1;
    if (valA === valB) return b.clicks - a.clicks;
    return (valA - valB) * dir;
  });

  const total = rows.length;
  const paged = rows.slice((safePage - 1) * safePageSize, safePage * safePageSize);

  return {
    items: paged,
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / safePageSize)),
    },
  };
}

/**
 * 2. Detalhes Completos de uma Campanha
 */
export async function getCampaignDetailAnalytics({
  userId,
  campaignId,
  startDate,
  endDate,
  granularity = CHART_GRANULARITIES.DAILY,
} = {}) {
  if (!userId || !campaignId) throw new Error("userId e campaignId são obrigatórios.");

  const campaign = await prisma.campaign.findFirst({
    where: { id: campaignId, user_id: userId },
    include: {
      affiliate_platform: { select: { id: true, name: true, slug: true } },
    },
  });
  if (!campaign) return null;

  const [clicks, presellEvents, sales, investments] = await Promise.all([
    prisma.click.findMany({
      where: {
        user_id: userId,
        campaign_id: campaignId,
        clicked_at: { gte: startDate, lte: endDate },
      },
      orderBy: { clicked_at: "desc" },
      select: {
        id: true,
        click_id: true,
        visitor_id: true,
        gclid: true,
        fbclid: true,
        utm_source: true,
        clicked_at: true,
      },
    }),
    prisma.presellEvent.findMany({
      where: {
        user_id: userId,
        campaign_id: campaignId,
        created_at: { gte: startDate, lte: endDate },
      },
      select: {
        visitor_id: true,
        visit_id: true,
        event_type: true,
        time_on_page: true,
        stay_percentage: true,
        scroll_percentage: true,
      },
    }),
    prisma.sale.findMany({
      where: {
        user_id: userId,
        campaign_id: campaignId,
        sale_date: { gte: startDate, lte: endDate },
      },
      orderBy: { sale_date: "desc" },
      include: {
        affiliate_platform: { select: { name: true } },
      },
    }),
    prisma.adInvestment.findMany({
      where: {
        user_id: userId,
        campaign_id: campaignId,
        investment_date: { gte: startDate, lte: endDate },
      },
      orderBy: { investment_date: "desc" },
    }),
  ]);

  const approvedSales = sales.filter((s) => s.sale_status === "APPROVED");
  const commSummary = summarizeMonetaryByCurrency(
    approvedSales,
    (s) => s.commission_amount ?? s.sale_amount,
    (s) => s.currency
  );
  const invSummary = summarizeMonetaryByCurrency(
    investments,
    (i) => i.amount,
    (i) => i.currency
  );
  const combined = resolveCombinedCurrencyState(
    commSummary.currencies,
    invSummary.currencies
  );

  const commissions = commSummary.hasMultipleCurrencies ? null : commSummary.total;
  const investment = invSummary.hasMultipleCurrencies
    ? null
    : investments.length > 0
    ? invSummary.total
    : null;
  const netProfit =
    combined.hasMultipleCurrencies ||
    (approvedSales.length === 0 && investments.length === 0)
      ? null
      : calculateNetProfit(commissions ?? 0, investment ?? 0);

  const uniqueVisitors = new Set([
    ...clicks.map((c) => c.visitor_id || c.click_id),
    ...presellEvents.map((e) => e.visitor_id).filter(Boolean),
  ]).size;

  // Presell summary para a campanha
  const presellVisits = new Map();
  let ctaClicks = 0;
  for (const ev of presellEvents) {
    const key = ev.visit_id || ev.visitor_id;
    if (key) {
      if (!presellVisits.has(key)) {
        presellVisits.set(key, { time: 0, stay: 0, scroll: 0, hasCta: false });
      }
      const v = presellVisits.get(key);
      if (typeof ev.time_on_page === "number" && ev.time_on_page > v.time) {
        v.time = ev.time_on_page;
      }
      if (typeof ev.stay_percentage === "number" && ev.stay_percentage > v.stay) {
        v.stay = ev.stay_percentage;
      }
      if (typeof ev.scroll_percentage === "number" && ev.scroll_percentage > v.scroll) {
        v.scroll = ev.scroll_percentage;
      }
      if (ev.event_type === "cta_click") {
        v.hasCta = true;
      }
    }
    if (ev.event_type === "cta_click") ctaClicks += 1;
  }

  const visitArr = Array.from(presellVisits.values());
  const presellUniqueVisitors = new Set(
    presellEvents.map((e) => e.visitor_id || e.visit_id).filter(Boolean)
  ).size;
  const visitsWithCta = visitArr.filter((v) => v.hasCta).length;
  const validTimes = visitArr.filter((v) => v.time > 0);
  const avgTime = calculateAverageTimeOnPage(
    validTimes.reduce((acc, v) => acc + v.time, 0),
    validTimes.length
  );
  const avgStay =
    visitArr.length > 0
      ? visitArr.reduce((acc, v) => acc + v.stay, 0) / visitArr.length
      : null;
  const avgScroll =
    visitArr.length > 0
      ? visitArr.reduce((acc, v) => acc + v.scroll, 0) / visitArr.length
      : null;

  // Série temporal
  const buckets = buildTimeBuckets(startDate, endDate, granularity);
  const bucketMap = new Map(
    buckets.map((b) => [
      b.key,
      {
        dateKey: b.key,
        label: b.label,
        clicks: 0,
        sales: 0,
        commissions: 0,
        investment: 0,
      },
    ])
  );
  for (const c of clicks) {
    const b = bucketMap.get(toBucketKey(c.clicked_at, granularity));
    if (b) b.clicks += 1;
  }
  for (const s of approvedSales) {
    const b = bucketMap.get(toBucketKey(s.sale_date, granularity));
    if (b) {
      b.sales += 1;
      if (!commSummary.hasMultipleCurrencies) {
        b.commissions += toDecimalNumber(s.commission_amount ?? s.sale_amount);
      }
    }
  }
  for (const inv of investments) {
    const b = bucketMap.get(toBucketKey(inv.investment_date, granularity));
    if (b && !invSummary.hasMultipleCurrencies) {
      b.investment += toDecimalNumber(inv.amount);
    }
  }

  return {
    campaign,
    currency: combined.primaryCurrency || "USD",
    hasMultipleCurrencies: combined.hasMultipleCurrencies,
    currencies: combined.currencies,
    kpis: {
      clicks: clicks.length,
      unique_visitors: uniqueVisitors,
      total_sales: sales.length,
      approved_sales: approvedSales.length,
      commissions,
      investment,
      net_profit: netProfit,
      conversion_rate: calculateConversionRate(approvedSales.length, clicks.length),
      roi:
        combined.hasMultipleCurrencies || !investment || investment <= 0
          ? null
          : calculateRoi(commissions ?? 0, investment),
      roas:
        combined.hasMultipleCurrencies || !investment || investment <= 0
          ? null
          : calculateRoas(commissions ?? 0, investment),
      cpa:
        combined.hasMultipleCurrencies || !investment || investment <= 0
          ? null
          : calculateCpa(investment, approvedSales.length),
    },
    presell: {
      unique_visitors: presellUniqueVisitors,
      cta_clicks: ctaClicks,
      cta_click_rate: calculateCtaClickRate(visitsWithCta, presellUniqueVisitors),
      avg_time_on_page: avgTime,
      avg_stay_percentage: avgStay,
      avg_scroll_percentage: avgScroll,
    },
    timeSeries: Array.from(bucketMap.values()),
    recentClicks: clicks.slice(0, 20),
    recentSales: sales.slice(0, 20).map((s) => ({
      ...s,
      sale_amount: toDecimalNumber(s.sale_amount),
      commission_amount:
        s.commission_amount !== null ? toDecimalNumber(s.commission_amount) : null,
    })),
    investments: investments.map((i) => ({
      ...i,
      amount: toDecimalNumber(i.amount),
    })),
  };
}

/**
 * 3. Análise Comparativa por Plataforma de Afiliados
 * Inclui apenas plataformas que possuam dados reais registrados.
 */
export async function getPlatformsAnalytics({
  userId,
  startDate,
  endDate,
  currency = "",
} = {}) {
  if (!userId) throw new Error("userId é obrigatório.");
  const cleanCurrency = currency && currency !== "ALL" ? currency.toUpperCase() : "";

  const sales = await prisma.sale.findMany({
    where: {
      user_id: userId,
      sale_date: { gte: startDate, lte: endDate },
      ...(cleanCurrency ? { currency: cleanCurrency } : {}),
    },
    include: {
      affiliate_platform: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  const byPlatform = new Map();
  for (const s of sales) {
    if (!s.affiliate_platform) continue;
    const key = s.affiliate_platform.id;
    if (!byPlatform.has(key)) {
      byPlatform.set(key, {
        id: key,
        name: s.affiliate_platform.name,
        slug: s.affiliate_platform.slug,
        sales: [],
      });
    }
    byPlatform.get(key).sales.push(s);
  }

  const platforms = Array.from(byPlatform.values())
    .filter((p) => p.sales.length > 0)
    .map((p) => {
      const approved = p.sales.filter((s) => s.sale_status === "APPROVED");
      const refunded = p.sales.filter((s) =>
        ["REFUNDED", "CHARGEBACK"].includes(s.sale_status)
      );
      const pending = p.sales.filter((s) => s.sale_status === "PENDING");

      const commSummary = summarizeMonetaryByCurrency(
        approved,
        (s) => s.commission_amount ?? s.sale_amount,
        (s) => s.currency
      );

      // Produtos com melhor desempenho dentro da plataforma
      const productMap = new Map();
      for (const s of approved) {
        const prodName = s.product_name || "Produto não informado";
        if (!productMap.has(prodName)) {
          productMap.set(prodName, { name: prodName, approvedSales: 0, commissions: 0 });
        }
        const prod = productMap.get(prodName);
        prod.approvedSales += 1;
        if (!commSummary.hasMultipleCurrencies) {
          prod.commissions += toDecimalNumber(s.commission_amount ?? s.sale_amount);
        }
      }

      const topProducts = Array.from(productMap.values())
        .sort((a, b) => b.approvedSales - a.approvedSales || b.commissions - a.commissions)
        .slice(0, 3);

      const commissions = commSummary.hasMultipleCurrencies ? null : commSummary.total;

      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        total_sales: p.sales.length,
        approved_sales: approved.length,
        pending_sales: pending.length,
        refunded_sales: refunded.length,
        commissions,
        average_ticket: commSummary.hasMultipleCurrencies
          ? null
          : calculateAverageTicket(commissions, approved.length),
        approval_rate: calculateApprovalRate(approved.length, p.sales.length),
        top_products: topProducts,
        currency: commSummary.primaryCurrency || "USD",
        hasMultipleCurrencies: commSummary.hasMultipleCurrencies,
        currencies: commSummary.currencies,
        totalsByCurrency: commSummary.totalsByCurrency,
      };
    })
    .sort((a, b) => b.approved_sales - a.approved_sales || b.total_sales - a.total_sales);

  return { platforms };
}

/**
 * 4. Análise das Presells
 */
export async function getPresellsAnalytics({
  userId,
  startDate,
  endDate,
  campaignId = "",
} = {}) {
  if (!userId) throw new Error("userId é obrigatório.");

  const [campaigns, clicks, events] = await Promise.all([
    prisma.campaign.findMany({
      where: {
        user_id: userId,
        ...(campaignId ? { id: campaignId } : {}),
      },
      select: {
        id: true,
        name: true,
        traffic_source: true,
        presell_reference_seconds: true,
      },
    }),
    prisma.click.findMany({
      where: {
        user_id: userId,
        clicked_at: { gte: startDate, lte: endDate },
        ...(campaignId ? { campaign_id: campaignId } : {}),
      },
      select: { campaign_id: true },
    }),
    prisma.presellEvent.findMany({
      where: {
        user_id: userId,
        created_at: { gte: startDate, lte: endDate },
        ...(campaignId ? { campaign_id: campaignId } : {}),
      },
      select: {
        campaign_id: true,
        visitor_id: true,
        visit_id: true,
        event_type: true,
        time_on_page: true,
        stay_percentage: true,
        scroll_percentage: true,
      },
    }),
  ]);

  const clicksByCamp = new Map();
  for (const c of clicks) {
    clicksByCamp.set(c.campaign_id, (clicksByCamp.get(c.campaign_id) || 0) + 1);
  }

  // Agrupa por visita única (visit_id || visitor_id) para métricas corretas
  const visitsMap = new Map();
  const campEventsMap = new Map();
  let totalCtaClicks = 0;

  for (const ev of events) {
    if (ev.event_type === "cta_click") totalCtaClicks += 1;

    const visitKey = `${ev.campaign_id}:${ev.visit_id || ev.visitor_id || "anon"}`;
    if (!visitsMap.has(visitKey)) {
      visitsMap.set(visitKey, {
        campaign_id: ev.campaign_id,
        visitor_id: ev.visitor_id || ev.visit_id,
        time: 0,
        stay: 0,
        scroll: 0,
        hasCta: false,
      });
    }
    const v = visitsMap.get(visitKey);
    if (typeof ev.time_on_page === "number" && ev.time_on_page > v.time) {
      v.time = ev.time_on_page;
    }
    if (typeof ev.stay_percentage === "number" && ev.stay_percentage > v.stay) {
      v.stay = ev.stay_percentage;
    }
    if (typeof ev.scroll_percentage === "number" && ev.scroll_percentage > v.scroll) {
      v.scroll = ev.scroll_percentage;
    }
    if (ev.event_type === "cta_click") {
      v.hasCta = true;
    }

    if (!campEventsMap.has(ev.campaign_id)) campEventsMap.set(ev.campaign_id, []);
    campEventsMap.get(ev.campaign_id).push(ev);
  }

  const allVisits = Array.from(visitsMap.values());
  const uniqueVisitors = new Set(allVisits.map((v) => v.visitor_id).filter(Boolean)).size;
  const validTimes = allVisits.filter((v) => v.time > 0);
  const avgTimeOnPage = calculateAverageTimeOnPage(
    validTimes.reduce((acc, v) => acc + v.time, 0),
    validTimes.length
  );
  const avgStayPercentage =
    allVisits.length > 0
      ? allVisits.reduce((acc, v) => acc + v.stay, 0) / allVisits.length
      : null;
  const avgScrollPercentage =
    allVisits.length > 0
      ? allVisits.reduce((acc, v) => acc + v.scroll, 0) / allVisits.length
      : null;
  const visitsWithCta = allVisits.filter((v) => v.hasCta).length;
  const ctaClickRate = calculateCtaClickRate(visitsWithCta, uniqueVisitors);

  // Visitantes por faixa de permanência
  const stayBuckets = [
    { label: "0-10s", min: 0, max: 9.999, count: 0 },
    { label: "10-30s", min: 10, max: 29.999, count: 0 },
    { label: "30-60s", min: 30, max: 59.999, count: 0 },
    { label: "60-120s", min: 60, max: 119.999, count: 0 },
    { label: "120s+", min: 120, max: Infinity, count: 0 },
  ];
  for (const v of allVisits) {
    const bucket = stayBuckets.find((b) => v.time >= b.min && v.time <= b.max);
    if (bucket) bucket.count += 1;
  }

  // Comparação entre campanhas
  const campaignComparison = campaigns
    .map((c) => {
      const campVisits = allVisits.filter((v) => v.campaign_id === c.id);
      const campCtaClicks = (campEventsMap.get(c.id) || []).filter(
        (e) => e.event_type === "cta_click"
      ).length;
      const campUnique = new Set(
        campVisits.map((v) => v.visitor_id).filter(Boolean)
      ).size;
      const campValidTimes = campVisits.filter((v) => v.time > 0);
      const campAvgTime = calculateAverageTimeOnPage(
        campValidTimes.reduce((acc, v) => acc + v.time, 0),
        campValidTimes.length
      );
      const campAvgStay =
        campVisits.length > 0
          ? campVisits.reduce((acc, v) => acc + v.stay, 0) / campVisits.length
          : null;
      const campAvgScroll =
        campVisits.length > 0
          ? campVisits.reduce((acc, v) => acc + v.scroll, 0) / campVisits.length
          : null;
      const campVisitsWithCta = campVisits.filter((v) => v.hasCta).length;
      const campCtaRate = calculateCtaClickRate(campVisitsWithCta, campUnique);
      const campClicks = clicksByCamp.get(c.id) || 0;

      // Alerta: muitos cliques (>= 10), mas baixo engajamento na presell
      const lowEngagementAlert =
        campClicks >= 10 &&
        ((campCtaRate !== null && campCtaRate < 5) ||
          (campAvgStay !== null && campAvgStay < 25) ||
          campUnique === 0);

      return {
        campaignId: c.id,
        name: c.name,
        trafficSource: c.traffic_source,
        referenceSeconds: c.presell_reference_seconds,
        clicks: campClicks,
        uniqueVisitors: campUnique,
        avgTimeOnPage: campAvgTime,
        avgStayPercentage: campAvgStay,
        avgScrollPercentage: campAvgScroll,
        ctaClicks: campCtaClicks,
        ctaClickRate: campCtaRate,
        lowEngagementAlert,
      };
    })
    .filter((c) => c.clicks > 0 || c.uniqueVisitors > 0)
    .sort((a, b) => b.clicks - a.clicks || b.uniqueVisitors - a.uniqueVisitors);

  return {
    summary: {
      unique_visitors: uniqueVisitors,
      total_visits: allVisits.length,
      avg_time_on_page: avgTimeOnPage,
      avg_stay_percentage: avgStayPercentage,
      avg_scroll_percentage: avgScrollPercentage,
      cta_clicks: totalCtaClicks,
      cta_click_rate: ctaClickRate,
    },
    stayBuckets: stayBuckets.map(({ label, count }) => ({ label, count })),
    campaignComparison,
  };
}

/**
 * 5. Relatórios e Exportação CSV (8 tipos)
 */
export const REPORT_TYPES = [
  { id: "campaigns", label: "Relatório de Campanhas" },
  { id: "clicks", label: "Relatório de Cliques" },
  { id: "sales", label: "Relatório de Vendas" },
  { id: "commissions", label: "Relatório de Comissões" },
  { id: "investments", label: "Relatório de Investimentos" },
  { id: "postbacks", label: "Relatório de Postbacks" },
  { id: "google_ads_conversions", label: "Relatório de Conversões do Google Ads" },
  { id: "presells", label: "Relatório de Desempenho das Presells" },
];

export async function generateReportData({
  userId,
  reportType = "campaigns",
  startDate,
  endDate,
  campaignId = "",
  platformId = "",
  trafficSource = "",
  saleStatus = "",
  currency = "",
  page = 1,
  pageSize = 25,
  forExport = false,
} = {}) {
  if (!userId) throw new Error("userId é obrigatório.");
  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = forExport ? 5000 : Math.min(100, Math.max(1, Number(pageSize) || 25));
  const cleanCurrency = currency && currency !== "ALL" ? currency.toUpperCase() : "";

  switch (reportType) {
    case "campaigns": {
      const res = await getCampaignsAnalytics({
        userId,
        startDate,
        endDate,
        trafficSource,
        platformId,
        currency: cleanCurrency,
        page: safePage,
        pageSize: safePageSize,
      });
      const headers = [
        "Campanha",
        "Produto",
        "Origem de Tráfego",
        "Plataforma",
        "Cliques",
        "Visitantes Únicos",
        "Vendas Aprovadas",
        "Comissões",
        "Investimento",
        "Lucro Líquido Estimado",
        "Taxa de Conversão (%)",
        "ROI (%)",
        "ROAS",
        "Moeda",
      ];
      const rows = res.items.map((item) => [
        item.name,
        item.product_name,
        item.traffic_source,
        item.platform_name,
        item.clicks,
        item.unique_visitors,
        item.approved_sales,
        item.commissions !== null ? item.commissions.toFixed(2) : "Múltiplas moedas",
        item.investment !== null ? item.investment.toFixed(2) : "Não informado",
        item.net_profit !== null ? item.net_profit.toFixed(2) : "Indisponível",
        item.conversion_rate !== null ? item.conversion_rate.toFixed(2) : "Indisponível",
        item.roi !== null ? item.roi.toFixed(2) : "Indisponível",
        item.roas !== null ? item.roas.toFixed(2) : "Indisponível",
        item.hasMultipleCurrencies ? item.currencies.join("/") : item.currency,
      ]);
      return { headers, rows, pagination: res.pagination };
    }

    case "clicks": {
      const where = {
        user_id: userId,
        clicked_at: { gte: startDate, lte: endDate },
        ...(campaignId ? { campaign_id: campaignId } : {}),
      };
      const [items, total] = await Promise.all([
        prisma.click.findMany({
          where,
          orderBy: { clicked_at: "desc" },
          take: safePageSize,
          skip: forExport ? 0 : (safePage - 1) * safePageSize,
          include: {
            campaign: { select: { name: true, traffic_source: true } },
          },
        }),
        prisma.click.count({ where }),
      ]);
      const headers = [
        "Data/Hora",
        "Click ID",
        "Visitor ID",
        "IP do Visitante",
        "País",
        "Campanha",
        "Origem de Tráfego",
        "GCLID",
        "FBCLID",
        "UTM Source",
        "UTM Campaign",
      ];
      const rows = items.map((c) => [
        formatBrDateTime(c.clicked_at),
        c.click_id,
        c.visitor_id || "",
        c.ip_address || "",
        c.country || "",
        c.campaign?.name || "",
        classifyTrafficSource({
          gclid: c.gclid,
          fbclid: c.fbclid,
          utm_source: c.utm_source,
          campaignSource: c.campaign?.traffic_source,
        }),
        c.gclid || "",
        c.fbclid || "",
        c.utm_source || "",
        c.utm_campaign || "",
      ]);
      return {
        headers,
        rows,
        pagination: {
          page: safePage,
          pageSize: safePageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / safePageSize)),
        },
      };
    }

    case "sales":
    case "commissions": {
      const where = {
        user_id: userId,
        sale_date: { gte: startDate, lte: endDate },
        ...(campaignId ? { campaign_id: campaignId } : {}),
        ...(platformId ? { affiliate_platform_id: platformId } : {}),
        ...(reportType === "commissions"
          ? { sale_status: "APPROVED" }
          : saleStatus && saleStatus !== "ALL"
          ? { sale_status: saleStatus }
          : {}),
        ...(cleanCurrency ? { currency: cleanCurrency } : {}),
      };
      const [items, total] = await Promise.all([
        prisma.sale.findMany({
          where,
          orderBy: { sale_date: "desc" },
          take: safePageSize,
          skip: forExport ? 0 : (safePage - 1) * safePageSize,
          include: {
            campaign: { select: { name: true } },
            affiliate_platform: { select: { name: true } },
          },
        }),
        prisma.sale.count({ where }),
      ]);
      const headers = [
        "Data da Venda",
        "ID da Transação",
        "Campanha",
        "Plataforma",
        "Produto",
        "Status",
        "Faturamento Bruto",
        "Comissão Recebida",
        "Moeda",
        "Atribuição",
      ];
      const rows = items.map((s) => [
        formatBrDateTime(s.sale_date),
        s.transaction_id,
        s.campaign?.name || "Sem campanha",
        s.affiliate_platform?.name || "",
        s.product_name,
        s.sale_status,
        toDecimalNumber(s.sale_amount).toFixed(2),
        toDecimalNumber(s.commission_amount ?? s.sale_amount).toFixed(2),
        s.currency,
        s.attribution_status,
      ]);
      return {
        headers,
        rows,
        pagination: {
          page: safePage,
          pageSize: safePageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / safePageSize)),
        },
      };
    }

    case "investments": {
      const where = {
        user_id: userId,
        investment_date: { gte: startDate, lte: endDate },
        ...(campaignId ? { campaign_id: campaignId } : {}),
        ...(trafficSource ? { traffic_source: trafficSource } : {}),
        ...(cleanCurrency ? { currency: cleanCurrency } : {}),
      };
      const [items, total] = await Promise.all([
        prisma.adInvestment.findMany({
          where,
          orderBy: { investment_date: "desc" },
          take: safePageSize,
          skip: forExport ? 0 : (safePage - 1) * safePageSize,
          include: { campaign: { select: { name: true } } },
        }),
        prisma.adInvestment.count({ where }),
      ]);
      const headers = [
        "Data do Investimento",
        "Campanha",
        "Origem de Tráfego",
        "Valor Investido",
        "Moeda",
        "Tipo de Origem",
        "Observações",
      ];
      const rows = items.map((i) => [
        formatBrDateTime(i.investment_date),
        i.campaign?.name || "Geral",
        i.traffic_source,
        toDecimalNumber(i.amount).toFixed(2),
        i.currency,
        i.source_type,
        i.notes || "",
      ]);
      return {
        headers,
        rows,
        pagination: {
          page: safePage,
          pageSize: safePageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / safePageSize)),
        },
      };
    }

    case "postbacks": {
      const where = {
        user_id: userId,
        created_at: { gte: startDate, lte: endDate },
        ...(campaignId ? { campaign_id: campaignId } : {}),
        ...(platformId ? { affiliate_platform_id: platformId } : {}),
      };
      const [items, total] = await Promise.all([
        prisma.postbackLog.findMany({
          where,
          orderBy: { created_at: "desc" },
          take: safePageSize,
          skip: forExport ? 0 : (safePage - 1) * safePageSize,
          include: { affiliate_platform: { select: { name: true } } },
        }),
        prisma.postbackLog.count({ where }),
      ]);
      const headers = [
        "Data/Hora",
        "Plataforma",
        "Método",
        "Status Processamento",
        "ID Transação",
        "Click ID",
        "Status Venda",
        "Valor",
        "Moeda",
        "Mensagem de Erro",
      ];
      const rows = items.map((p) => [
        formatBrDateTime(p.created_at),
        p.affiliate_platform?.name || "",
        p.http_method,
        p.processing_status,
        p.transaction_id || "",
        p.click_id_received || "",
        p.sale_status || "",
        p.sale_amount !== null ? toDecimalNumber(p.sale_amount).toFixed(2) : "",
        p.currency || "",
        p.error_message || "",
      ]);
      return {
        headers,
        rows,
        pagination: {
          page: safePage,
          pageSize: safePageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / safePageSize)),
        },
      };
    }

    case "google_ads_conversions": {
      const where = {
        user_id: userId,
        created_at: { gte: startDate, lte: endDate },
        ...(campaignId ? { campaign_id: campaignId } : {}),
      };
      const [items, total] = await Promise.all([
        prisma.conversionLog.findMany({
          where,
          orderBy: { created_at: "desc" },
          take: safePageSize,
          skip: forExport ? 0 : (safePage - 1) * safePageSize,
          include: {
            sale: { select: { product_name: true, transaction_id: true } },
          },
        }),
        prisma.conversionLog.count({ where }),
      ]);
      const headers = [
        "Data/Hora",
        "Order ID",
        "Produto",
        "Identificador",
        "Valor do Identificador",
        "Valor Conversão",
        "Moeda",
        "Status Envio",
        "Tentativas",
        "Resposta",
      ];
      const rows = items.map((g) => [
        formatBrDateTime(g.created_at),
        g.order_id || g.sale?.transaction_id || "",
        g.sale?.product_name || "",
        g.identifier_type || "",
        g.identifier_value || "",
        g.conversion_value !== null ? toDecimalNumber(g.conversion_value).toFixed(2) : "",
        g.currency_code || "",
        g.conversion_status,
        g.attempts,
        g.response_message || "",
      ]);
      return {
        headers,
        rows,
        pagination: {
          page: safePage,
          pageSize: safePageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / safePageSize)),
        },
      };
    }

    case "presells": {
      const presell = await getPresellsAnalytics({
        userId,
        startDate,
        endDate,
        campaignId,
      });
      const headers = [
        "Campanha",
        "Origem de Tráfego",
        "Cliques",
        "Visitantes Únicos Presell",
        "Tempo Médio (s)",
        "Permanência Média (%)",
        "Rolagem Média (%)",
        "Cliques em CTA",
        "Taxa de CTA (%)",
        "Alerta Baixo Engajamento",
      ];
      const allRows = presell.campaignComparison.map((c) => [
        c.name,
        c.trafficSource,
        c.clicks,
        c.uniqueVisitors,
        c.avgTimeOnPage !== null ? c.avgTimeOnPage.toFixed(1) : "Indisponível",
        c.avgStayPercentage !== null ? c.avgStayPercentage.toFixed(1) : "Indisponível",
        c.avgScrollPercentage !== null ? c.avgScrollPercentage.toFixed(1) : "Indisponível",
        c.ctaClicks,
        c.ctaClickRate !== null ? c.ctaClickRate.toFixed(2) : "Indisponível",
        c.lowEngagementAlert ? "Sim" : "Não",
      ]);
      const total = allRows.length;
      const rows = forExport
        ? allRows
        : allRows.slice((safePage - 1) * safePageSize, safePage * safePageSize);
      return {
        headers,
        rows,
        pagination: {
          page: safePage,
          pageSize: safePageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / safePageSize)),
        },
      };
    }

    default:
      throw new Error("Tipo de relatório não suportado.");
  }
}

/**
 * 5. Listagem detalhada de Visitantes (IP, País, Plataforma, Clique, Comissão, Página Visitada e Bot)
 * Regra de Bot:
 * - "Não" se o visitante entrou na página e rolou a página (scroll_percentage > 0%)
 * - "Sim" se o visitante não entrou na página (sem presell_events) ou não rolou a página (0%)
 */
export async function getVisitorsAnalytics({
  userId,
  startDate,
  endDate,
  campaignId = "",
  botFilter = "all",
  page = 1,
  pageSize = 25,
} = {}) {
  if (!userId) throw new Error("userId é obrigatório.");

  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(100, Math.max(1, Number(pageSize) || 25));

  const where = {
    user_id: userId,
    clicked_at: { gte: startDate, lte: endDate },
    ...(campaignId && campaignId !== "TODAS" ? { campaign_id: campaignId } : {}),
  };

  const clicks = await prisma.click.findMany({
    where,
    orderBy: { clicked_at: "desc" },
    take: 2000,
    select: {
      id: true,
      click_id: true,
      ip_address: true,
      country: true,
      clicked_at: true,
      utm_source: true,
      gclid: true,
      fbclid: true,
      campaign: {
        select: {
          id: true,
          name: true,
          traffic_source: true,
          affiliate_platform: { select: { name: true } },
        },
      },
      presell_events: {
        select: {
          event_type: true,
          time_on_page: true,
          scroll_percentage: true,
        },
      },
      sales: {
        where: { sale_status: "APPROVED" },
        select: {
          commission_amount: true,
          sale_amount: true,
          currency: true,
        },
      },
    },
  });

  let humansCount = 0;
  let botsCount = 0;
  let totalCommission = 0;
  const currencies = new Set();

  const mapped = clicks.map((c) => {
    const events = c.presell_events || [];
    const enteredPage = events.length > 0;
    let maxTime = 0;
    let maxScroll = 0;

    for (const ev of events) {
      if (typeof ev.time_on_page === "number" && ev.time_on_page > maxTime) {
        maxTime = ev.time_on_page;
      }
      if (
        typeof ev.scroll_percentage === "number" &&
        ev.scroll_percentage > maxScroll
      ) {
        maxScroll = ev.scroll_percentage;
      }
    }

    const scrolledPage = enteredPage && maxScroll > 0;
    const isBot = !enteredPage || !scrolledPage;
    const botReason = !enteredPage
      ? "Não entrou na página"
      : scrolledPage
      ? maxTime > 0
        ? `${maxTime}s na página`
        : "Rolagem detectada"
      : "Sem rolagem (0%)";

    if (isBot) botsCount += 1;
    else humansCount += 1;

    let commission = 0;
    let currency = "BRL";
    for (const s of c.sales || []) {
      commission += toDecimalNumber(s.commission_amount ?? s.sale_amount);
      if (s.currency) {
        currency = s.currency;
        currencies.add(s.currency);
      }
    }
    totalCommission += commission;

    const platform =
      c.campaign?.affiliate_platform?.name ||
      classifyTrafficSource({
        gclid: c.gclid,
        fbclid: c.fbclid,
        utm_source: c.utm_source,
        campaignSource: c.campaign?.traffic_source,
      }) ||
      "—";

    return {
      id: c.id,
      click_id: c.click_id,
      ip_address: c.ip_address || null,
      country: c.country || null,
      platform,
      campaign_name: c.campaign?.name || "—",
      clicked_at: c.clicked_at.toISOString(),
      commission: Number(commission.toFixed(2)),
      currency,
      scroll_percentage: enteredPage ? maxScroll : 0,
      is_bot: isBot,
      bot_label: isBot ? "Sim" : "Não",
      bot_reason: botReason,
    };
  });

  const filtered = mapped.filter((item) => {
    if (botFilter === "bot") return item.is_bot;
    if (botFilter === "human") return !item.is_bot;
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const items = filtered.slice(
    (safePage - 1) * safePageSize,
    safePage * safePageSize
  );

  return {
    items,
    summary: {
      total: mapped.length,
      humans: humansCount,
      bots: botsCount,
      totalCommission: Number(totalCommission.toFixed(2)),
      currency: currencies.size === 1 ? Array.from(currencies)[0] : "BRL",
    },
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total,
      totalPages,
    },
  };
}
