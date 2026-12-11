import crypto from "crypto";
import prisma from "@/lib/prisma";
import { resolveAppBaseUrl } from "@/lib/url";
import { assertResourceOwnership } from "@/lib/auth/session";
import { decrypt, encrypt } from "@/lib/crypto";
import { dispatchTelegramNotificationForSale } from "@/lib/db/telegram";
import { processGoogleAdsConversionForSale } from "@/lib/db/googleAds";
import {
  getPlatformMacroTemplate,
  parsePlatformPostback,
} from "@/lib/postbacks/adapters";

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function safeCompareHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function sanitizePayloadForLog(payload) {
  const clone = { ...(payload || {}) };
  for (const sensitive of [
    "token",
    "secret",
    "secret_key",
    "passphrase",
    "password",
    "api_key",
  ]) {
    if (clone[sensitive] !== undefined) {
      clone[sensitive] = "***REDACTED***";
    }
  }
  return JSON.stringify(clone).slice(0, 4000);
}

export async function getPostbacksOverview({
  userId,
  platformId,
  campaignId,
  processingStatus,
  startDate,
  endDate,
} = {}) {
  if (!userId) {
    throw new Error("userId é obrigatório.");
  }

  const logWhere = {
    user_id: userId,
    ...(platformId && platformId !== "TODAS" && { affiliate_platform_id: platformId }),
    ...(campaignId && campaignId !== "TODAS" && { campaign_id: campaignId }),
    ...(processingStatus && processingStatus !== "TODOS" && { processing_status: processingStatus }),
    ...(startDate || endDate
      ? {
          created_at: {
            ...(startDate && { gte: startDate }),
            ...(endDate && { lte: endDate }),
          },
        }
      : {}),
  };

  const [postbacks, logs, logsCountByPlatform, salesCountByPlatform, lastActivityByPlatform] =
    await Promise.all([
      prisma.postback.findMany({
        where: { user_id: userId },
        orderBy: { created_at: "desc" },
        select: {
          id: true,
          name: true,
          campaign_id: true,
          affiliate_platform_id: true,
          postback_url: true,
          secret_token_preview: true,
          click_id_param: true,
          parameter_mapping: true,
          status: true,
          created_at: true,
          updated_at: true,
          campaign: { select: { id: true, name: true } },
          affiliate_platform: {
            select: { id: true, name: true, slug: true, adapter_verified: true },
          },
          _count: { select: { postback_logs: true } },
        },
      }),
      prisma.postbackLog.findMany({
        where: logWhere,
        orderBy: { created_at: "desc" },
        take: 100,
        include: {
          affiliate_platform: { select: { id: true, name: true, slug: true } },
          postback: { select: { id: true, name: true } },
          sale: {
            select: {
              id: true,
              attribution_status: true,
              attribution_reason: true,
              campaign: { select: { id: true, name: true } },
            },
          },
        },
      }),
      prisma.postbackLog.groupBy({
        by: ["affiliate_platform_id"],
        where: { user_id: userId },
        _count: { id: true },
      }),
      prisma.sale.groupBy({
        by: ["affiliate_platform_id"],
        where: { user_id: userId },
        _count: { id: true },
      }),
      prisma.postbackLog.groupBy({
        by: ["affiliate_platform_id"],
        where: { user_id: userId },
        _max: { created_at: true },
      }),
    ]);

  const logsMap = new Map(
    logsCountByPlatform.map((x) => [x.affiliate_platform_id, x._count.id || 0])
  );
  const salesMap = new Map(
    salesCountByPlatform.map((x) => [x.affiliate_platform_id, x._count.id || 0])
  );
  const lastMap = new Map(
    lastActivityByPlatform.map((x) => [x.affiliate_platform_id, x._max.created_at])
  );

  return {
    postbacks,
    logs,
    platformStats: { logsMap, salesMap, lastMap },
  };
}

export async function createPostbackConfig({
  userId,
  name,
  campaignId,
  affiliatePlatformId,
  clickIdParam = "click_id",
  parameterMapping = null,
  platformSecret = null,
  appOrigin,
}) {
  if (!userId) throw new Error("userId é obrigatório.");
  if (!affiliatePlatformId) {
    const err = new Error("Selecione a plataforma de afiliados.");
    err.statusCode = 400;
    throw err;
  }

  const platform = await prisma.affiliatePlatform.findUnique({
    where: { id: affiliatePlatformId },
  });
  if (!platform) {
    const err = new Error("Plataforma não encontrada.");
    err.statusCode = 404;
    throw err;
  }

  if (campaignId) {
    const camp = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: { id: true, user_id: true },
    });
    if (!camp) {
      const err = new Error("Campanha não encontrada.");
      err.statusCode = 404;
      throw err;
    }
    assertResourceOwnership(userId, camp.user_id);
  }

  const id = crypto.randomBytes(7).toString("base64url");
  const rawToken = crypto.randomBytes(7).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const tokenPreview = `${rawToken.slice(0, 3)}...${rawToken.slice(-3)}`;

  const baseOrigin = resolveAppBaseUrl(appOrigin);

  const macroSuffix = getPlatformMacroTemplate(
    platform.slug,
    clickIdParam,
    parameterMapping
  );
  // URL compacta (/p/[id]?t=...) para respeitar o limite de 255 caracteres das redes
  const maskedUrl = `${baseOrigin}/p/${id}?t=***${macroSuffix}`;
  const oneTimeFullUrl = `${baseOrigin}/p/${id}?t=${rawToken}${macroSuffix}`;

  const created = await prisma.postback.create({
    data: {
      id,
      user_id: userId,
      campaign_id: campaignId || null,
      affiliate_platform_id: platform.id,
      name: name ? String(name).trim() : `${platform.name} Postback`,
      postback_url: maskedUrl,
      secret_token_hash: tokenHash,
      secret_token_preview: tokenPreview,
      encrypted_platform_secret: platformSecret ? encrypt(String(platformSecret).trim()) : null,
      click_id_param: clickIdParam || "click_id",
      parameter_mapping: parameterMapping ? JSON.stringify(parameterMapping) : null,
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      campaign_id: true,
      affiliate_platform_id: true,
      postback_url: true,
      secret_token_preview: true,
      click_id_param: true,
      parameter_mapping: true,
      status: true,
      created_at: true,
      campaign: { select: { id: true, name: true } },
      affiliate_platform: {
        select: { id: true, name: true, slug: true, adapter_verified: true },
      },
    },
  });

  return { postback: created, oneTimeFullUrl };
}

export async function updatePostbackConfig({
  id,
  userId,
  name,
  campaignId,
  clickIdParam,
  parameterMapping,
  platformSecret,
  status,
}) {
  const existing = await prisma.postback.findUnique({
    where: { id },
    select: { id: true, user_id: true },
  });
  if (!existing) {
    const err = new Error("Configuração de postback não encontrada.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, existing.user_id);

  if (campaignId) {
    const camp = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: { id: true, user_id: true },
    });
    if (!camp) {
      const err = new Error("Campanha não encontrada.");
      err.statusCode = 404;
      throw err;
    }
    assertResourceOwnership(userId, camp.user_id);
  }

  return prisma.postback.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: String(name).trim() }),
      ...(campaignId !== undefined && { campaign_id: campaignId || null }),
      ...(clickIdParam !== undefined && { click_id_param: clickIdParam }),
      ...(parameterMapping !== undefined && {
        parameter_mapping: parameterMapping ? JSON.stringify(parameterMapping) : null,
      }),
      ...(platformSecret && { encrypted_platform_secret: encrypt(String(platformSecret).trim()) }),
      ...(status === "ACTIVE" || status === "INACTIVE" ? { status } : {}),
    },
    select: {
      id: true,
      name: true,
      campaign_id: true,
      affiliate_platform_id: true,
      postback_url: true,
      secret_token_preview: true,
      click_id_param: true,
      parameter_mapping: true,
      status: true,
      created_at: true,
    },
  });
}

export async function deletePostbackConfig({ id, userId }) {
  const existing = await prisma.postback.findUnique({
    where: { id },
    select: { id: true, user_id: true },
  });
  if (!existing) {
    const err = new Error("Configuração de postback não encontrada.");
    err.statusCode = 404;
    throw err;
  }
  assertResourceOwnership(userId, existing.user_id);

  return prisma.postback.delete({ where: { id } });
}

/**
 * Fluxo completo de recebimento e processamento de postback (GET/POST).
 */
export async function processIncomingPostback({
  postbackId,
  token,
  httpMethod,
  payload,
}) {
  const postback = await prisma.postback.findUnique({
    where: { id: postbackId },
    include: {
      affiliate_platform: true,
    },
  });

  if (!postback || postback.status !== "ACTIVE") {
    return {
      httpStatus: 404,
      ok: false,
      error: "Configuração de postback não encontrada ou inativa.",
    };
  }

  const sanitized = sanitizePayloadForLog(payload);

  // 1. Validação do token secreto na URL
  const tokenValid =
    token && postback.secret_token_hash
      ? safeCompareHex(hashToken(token), postback.secret_token_hash)
      : false;

  if (!tokenValid) {
    await prisma.postbackLog.create({
      data: {
        user_id: postback.user_id,
        postback_id: postback.id,
        affiliate_platform_id: postback.affiliate_platform_id,
        campaign_id: postback.campaign_id,
        http_method: httpMethod,
        request_signature_valid: false,
        processing_status: "AUTH_FAILED",
        error_message: "Token de autenticação inválido ou ausente.",
        sanitized_payload: sanitized,
      },
    });
    return { httpStatus: 401, ok: false, error: "Não autorizado." };
  }

  // 2. Descriptografa segredo da plataforma (ClickBank Secret / Digistore SHA512), se existir
  let platformSecret = null;
  if (postback.encrypted_platform_secret) {
    try {
      platformSecret = decrypt(postback.encrypted_platform_secret);
    } catch {
      platformSecret = null;
    }
  }

  let customMapping = {};
  if (postback.parameter_mapping) {
    try {
      customMapping = JSON.parse(postback.parameter_mapping);
    } catch {}
  }

  // 3. Interpreta o payload pelo adaptador da plataforma
  const parsed = parsePlatformPostback({
    slug: postback.affiliate_platform.slug,
    payload,
    platformSecret,
    clickIdParam: postback.click_id_param,
    customMapping,
  });

  if (!parsed.ok) {
    await prisma.postbackLog.create({
      data: {
        user_id: postback.user_id,
        postback_id: postback.id,
        affiliate_platform_id: postback.affiliate_platform_id,
        campaign_id: postback.campaign_id,
        http_method: httpMethod,
        request_signature_valid: parsed.signatureValid,
        processing_status: parsed.signatureValid === false && parsed.error?.includes("Assinatura")
          ? "AUTH_FAILED"
          : "INVALID_PAYLOAD",
        error_message: parsed.error,
        sanitized_payload: sanitized,
      },
    });
    return {
      httpStatus: parsed.error?.includes("Assinatura") ? 401 : 400,
      ok: false,
      error: parsed.error,
    };
  }

  const norm = parsed.normalized;

  // Sanitiza macros literais não substituídas (ex.: botões de teste de plataformas como {lead_guid})
  const isMacroPlaceholder = (val) =>
    typeof val === "string" && /^(\{[^}]+\}|\[[^\]]+\])$/.test(val.trim());

  if (isMacroPlaceholder(norm.transaction_id)) {
    norm.transaction_id = `teste-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`;
  }
  if (isMacroPlaceholder(norm.currency)) {
    norm.currency = "USD";
  }
  if (isMacroPlaceholder(norm.click_id)) {
    norm.click_id = null;
  }

  // 4. Localiza o clique estritamente por click_id (nunca por IP ou horário aproximado!)
  let matchedClick = null;
  if (norm.click_id) {
    matchedClick = await prisma.click.findFirst({
      where: {
        click_id: norm.click_id,
        user_id: postback.user_id,
      },
      select: {
        click_id: true,
        campaign_id: true,
      },
    });
  }

  const attributionStatus = matchedClick ? "ATTRIBUTED" : "UNATTRIBUTED";
  const attributionReason = matchedClick
    ? null
    : norm.click_id
    ? `Click ID "${norm.click_id}" não encontrado no banco para esta conta.`
    : "Nenhum identificador de clique (click_id / subid) recebido.";

  const resolvedCampaignId = matchedClick?.campaign_id || postback.campaign_id || null;

  // 5. Evita duplicidades via (affiliate_platform_id, transaction_id) e atualiza status se já existir
  const existingSale = await prisma.sale.findUnique({
    where: {
      unique_platform_transaction: {
        affiliate_platform_id: postback.affiliate_platform_id,
        transaction_id: norm.transaction_id,
      },
    },
  });

  let saleRecord;
  let processingStatus = matchedClick ? "SUCCESS" : "UNATTRIBUTED";

  if (existingSale) {
    // Proteção contra replay / atualização idempotente de status
    if (existingSale.sale_status === norm.sale_status) {
      processingStatus = "DUPLICATE_REPLAY";
      saleRecord = existingSale;
    } else {
      saleRecord = await prisma.sale.update({
        where: { id: existingSale.id },
        data: {
          sale_status: norm.sale_status,
          sale_amount: norm.sale_amount,
          commission_amount: norm.commission_amount,
          raw_payload: sanitized,
        },
      });
      await prisma.saleStatusHistory.create({
        data: {
          user_id: postback.user_id,
          sale_id: saleRecord.id,
          previous_status: existingSale.sale_status,
          new_status: norm.sale_status,
          source: "POSTBACK",
          note: `Atualizado via postback (${postback.affiliate_platform.name})`,
        },
      });
    }
  } else {
    saleRecord = await prisma.sale.create({
      data: {
        user_id: postback.user_id,
        campaign_id: resolvedCampaignId,
        click_id: matchedClick?.click_id || null,
        affiliate_platform_id: postback.affiliate_platform_id,
        transaction_id: norm.transaction_id,
        product_name: norm.product_name,
        sale_amount: norm.sale_amount,
        commission_amount: norm.commission_amount,
        currency: norm.currency,
        sale_status: norm.sale_status,
        attribution_status: attributionStatus,
        attribution_reason: attributionReason,
        sale_date: norm.sale_date,
        raw_payload: sanitized,
      },
    });

    await prisma.saleStatusHistory.create({
      data: {
        user_id: postback.user_id,
        sale_id: saleRecord.id,
        previous_status: null,
        new_status: norm.sale_status,
        source: "POSTBACK",
        note: attributionReason || "Venda registrada com atribuição confirmada.",
      },
    });
  }

  await prisma.postbackLog.create({
    data: {
      user_id: postback.user_id,
      postback_id: postback.id,
      affiliate_platform_id: postback.affiliate_platform_id,
      campaign_id: resolvedCampaignId,
      sale_id: saleRecord.id,
      http_method: httpMethod,
      request_signature_valid: parsed.signatureValid || tokenValid,
      processing_status: processingStatus,
      error_message: attributionReason,
      transaction_id: norm.transaction_id,
      click_id_received: norm.click_id,
      sale_amount: norm.sale_amount,
      currency: norm.currency,
      sale_status: norm.sale_status,
      sanitized_payload: sanitized,
    },
  });

  // Dispara notificação automática no Telegram (deduplicação por evento já garantida em dispatchTelegramNotificationForSale)
  if (postback.user_id) {
    try {
      await dispatchTelegramNotificationForSale({
        saleId: saleRecord.id,
        eventType: norm.sale_status,
        userId: postback.user_id,
      });
    } catch (telegramErr) {
      console.error("[Postback -> Telegram] Falha não-bloqueante:", telegramErr?.message);
    }

    if (processingStatus !== "DUPLICATE_REPLAY") {
      try {
        await processGoogleAdsConversionForSale({
          saleId: saleRecord.id,
          userId: postback.user_id,
        });
      } catch (gadsErr) {
        console.error("[Postback -> Google Ads] Falha não-bloqueante:", gadsErr?.message);
      }
    }
  }

  return {
    httpStatus: 200,
    ok: true,
    processing_status: processingStatus,
    attribution_status: attributionStatus,
    sale_id: saleRecord.id,
  };
}
