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

  return prisma.click.create({
    data: {
      user_id: ownerId,
      campaign_id,
      tracking_link_id: tracking_link_id || null,
      click_id: String(click_id).trim(),
      gclid: gclid ? String(gclid).trim() : null,
      gbraid: gbraid ? String(gbraid).trim() : null,
      wbraid: wbraid ? String(wbraid).trim() : null,
      fbclid: fbclid ? String(fbclid).trim() : null,
      utm_source: utm_source ? String(utm_source).trim() : null,
      utm_medium: utm_medium ? String(utm_medium).trim() : null,
      utm_campaign: utm_campaign ? String(utm_campaign).trim() : null,
      utm_content: utm_content ? String(utm_content).trim() : null,
      utm_term: utm_term ? String(utm_term).trim() : null,
      visitor_id: visitor_id ? String(visitor_id).trim() : null,
      ip_hash: ip_address ? hashIp(ip_address) : null,
      user_agent: user_agent ? String(user_agent).substring(0, 1000) : null,
      referrer: referrer ? String(referrer).substring(0, 1000) : null,
      country: country ? String(country).trim().slice(0, 100) : null,
    },
  });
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
