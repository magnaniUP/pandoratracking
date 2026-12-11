import prisma from "@/lib/prisma";

const DEFAULT_SETTINGS = {
  system_name: "Pandoratracking",
  admin_name: "Administrador",
  language: "pt-BR",
  timezone: "America/Sao_Paulo",
  default_currency: "USD",
  date_format: "DD/MM/YYYY",
  compact_tables: false,
  auto_refresh_seconds: 60,
  default_utm_source: "",
  default_utm_medium: "",
  default_click_id_param: "click_id",
  default_subid_param: "subid",
  default_presell_reference_seconds: 60,
  capture_scroll_events: true,
  capture_time_events: true,
  capture_cta_events: true,
  visitor_id_cookie_days: 30,
  require_consent_banner: false,
  anonymize_ip: true,
  anonymize_user_agent: false,
  clicks_retention_days: 180,
  presell_retention_days: 90,
  logs_retention_days: 90,
};

export async function getOrCreateSystemSettings(userId) {
  if (!userId) throw new Error("userId é obrigatório.");

  let settings = await prisma.systemSetting.findUnique({
    where: { user_id: userId },
  });

  if (!settings) {
    settings = await prisma.systemSetting.create({
      data: {
        user_id: userId,
        ...DEFAULT_SETTINGS,
      },
    });
  }

  return settings;
}

export async function updateSystemSettings(userId, input = {}) {
  if (!userId) throw new Error("userId é obrigatório.");

  await getOrCreateSystemSettings(userId);

  const clampInt = (val, min, max, fallback) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };

  const data = {
    system_name: String(input.system_name || "Pandoratracking").trim().slice(0, 100),
    admin_name: String(input.admin_name || "Administrador").trim().slice(0, 150),
    language: String(input.language || "pt-BR").trim().slice(0, 20),
    timezone: String(input.timezone || "America/Sao_Paulo").trim().slice(0, 100),
    default_currency: String(input.default_currency || "USD").trim().toUpperCase().slice(0, 10),
    date_format: String(input.date_format || "DD/MM/YYYY").trim().slice(0, 30),
    compact_tables: Boolean(input.compact_tables),
    auto_refresh_seconds: clampInt(input.auto_refresh_seconds, 15, 3600, 60),
    default_utm_source: input.default_utm_source ? String(input.default_utm_source).trim().slice(0, 100) : null,
    default_utm_medium: input.default_utm_medium ? String(input.default_utm_medium).trim().slice(0, 100) : null,
    default_click_id_param: String(input.default_click_id_param || "click_id").trim().slice(0, 50),
    default_subid_param: String(input.default_subid_param || "subid").trim().slice(0, 50),
    default_presell_reference_seconds: clampInt(input.default_presell_reference_seconds, 5, 3600, 60),
    capture_scroll_events: Boolean(input.capture_scroll_events),
    capture_time_events: Boolean(input.capture_time_events),
    capture_cta_events: Boolean(input.capture_cta_events),
    visitor_id_cookie_days: clampInt(input.visitor_id_cookie_days, 1, 365, 30),
    require_consent_banner: Boolean(input.require_consent_banner),
    anonymize_ip: Boolean(input.anonymize_ip),
    anonymize_user_agent: Boolean(input.anonymize_user_agent),
    clicks_retention_days: clampInt(input.clicks_retention_days, 7, 3650, 180),
    presell_retention_days: clampInt(input.presell_retention_days, 7, 3650, 90),
    logs_retention_days: clampInt(input.logs_retention_days, 7, 3650, 90),
  };

  return prisma.systemSetting.update({
    where: { user_id: userId },
    data,
  });
}

export async function getSettingsOverview(userId) {
  const [settings, googleConn, telegramConn, postbacksCount, recentNotifications] =
    await Promise.all([
      getOrCreateSystemSettings(userId),
      prisma.googleConnection.findFirst({
        where: { user_id: userId },
        select: {
          connection_status: true,
          last_verified_at: true,
          customer_id: true,
        },
      }),
      prisma.telegramConnection.findFirst({
        where: { user_id: userId },
        select: {
          connection_status: true,
          last_verified_at: true,
          bot_username: true,
          notifications_enabled: true,
          notify_approved: true,
          notify_pending: true,
          notify_refunded: true,
        },
      }),
      prisma.postback.count({ where: { user_id: userId, status: "ACTIVE" } }),
      prisma.notificationLog.findMany({
        where: { user_id: userId },
        orderBy: { created_at: "desc" },
        take: 10,
        select: {
          id: true,
          event_type: true,
          notification_status: true,
          response_message: true,
          created_at: true,
        },
      }),
    ]);

  return {
    settings,
    integrations: {
      googleAds: googleConn || { connection_status: "DISCONNECTED", last_verified_at: null },
      telegram: telegramConn || { connection_status: "DISCONNECTED", last_verified_at: null },
      activePostbacksCount: postbacksCount,
    },
    recentNotifications,
  };
}

/**
 * Executa limpeza de registros expirados conforme política de retenção configurada.
 * Projetado para execução sob demanda ou via cron serverless (ex.: Vercel Cron).
 */
export async function runRetentionCleanup(userId) {
  if (!userId) throw new Error("userId é obrigatório.");
  const settings = await getOrCreateSystemSettings(userId);

  const now = Date.now();
  const clicksCutoff = new Date(now - settings.clicks_retention_days * 86400 * 1000);
  const presellCutoff = new Date(now - settings.presell_retention_days * 86400 * 1000);
  const logsCutoff = new Date(now - settings.logs_retention_days * 86400 * 1000);

  // Remove cliques antigos que não possuem vendas vinculadas (preserva atribuição de vendas)
  const [deletedPresells, deletedPostbackLogs, deletedAuditLogs, deletedClicks] =
    await Promise.all([
      prisma.presellEvent.deleteMany({
        where: { user_id: userId, created_at: { lt: presellCutoff } },
      }),
      prisma.postbackLog.deleteMany({
        where: { user_id: userId, created_at: { lt: logsCutoff } },
      }),
      prisma.auditLog.deleteMany({
        where: { user_id: userId, created_at: { lt: logsCutoff } },
      }),
      prisma.click.deleteMany({
        where: {
          user_id: userId,
          clicked_at: { lt: clicksCutoff },
          sales: { none: {} },
        },
      }),
    ]);

  await prisma.systemSetting.update({
    where: { user_id: userId },
    data: { last_cleanup_at: new Date() },
  });

  return {
    deletedClicks: deletedClicks.count,
    deletedPresellEvents: deletedPresells.count,
    deletedPostbackLogs: deletedPostbackLogs.count,
    deletedAuditLogs: deletedAuditLogs.count,
    executedAt: new Date().toISOString(),
  };
}

/**
 * Gera backup JSON seguro das configurações e metadados (SEM segredos/tokens).
 */
export async function buildSafeBackupJson(userId) {
  if (!userId) throw new Error("userId é obrigatório.");

  const [settings, campaigns, trackingLinks, postbacks, investments] = await Promise.all([
    getOrCreateSystemSettings(userId),
    prisma.campaign.findMany({ where: { user_id: userId } }),
    prisma.trackingLink.findMany({ where: { user_id: userId } }),
    prisma.postback.findMany({
      where: { user_id: userId },
      select: {
        id: true,
        campaign_id: true,
        affiliate_platform_id: true,
        name: true,
        postback_url: true,
        click_id_param: true,
        parameter_mapping: true,
        status: true,
        created_at: true,
      },
    }),
    prisma.adInvestment.findMany({ where: { user_id: userId } }),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    version: "1.0",
    note: "Backup lógico seguro — credenciais criptografadas e tokens secretos são omitidos por segurança.",
    settings,
    campaigns,
    trackingLinks,
    postbacks,
    investments,
  };
}
