import prisma from "@/lib/prisma";
import { assertResourceOwnership } from "@/lib/auth/session";
import {
  buildParameterizedUrl,
  buildTrackingUrl,
  generateTrackingCode,
  validateDestinationUrl,
} from "@/lib/tracking/validators";

const ALLOWED_MODES = new Set(["PARAMETERS", "TRACKABLE"]);
const ALLOWED_SUBID_PARAMS = new Set(["subid", "aff_sub", "click_id", "tid"]);

/**
 * Operações de Banco de Dados: Links de Rastreamento (TrackingLinks)
 * Isolamento obrigatório por user_id.
 */

export async function getTrackingLinks({
  userId,
  search,
  campaignId,
  status,
} = {}) {
  if (!userId) {
    throw new Error("userId é obrigatório para listar links de rastreamento.");
  }

  const where = { user_id: userId };

  if (campaignId && campaignId !== "TODAS" && campaignId !== "ALL") {
    where.campaign_id = campaignId;
  }

  if (status && status !== "TODAS" && status !== "ALL") {
    where.status = status;
  }

  if (search && search.trim()) {
    const term = search.trim();
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { campaign: { name: { contains: term, mode: "insensitive" } } },
    ];
  }

  return prisma.trackingLink.findMany({
    where,
    orderBy: { created_at: "desc" },
    include: {
      campaign: {
        select: {
          id: true,
          name: true,
          product_name: true,
          traffic_source: true,
          destination_url: true,
        },
      },
      domain: {
        select: { id: true, domain_name: true, status: true },
      },
      _count: {
        select: { clicks: true },
      },
    },
  });
}

async function resolveOwnedCampaign(campaignId, userId) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { id: true, user_id: true, destination_url: true },
  });
  if (!campaign) {
    const err = new Error("Campanha selecionada não encontrada.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, campaign.user_id);
  return campaign;
}

async function resolveOwnedDomain(domainId, userId) {
  if (!domainId) return null;
  const domain = await prisma.domain.findUnique({
    where: { id: domainId },
    select: { id: true, user_id: true, domain_name: true },
  });
  if (!domain) {
    const err = new Error("Domínio selecionado não encontrado.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, domain.user_id);
  return domain;
}

async function allocateUniqueCode() {
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateTrackingCode();
    const exists = await prisma.trackingLink.findUnique({
      where: { tracking_code: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  throw new Error("Não foi possível gerar um identificador único para o link.");
}

function computeFinalTrackingUrl({
  generationMode,
  originalUrl,
  domainName,
  trackingCode,
  campaignDestinationUrl,
  utmSource,
  utmMedium,
  utmCampaign,
  utmContent,
  utmTerm,
  appOrigin,
}) {
  if (generationMode === "PARAMETERS") {
    return buildParameterizedUrl(originalUrl, {
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
      trackingCode,
    });
  }

  return buildTrackingUrl({
    domainName,
    trackingCode,
    campaignDestinationUrl,
    fallbackUrl: originalUrl,
    utmSource,
    utmMedium,
    utmCampaign,
    utmContent,
    utmTerm,
    appOrigin,
  });
}

export async function createTrackingLink({
  userId,
  name,
  campaignId,
  domainId,
  originalUrl,
  trafficSource,
  generationMode = "PARAMETERS",
  subidParam = "subid",
  utmSource,
  utmMedium,
  utmCampaign,
  utmContent,
  utmTerm,
  captureGclid = true,
  captureFbclid = true,
  appOrigin,
}) {
  if (!userId) {
    throw new Error("userId é obrigatório para criar link de rastreamento.");
  }

  if (!name || !String(name).trim()) {
    const err = new Error("Informe o nome do link.");
    err.statusCode = 400;
    throw err;
  }

  if (!campaignId) {
    const err = new Error("Selecione uma campanha.");
    err.statusCode = 400;
    throw err;
  }

  const urlCheck = validateDestinationUrl(originalUrl);
  if (!urlCheck.valid) {
    const err = new Error(urlCheck.error);
    err.statusCode = 400;
    throw err;
  }

  const ownedCampaign = await resolveOwnedCampaign(campaignId, userId);
  const ownedDomain = await resolveOwnedDomain(domainId, userId);

  const safeMode = ALLOWED_MODES.has(generationMode)
    ? generationMode
    : "TRACKABLE";
  const safeSubid = ALLOWED_SUBID_PARAMS.has(subidParam)
    ? subidParam
    : "subid";

  const trackingCode = await allocateUniqueCode();
  const trackingUrl = computeFinalTrackingUrl({
    generationMode: safeMode,
    originalUrl: urlCheck.url,
    domainName: ownedDomain?.domain_name || null,
    trackingCode,
    campaignDestinationUrl: ownedCampaign.destination_url,
    utmSource,
    utmMedium,
    utmCampaign,
    utmContent,
    utmTerm,
    appOrigin,
  });

  return prisma.trackingLink.create({
    data: {
      user_id: userId,
      campaign_id: campaignId,
      domain_id: ownedDomain?.id || null,
      name: String(name).trim(),
      original_url: urlCheck.url,
      tracking_url: trackingUrl,
      tracking_code: trackingCode,
      traffic_source: trafficSource ? String(trafficSource).trim() : null,
      generation_mode: safeMode,
      subid_param: safeSubid,
      utm_source: utmSource ? String(utmSource).trim() : null,
      utm_medium: utmMedium ? String(utmMedium).trim() : null,
      utm_campaign: utmCampaign ? String(utmCampaign).trim() : null,
      utm_content: utmContent ? String(utmContent).trim() : null,
      utm_term: utmTerm ? String(utmTerm).trim() : null,
      capture_gclid: Boolean(captureGclid),
      capture_fbclid: Boolean(captureFbclid),
      status: "ACTIVE",
    },
    include: {
      campaign: {
        select: {
          id: true,
          name: true,
          product_name: true,
          traffic_source: true,
          destination_url: true,
        },
      },
      domain: {
        select: { id: true, domain_name: true, status: true },
      },
      _count: {
        select: { clicks: true },
      },
    },
  });
}

export async function updateTrackingLink({
  id,
  userId,
  name,
  campaignId,
  domainId,
  originalUrl,
  trafficSource,
  generationMode,
  subidParam,
  utmSource,
  utmMedium,
  utmCampaign,
  utmContent,
  utmTerm,
  captureGclid,
  captureFbclid,
  status,
  appOrigin,
}) {
  if (!id || !userId) {
    throw new Error("ID e userId são obrigatórios para atualizar link.");
  }

  const existing = await prisma.trackingLink.findUnique({
    where: { id },
    include: {
      campaign: { select: { destination_url: true } },
      domain: { select: { domain_name: true } },
    },
  });

  if (!existing) {
    const err = new Error("Link de rastreamento não encontrado.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, existing.user_id);

  const updateData = {};

  if (name !== undefined) {
    if (!String(name).trim()) {
      const err = new Error("O nome do link não pode ficar vazio.");
      err.statusCode = 400;
      throw err;
    }
    updateData.name = String(name).trim();
  }

  let resolvedCampaignUrl = existing.campaign?.destination_url || null;
  if (campaignId !== undefined) {
    const camp = await resolveOwnedCampaign(campaignId, userId);
    updateData.campaign_id = campaignId;
    resolvedCampaignUrl = camp.destination_url;
  }

  let resolvedOriginalUrl = existing.original_url;
  if (originalUrl !== undefined) {
    const urlCheck = validateDestinationUrl(originalUrl);
    if (!urlCheck.valid) {
      const err = new Error(urlCheck.error);
      err.statusCode = 400;
      throw err;
    }
    updateData.original_url = urlCheck.url;
    resolvedOriginalUrl = urlCheck.url;
  }

  let resolvedDomainName = existing.domain?.domain_name || null;
  if (domainId !== undefined) {
    const ownedDomain = await resolveOwnedDomain(domainId || null, userId);
    updateData.domain_id = ownedDomain?.id || null;
    resolvedDomainName = ownedDomain?.domain_name || null;
  }

  const resolvedMode =
    generationMode !== undefined && ALLOWED_MODES.has(generationMode)
      ? generationMode
      : existing.generation_mode;
  if (generationMode !== undefined && ALLOWED_MODES.has(generationMode)) {
    updateData.generation_mode = generationMode;
  }

  if (trafficSource !== undefined) {
    updateData.traffic_source = trafficSource
      ? String(trafficSource).trim()
      : null;
  }

  if (subidParam !== undefined && ALLOWED_SUBID_PARAMS.has(subidParam)) {
    updateData.subid_param = subidParam;
  }

  const resolvedUtmSource =
    utmSource !== undefined
      ? utmSource
        ? String(utmSource).trim()
        : null
      : existing.utm_source;
  const resolvedUtmMedium =
    utmMedium !== undefined
      ? utmMedium
        ? String(utmMedium).trim()
        : null
      : existing.utm_medium;
  const resolvedUtmCampaign =
    utmCampaign !== undefined
      ? utmCampaign
        ? String(utmCampaign).trim()
        : null
      : existing.utm_campaign;
  const resolvedUtmContent =
    utmContent !== undefined
      ? utmContent
        ? String(utmContent).trim()
        : null
      : existing.utm_content;
  const resolvedUtmTerm =
    utmTerm !== undefined
      ? utmTerm
        ? String(utmTerm).trim()
        : null
      : existing.utm_term;

  if (utmSource !== undefined) updateData.utm_source = resolvedUtmSource;
  if (utmMedium !== undefined) updateData.utm_medium = resolvedUtmMedium;
  if (utmCampaign !== undefined) updateData.utm_campaign = resolvedUtmCampaign;
  if (utmContent !== undefined) updateData.utm_content = resolvedUtmContent;
  if (utmTerm !== undefined) updateData.utm_term = resolvedUtmTerm;
  if (captureGclid !== undefined) updateData.capture_gclid = Boolean(captureGclid);
  if (captureFbclid !== undefined) updateData.capture_fbclid = Boolean(captureFbclid);
  if (status === "ACTIVE" || status === "INACTIVE") {
    updateData.status = status;
  }

  // Recalcula tracking_url sempre que parâmetros ou modo mudarem
  updateData.tracking_url = computeFinalTrackingUrl({
    generationMode: resolvedMode,
    originalUrl: resolvedOriginalUrl,
    domainName: resolvedDomainName,
    trackingCode: existing.tracking_code,
    campaignDestinationUrl: resolvedCampaignUrl,
    utmSource: resolvedUtmSource,
    utmMedium: resolvedUtmMedium,
    utmCampaign: resolvedUtmCampaign,
    utmContent: resolvedUtmContent,
    utmTerm: resolvedUtmTerm,
    appOrigin,
  });

  return prisma.trackingLink.update({
    where: { id },
    data: updateData,
    include: {
      campaign: {
        select: {
          id: true,
          name: true,
          product_name: true,
          traffic_source: true,
          destination_url: true,
        },
      },
      domain: {
        select: { id: true, domain_name: true, status: true },
      },
      _count: {
        select: { clicks: true },
      },
    },
  });
}

export async function deleteTrackingLink({ id, userId }) {
  if (!id || !userId) {
    throw new Error("ID e userId são obrigatórios para excluir link.");
  }

  const existing = await prisma.trackingLink.findUnique({
    where: { id },
    select: { id: true, user_id: true },
  });

  if (!existing) {
    const err = new Error("Link de rastreamento não encontrado.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, existing.user_id);

  return prisma.trackingLink.delete({
    where: { id },
  });
}
