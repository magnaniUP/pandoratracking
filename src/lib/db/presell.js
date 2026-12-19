import prisma from "@/lib/prisma";
import { createClick } from "@/lib/db/clicks";
import { generateClickId } from "@/lib/tracking/validators";

export const ALLOWED_PRESELL_EVENTS = new Set([
  "page_view",
  "time_10s",
  "time_30s",
  "time_60s",
  "time_120s",
  "scroll_start",
  "scroll_10",
  "scroll_25",
  "scroll_50",
  "scroll_75",
  "scroll_90",
  "scroll_100",
  "cta_click",
  "page_exit",
]);

/**
 * Calcula percentual de permanência em relação ao tempo de referência (limitado a 100%).
 */
export function calculateStayPercentage(timeOnPageSeconds, referenceSeconds) {
  const safeRef = Number(referenceSeconds) > 0 ? Number(referenceSeconds) : 60;
  const safeTime = Math.max(0, Number(timeOnPageSeconds) || 0);
  const pct = (safeTime / safeRef) * 100;
  return Math.min(100, Math.round(pct * 10) / 10);
}

/**
 * Registra um evento vindo do script externo public/tracking.js.
 * Não confia em user_id do cliente e deduplica eventos repetidos por visit_id.
 */
export async function recordPresellEvent({
  campaignId,
  clickId,
  visitorId,
  visitId,
  eventType,
  timeOnPage,
  scrollPercentage,
  eventData,
  ipAddress,
  userAgent,
  headerReferrer,
  country,
}) {
  if (!campaignId || !ALLOWED_PRESELL_EVENTS.has(eventType)) {
    const err = new Error("Dados de evento inválidos.");
    err.statusCode = 400;
    throw err;
  }

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true,
      user_id: true,
      presell_reference_seconds: true,
    },
  });

  if (!campaign) {
    const err = new Error("Campanha não encontrada.");
    err.statusCode = 404;
    throw err;
  }

  // Deduplicação por visita para eventos únicos (page_view, time_*, scroll_*, page_exit)
  if (visitId && eventType !== "cta_click") {
    const existing = await prisma.presellEvent.findFirst({
      where: {
        campaign_id: campaign.id,
        visit_id: String(visitId).slice(0, 100),
        event_type: eventType,
      },
      select: { id: true },
    });
    if (existing) {
      return { event: existing, deduplicated: true };
    }
  }

  // Verifica se click_id existe na tabela clicks para manter integridade referencial
  let linkedClickId = null;
  let extraPayload = eventData && typeof eventData === "object" ? { ...eventData } : {};

  if (clickId && String(clickId).trim()) {
    const trimmedClick = String(clickId).trim().slice(0, 100);
    const clickRecord = await prisma.click.findUnique({
      where: { click_id: trimmedClick },
      select: { click_id: true },
    });
    if (clickRecord) {
      linkedClickId = clickRecord.click_id;
    } else {
      extraPayload.raw_click_id = trimmedClick;
    }
  }

  // Para visitas diretas sem click_id na URL, reutiliza o click_id gerado no page_view da mesma visit_id
  if (!linkedClickId && visitId && eventType !== "page_view") {
    const priorEvent = await prisma.presellEvent.findFirst({
      where: {
        campaign_id: campaign.id,
        visit_id: String(visitId).slice(0, 100),
        click_id: { not: null },
      },
      orderBy: { created_at: "asc" },
      select: { click_id: true },
    });
    if (priorEvent?.click_id) {
      linkedClickId = priorEvent.click_id;
    }
  }

  // Quando o visitante acessa diretamente a presell (sem passar por /r/[code]),
  // registra o clique no evento page_view capturando IP, país e parâmetros da URL.
  if (eventType === "page_view" && !linkedClickId) {
    try {
      let trackingLinkId = null;
      const ptCode =
        extraPayload.pt_code && String(extraPayload.pt_code).trim()
          ? String(extraPayload.pt_code).trim().slice(0, 100)
          : null;

      if (ptCode) {
        const linkRecord = await prisma.trackingLink.findUnique({
          where: { tracking_code: ptCode },
          select: { id: true, campaign_id: true, status: true },
        });
        if (linkRecord && linkRecord.campaign_id === campaign.id) {
          trackingLinkId = linkRecord.id;
        }
      }

      const generatedClickId = generateClickId();
      await createClick({
        user_id: campaign.user_id,
        campaign_id: campaign.id,
        tracking_link_id: trackingLinkId,
        click_id: generatedClickId,
        gclid: extraPayload.gclid || null,
        gbraid: extraPayload.gbraid || null,
        wbraid: extraPayload.wbraid || null,
        fbclid: extraPayload.fbclid || null,
        utm_source: extraPayload.utm_source || null,
        utm_medium: extraPayload.utm_medium || null,
        utm_campaign: extraPayload.utm_campaign || null,
        utm_content: extraPayload.utm_content || null,
        utm_term: extraPayload.utm_term || null,
        visitor_id: visitorId || null,
        ip_address: ipAddress || null,
        user_agent: userAgent || null,
        referrer: extraPayload.referrer || headerReferrer || null,
        country: country || null,
      });
      linkedClickId = generatedClickId;
    } catch (clickErr) {
      console.error(
        "[Presell Event] Falha ao registrar clique direto:",
        clickErr?.message
      );
    }
  }

  const safeTime =
    timeOnPage !== null && timeOnPage !== undefined
      ? Math.max(0, Math.min(86400, Math.round(Number(timeOnPage) || 0)))
      : null;

  const safeScroll =
    scrollPercentage !== null && scrollPercentage !== undefined
      ? Math.max(0, Math.min(100, Math.round(Number(scrollPercentage) || 0)))
      : null;

  const stayPercentage =
    safeTime !== null
      ? calculateStayPercentage(safeTime, campaign.presell_reference_seconds)
      : null;

  const serializedData =
    Object.keys(extraPayload).length > 0
      ? JSON.stringify(extraPayload).slice(0, 2000)
      : null;

  const created = await prisma.presellEvent.create({
    data: {
      user_id: campaign.user_id,
      campaign_id: campaign.id,
      click_id: linkedClickId,
      visitor_id: visitorId ? String(visitorId).slice(0, 100) : null,
      visit_id: visitId ? String(visitId).slice(0, 100) : null,
      event_type: eventType,
      time_on_page: safeTime,
      stay_percentage: stayPercentage,
      scroll_percentage: safeScroll,
      event_data: serializedData,
    },
    select: {
      id: true,
      event_type: true,
      created_at: true,
    },
  });

  return { event: created, deduplicated: false };
}

/**
 * Consulta métricas consolidadas e distribuições do Painel de Presell com isolamento por user_id.
 */
export async function getPresellStats({
  userId,
  campaignId,
  startDate,
  endDate,
} = {}) {
  if (!userId) {
    throw new Error("userId é obrigatório para consultar estatísticas de presell.");
  }

  const where = {
    user_id: userId,
    ...(campaignId && campaignId !== "TODAS" && { campaign_id: campaignId }),
    ...(startDate || endDate
      ? {
          created_at: {
            ...(startDate && { gte: startDate }),
            ...(endDate && { lte: endDate }),
          },
        }
      : {}),
  };

  const [events, latestEvent, latestPerCampaign] = await Promise.all([
    prisma.presellEvent.findMany({
      where,
      orderBy: { created_at: "desc" },
      take: 5000,
      select: {
        id: true,
        campaign_id: true,
        visitor_id: true,
        visit_id: true,
        click_id: true,
        event_type: true,
        time_on_page: true,
        stay_percentage: true,
        scroll_percentage: true,
        event_data: true,
        created_at: true,
        campaign: {
          select: { name: true, presell_reference_seconds: true },
        },
      },
    }),
    prisma.presellEvent.findFirst({
      where: {
        user_id: userId,
        ...(campaignId && campaignId !== "TODAS" && { campaign_id: campaignId }),
      },
      orderBy: { created_at: "desc" },
      select: {
        id: true,
        event_type: true,
        created_at: true,
        campaign: { select: { name: true } },
      },
    }),
    prisma.presellEvent.findMany({
      where: { user_id: userId },
      distinct: ["campaign_id"],
      orderBy: { created_at: "desc" },
      select: {
        campaign_id: true,
        event_type: true,
        created_at: true,
        campaign: { select: { name: true } },
      },
    }),
  ]);

  // Agrupa por visita (visit_id ou fallback id) para calcular médias reais por visita
  const visitsMap = new Map();
  const uniqueVisitors = new Set();
  const ctaClicks = [];

  for (const ev of events) {
    if (ev.visitor_id) uniqueVisitors.add(ev.visitor_id);

    const vKey = ev.visit_id || ev.visitor_id || ev.id;
    if (!visitsMap.has(vKey)) {
      visitsMap.set(vKey, {
        maxTime: 0,
        maxStayPct: 0,
        maxScroll: 0,
      });
    }
    const visit = visitsMap.get(vKey);
    if (typeof ev.time_on_page === "number" && ev.time_on_page > visit.maxTime) {
      visit.maxTime = ev.time_on_page;
    }
    if (
      typeof ev.stay_percentage === "number" &&
      ev.stay_percentage > visit.maxStayPct
    ) {
      visit.maxStayPct = ev.stay_percentage;
    }
    if (
      typeof ev.scroll_percentage === "number" &&
      ev.scroll_percentage > visit.maxScroll
    ) {
      visit.maxScroll = ev.scroll_percentage;
    }

    if (ev.event_type === "cta_click") {
      let parsed = {};
      if (ev.event_data) {
        try {
          parsed = JSON.parse(ev.event_data);
        } catch {}
      }
      ctaClicks.push({
        id: ev.id,
        campaignName: ev.campaign?.name || "—",
        clickId: ev.click_id || parsed.raw_click_id || null,
        elementId: parsed.element_id || "CTA",
        buttonText: parsed.button_text || "Botão CTA",
        targetUrl: parsed.target_url || null,
        createdAt: ev.created_at.toISOString(),
      });
    }
  }

  const totalVisitors = visitsMap.size;
  const uniqueVisitorsCount = uniqueVisitors.size || totalVisitors;
  const totalCtaClicks = ctaClicks.length;
  const ctaCtr =
    totalVisitors > 0
      ? Math.round((totalCtaClicks / totalVisitors) * 10000) / 100
      : 0;

  let sumTime = 0;
  let sumStay = 0;
  let sumScroll = 0;

  const stayBuckets = {
    "< 10s": 0,
    "10s–29s": 0,
    "30s–59s": 0,
    "60s–119s": 0,
    "120s+": 0,
  };

  const scrollBuckets = {
    "< 25%": 0,
    "25%–49%": 0,
    "50%–74%": 0,
    "75%–89%": 0,
    "90%+": 0,
  };

  for (const v of visitsMap.values()) {
    sumTime += v.maxTime;
    sumStay += v.maxStayPct;
    sumScroll += v.maxScroll;

    if (v.maxTime < 10) stayBuckets["< 10s"] += 1;
    else if (v.maxTime < 30) stayBuckets["10s–29s"] += 1;
    else if (v.maxTime < 60) stayBuckets["30s–59s"] += 1;
    else if (v.maxTime < 120) stayBuckets["60s–119s"] += 1;
    else stayBuckets["120s+"] += 1;

    if (v.maxScroll < 25) scrollBuckets["< 25%"] += 1;
    else if (v.maxScroll < 50) scrollBuckets["25%–49%"] += 1;
    else if (v.maxScroll < 75) scrollBuckets["50%–74%"] += 1;
    else if (v.maxScroll < 90) scrollBuckets["75%–89%"] += 1;
    else scrollBuckets["90%+"] += 1;
  }

  const avgTimeSeconds =
    totalVisitors > 0 ? Math.round(sumTime / totalVisitors) : 0;
  const avgStayPercentage =
    totalVisitors > 0
      ? Math.min(100, Math.round((sumStay / totalVisitors) * 10) / 10)
      : 0;
  const avgScrollPercentage =
    totalVisitors > 0 ? Math.round((sumScroll / totalVisitors) * 10) / 10 : 0;

  return {
    metrics: {
      totalVisitors,
      uniqueVisitors: uniqueVisitorsCount,
      avgTimeSeconds,
      avgStayPercentage,
      avgScrollPercentage,
      totalCtaClicks,
      ctaCtr,
    },
    stayDistribution: Object.entries(stayBuckets).map(([label, count]) => ({
      label,
      count,
    })),
    scrollDistribution: Object.entries(scrollBuckets).map(([label, count]) => ({
      label,
      count,
    })),
    recentCtaClicks: ctaClicks.slice(0, 15),
    lastActivity: latestEvent
      ? {
          eventType: latestEvent.event_type,
          campaignName: latestEvent.campaign?.name || "—",
          createdAt: latestEvent.created_at.toISOString(),
        }
      : null,
    campaignStatuses: latestPerCampaign.map((ev) => ({
      campaignId: ev.campaign_id,
      campaignName: ev.campaign?.name || "—",
      eventType: ev.event_type,
      createdAt: ev.created_at.toISOString(),
    })),
  };
}
