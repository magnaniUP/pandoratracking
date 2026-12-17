import prisma from "@/lib/prisma";
import { hashIp } from "@/lib/crypto";

/**
 * Operações de Banco de Dados: Cliques (Clicks)
 * Isolamento obrigatório por user_id em consultas privadas.
 */

export async function getClicks({
  userId,
  campaign_id,
  gclid,
  utm_source,
  start_date,
  end_date,
  limit = 50,
  offset = 0,
} = {}) {
  if (!userId) {
    throw new Error("userId é obrigatório para listar cliques.");
  }

  const where = { user_id: userId };

  if (campaign_id) where.campaign_id = campaign_id;
  if (gclid) where.gclid = gclid;
  if (utm_source) where.utm_source = utm_source;

  if (start_date || end_date) {
    where.clicked_at = {};
    if (start_date) where.clicked_at.gte = new Date(start_date);
    if (end_date) where.clicked_at.lte = new Date(end_date);
  }

  const [clicks, total] = await Promise.all([
    prisma.click.findMany({
      where,
      orderBy: { clicked_at: "desc" },
      take: limit,
      skip: offset,
      include: {
        campaign: {
          select: { id: true, name: true, product_name: true },
        },
      },
    }),
    prisma.click.count({ where }),
  ]);

  return { clicks, total };
}

export async function getClickByClickId(click_id, userId) {
  if (!click_id || !userId) return null;

  return prisma.click.findFirst({
    where: { click_id, user_id: userId },
    include: {
      campaign: true,
      tracking_link: true,
    },
  });
}

function sanitizeField(value, maxLength) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

export async function createClick(data) {
  const {
    user_id,
    campaign_id,
    tracking_link_id,
    click_id,
    gclid,
    gbraid,
    wbraid,
    fbclid,
    utm_source,
    utm_medium,
    utm_campaign,
    utm_content,
    utm_term,
    visitor_id,
    ip_address,
    user_agent,
    referrer,
    country,
  } = data;

  if (!campaign_id || !click_id) {
    throw new Error("Campos obrigatórios ausentes para registro de clique.");
  }

  let ownerId = user_id || null;
  if (!ownerId) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaign_id },
      select: { user_id: true },
    });
    ownerId = campaign?.user_id || null;
  }

  const clickPayload = {
    user_id: ownerId,
    campaign_id,
    tracking_link_id: tracking_link_id || null,
    click_id: sanitizeField(click_id, 100),
    gclid: sanitizeField(gclid, 255),
    gbraid: sanitizeField(gbraid, 255),
    wbraid: sanitizeField(wbraid, 255),
    fbclid: sanitizeField(fbclid, 255),
    utm_source: sanitizeField(utm_source, 100),
    utm_medium: sanitizeField(utm_medium, 100),
    utm_campaign: sanitizeField(utm_campaign, 100),
    utm_content: sanitizeField(utm_content, 100),
    utm_term: sanitizeField(utm_term, 100),
    visitor_id: sanitizeField(visitor_id, 100),
    ip_address: sanitizeField(ip_address, 45),
    ip_hash: ip_address ? sanitizeField(hashIp(ip_address), 128) : null,
    user_agent: sanitizeField(user_agent, 1000),
    referrer: sanitizeField(referrer, 1000),
    country: sanitizeField(country, 100),
  };

  try {
    return await prisma.click.create({ data: clickPayload });
  } catch (err) {
    // Fallback caso colunas opcionais (country / ip_address) ainda não tenham sido migradas no banco
    const msg = String(err?.message || "").toLowerCase();
    if (err?.code === "P2022" || msg.includes("country") || msg.includes("ip_address")) {
      const fallbackPayload = { ...clickPayload };
      if (msg.includes("country") || err?.code === "P2022") {
        delete fallbackPayload.country;
      }
      if (msg.includes("ip_address") || err?.code === "P2022") {
        delete fallbackPayload.ip_address;
      }
      return prisma.click.create({ data: fallbackPayload });
    }
    throw err;
  }
}

export async function getClicksCount({ userId, campaign_id, start_date, end_date } = {}) {
  if (!userId) {
    throw new Error("userId é obrigatório para contar cliques.");
  }

  const where = { user_id: userId };
  if (campaign_id) where.campaign_id = campaign_id;

  if (start_date || end_date) {
    where.clicked_at = {};
    if (start_date) where.clicked_at.gte = new Date(start_date);
    if (end_date) where.clicked_at.lte = new Date(end_date);
  }

  return prisma.click.count({ where });
}
