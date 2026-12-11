import prisma from "@/lib/prisma";
import { assertResourceOwnership } from "@/lib/auth/session";
import { validateDestinationUrl } from "@/lib/tracking/validators";

const ALLOWED_STATUSES = new Set(["ACTIVE", "PAUSED", "ARCHIVED"]);
const ALLOWED_SORT_FIELDS = {
  created_at: "created_at",
  name: "name",
};

/**
 * Operações de Banco de Dados: Campanhas (Campaigns)
 * Isolamento obrigatório por user_id.
 */

export async function getCampaigns({
  userId,
  status,
  traffic_source,
  search,
  sortBy = "created_at",
  sortOrder = "desc",
  limit = 100,
  offset = 0,
} = {}) {
  if (!userId) {
    throw new Error("userId é obrigatório para listar campanhas.");
  }

  const where = { user_id: userId };

  if (status && status !== "TODAS" && status !== "ALL") {
    where.status = status;
  }

  if (traffic_source && traffic_source !== "TODAS" && traffic_source !== "ALL") {
    where.traffic_source = traffic_source;
  }

  if (search && search.trim()) {
    const term = search.trim();
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { product_name: { contains: term, mode: "insensitive" } },
    ];
  }

  const safeSortField = ALLOWED_SORT_FIELDS[sortBy] || "created_at";
  const safeSortOrder = sortOrder === "asc" ? "asc" : "desc";

  const [campaigns, total] = await Promise.all([
    prisma.campaign.findMany({
      where,
      orderBy: { [safeSortField]: safeSortOrder },
      take: limit,
      skip: offset,
      include: {
        affiliate_platform: {
          select: { id: true, name: true, slug: true },
        },
        _count: {
          select: {
            clicks: true,
            sales: true,
            tracking_links: true,
          },
        },
      },
    }),
    prisma.campaign.count({ where }),
  ]);

  return { campaigns, total };
}

export async function getCampaignById(id, userId) {
  if (!id || !userId) return null;

  return prisma.campaign.findFirst({
    where: { id, user_id: userId },
    include: {
      affiliate_platform: {
        select: { id: true, name: true, slug: true },
      },
      _count: {
        select: {
          clicks: true,
          sales: true,
          tracking_links: true,
          presell_events: true,
          postbacks: true,
        },
      },
    },
  });
}

export async function createCampaign(data, userId) {
  if (!userId) {
    throw new Error("userId é obrigatório para criar campanha.");
  }

  const {
    name,
    product_name = "",
    affiliate_platform_id,
    traffic_source,
    destination_url,
    status = "ACTIVE",
  } = data;

  if (!name || !String(name).trim()) {
    const err = new Error("O nome da campanha é obrigatório.");
    err.statusCode = 400;
    throw err;
  }

  const urlCheck = validateDestinationUrl(destination_url);
  if (!urlCheck.valid) {
    const err = new Error(urlCheck.error);
    err.statusCode = 400;
    throw err;
  }

  const normalizedSource = traffic_source
    ? String(traffic_source).trim()
    : "Google Ads";
  const normalizedStatus = ALLOWED_STATUSES.has(status) ? status : "ACTIVE";

  return prisma.campaign.create({
    data: {
      user_id: userId,
      name: String(name).trim(),
      product_name: product_name ? String(product_name).trim() : "",
      affiliate_platform_id: affiliate_platform_id || null,
      traffic_source: normalizedSource,
      destination_url: urlCheck.url,
      status: normalizedStatus,
    },
    include: {
      affiliate_platform: {
        select: { id: true, name: true, slug: true },
      },
      _count: {
        select: {
          clicks: true,
          sales: true,
          tracking_links: true,
        },
      },
    },
  });
}

export async function updateCampaign(id, data, userId) {
  if (!id) {
    const err = new Error("ID da campanha não informado.");
    err.statusCode = 400;
    throw err;
  }
  if (!userId) {
    const err = new Error("userId é obrigatório para atualizar campanha.");
    err.statusCode = 401;
    throw err;
  }

  const existing = await prisma.campaign.findUnique({
    where: { id },
    select: { id: true, user_id: true },
  });
  if (!existing) {
    const err = new Error("Campanha não encontrada.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, existing.user_id);

  const updateData = {};

  if (data.name !== undefined) {
    if (!String(data.name).trim()) {
      const err = new Error("O nome da campanha é obrigatório.");
      err.statusCode = 400;
      throw err;
    }
    updateData.name = String(data.name).trim();
  }

  if (data.product_name !== undefined) {
    updateData.product_name = data.product_name
      ? String(data.product_name).trim()
      : "";
  }

  if (data.affiliate_platform_id !== undefined) {
    updateData.affiliate_platform_id = data.affiliate_platform_id || null;
  }

  if (data.traffic_source !== undefined) {
    updateData.traffic_source = String(data.traffic_source).trim() || "Outro";
  }

  if (data.destination_url !== undefined) {
    const urlCheck = validateDestinationUrl(data.destination_url);
    if (!urlCheck.valid) {
      const err = new Error(urlCheck.error);
      err.statusCode = 400;
      throw err;
    }
    updateData.destination_url = urlCheck.url;
  }

  if (data.status !== undefined) {
    if (!ALLOWED_STATUSES.has(data.status)) {
      const err = new Error("Status inválido.");
      err.statusCode = 400;
      throw err;
    }
    updateData.status = data.status;
  }

  return prisma.campaign.update({
    where: { id },
    data: updateData,
    include: {
      affiliate_platform: {
        select: { id: true, name: true, slug: true },
      },
      _count: {
        select: {
          clicks: true,
          sales: true,
          tracking_links: true,
        },
      },
    },
  });
}

export async function deleteCampaign(id, userId) {
  if (!id) {
    const err = new Error("ID da campanha não informado.");
    err.statusCode = 400;
    throw err;
  }
  if (!userId) {
    const err = new Error("userId é obrigatório para excluir campanha.");
    err.statusCode = 401;
    throw err;
  }

  const existing = await prisma.campaign.findUnique({
    where: { id },
    select: { id: true, user_id: true },
  });
  if (!existing) {
    const err = new Error("Campanha não encontrada.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, existing.user_id);

  return prisma.campaign.delete({
    where: { id },
  });
}
