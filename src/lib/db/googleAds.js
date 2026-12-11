import crypto from "crypto";
import prisma from "@/lib/prisma";
import { decrypt, encrypt } from "@/lib/crypto";
import { assertResourceOwnership } from "@/lib/auth/session";
import {
  cleanCustomerId,
  fetchConversionActions,
  fetchGoogleAdsCustomer,
  formatGoogleAdsDateTime,
  refreshGoogleAccessToken,
  uploadClickConversions,
  uploadConversionAdjustments,
} from "@/lib/googleAds/client";

/**
 * Seleciona o identificador Google prioritário: GCLID > GBRAID > WBRAID.
 */
export function resolveGoogleClickIdentifier(click) {
  if (!click) return null;
  if (click.gclid && click.gclid.trim()) {
    return { type: "GCLID", field: "gclid", value: click.gclid.trim() };
  }
  if (click.gbraid && click.gbraid.trim()) {
    return { type: "GBRAID", field: "gbraid", value: click.gbraid.trim() };
  }
  if (click.wbraid && click.wbraid.trim()) {
    return { type: "WBRAID", field: "wbraid", value: click.wbraid.trim() };
  }
  return null;
}

function decryptCreds(encrypted) {
  if (!encrypted) return {};
  try {
    return JSON.parse(decrypt(encrypted));
  } catch {
    return {};
  }
}

export async function getGoogleAdsOverview({
  userId,
  campaignId,
  platformId,
  statusFilter,
  conversionActionId,
  startDate,
  endDate,
} = {}) {
  if (!userId) throw new Error("userId é obrigatório.");

  const logWhere = {
    user_id: userId,
    ...(campaignId && campaignId !== "TODAS" && { campaign_id: campaignId }),
    ...(statusFilter && statusFilter !== "TODOS" && { conversion_status: statusFilter }),
    ...(conversionActionId &&
      conversionActionId !== "TODAS" && {
        conversion_action_id: conversionActionId,
      }),
    ...(platformId &&
      platformId !== "TODAS" && {
        sale: { affiliate_platform_id: platformId },
      }),
    ...(startDate || endDate
      ? {
          created_at: {
            ...(startDate && { gte: startDate }),
            ...(endDate && { lte: endDate }),
          },
        }
      : {}),
  };

  const [connection, logs, totalSalesReceived, campaigns, platforms] =
    await Promise.all([
      prisma.googleConnection.findFirst({
        where: { user_id: userId },
        orderBy: { created_at: "desc" },
      }),
      prisma.conversionLog.findMany({
        where: logWhere,
        orderBy: { created_at: "desc" },
        take: 150,
        include: {
          sale: {
            select: {
              id: true,
              product_name: true,
              sale_amount: true,
              commission_amount: true,
              currency: true,
              sale_status: true,
              sale_date: true,
              transaction_id: true,
              affiliate_platform: { select: { id: true, name: true } },
              campaign: { select: { id: true, name: true } },
            },
          },
        },
      }),
      prisma.sale.count({
        where: {
          user_id: userId,
          ...(startDate || endDate
            ? {
                sale_date: {
                  ...(startDate && { gte: startDate }),
                  ...(endDate && { lte: endDate }),
                },
              }
            : {}),
        },
      }),
      prisma.campaign.findMany({
        where: { user_id: userId },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          google_conversion_action_id: true,
        },
      }),
      prisma.affiliatePlatform.findMany({
        where: { status: "ACTIVE" },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
    ]);

  const creds = decryptCreds(connection?.encrypted_credentials);

  // Nunca envia secrets (developer_token, client_secret, refresh_token) ao frontend
  const safeConnection = connection
    ? {
        id: connection.id,
        customer_id: connection.customer_id || "",
        login_customer_id: connection.login_customer_id || "",
        account_name: connection.account_name || null,
        conversion_action_id: connection.conversion_action_id || "",
        default_currency: connection.default_currency,
        timezone: connection.timezone,
        event_type: connection.event_type,
        send_statuses: connection.send_statuses,
        use_commission_value: connection.use_commission_value,
        connection_status: connection.connection_status,
        last_verified_at: connection.last_verified_at
          ? connection.last_verified_at.toISOString()
          : null,
        last_error: connection.last_error || null,
        has_developer_token: Boolean(creds.developer_token),
        has_client_id: Boolean(creds.client_id),
        has_client_secret: Boolean(creds.client_secret),
        has_refresh_token: Boolean(creds.refresh_token),
        has_feed_token: Boolean(connection.feed_token_hash),
        feed_token_preview: connection.feed_token_preview || null,
        feed_conversion_name: connection.feed_conversion_name || "",
        client_id_preview: creds.client_id
          ? `${creds.client_id.slice(0, 12)}...`
          : null,
      }
    : {
        id: null,
        customer_id: "",
        login_customer_id: "",
        account_name: null,
        conversion_action_id: "",
        default_currency: "USD",
        timezone: "America/Sao_Paulo",
        event_type: "PURCHASE",
        send_statuses: "APPROVED",
        use_commission_value: true,
        connection_status: "DISCONNECTED",
        last_verified_at: null,
        last_error: null,
        has_developer_token: false,
        has_client_id: false,
        has_client_secret: false,
        has_refresh_token: false,
        has_feed_token: false,
        feed_token_preview: null,
        feed_conversion_name: "",
        client_id_preview: null,
      };

  const sentLogs = logs.filter((l) => l.conversion_status === "SENT");
  const pendingLogs = logs.filter((l) =>
    ["PENDING", "SENDING", "AWAITING_CONFIG", "ADJUSTMENT_PENDING"].includes(
      l.conversion_status
    )
  );
  const failedLogs = logs.filter((l) => l.conversion_status === "FAILED");
  const unattributedLogs = logs.filter(
    (l) => l.conversion_status === "UNATTRIBUTED"
  );

  const totalSentValue = sentLogs.reduce(
    (sum, l) => sum + (Number(l.conversion_value) || 0),
    0
  );
  const attemptedCount = sentLogs.length + failedLogs.length;
  const successRate =
    attemptedCount > 0
      ? Math.round((sentLogs.length / attemptedCount) * 1000) / 10
      : 0;

  return {
    connection: safeConnection,
    stats: {
      totalSalesReceived,
      sentCount: sentLogs.length,
      pendingCount: pendingLogs.length,
      failedCount: failedLogs.length,
      unattributedCount: unattributedLogs.length,
      totalSentValue,
      successRate,
    },
    logs,
    campaigns,
    platforms,
  };
}

export async function saveGoogleAdsConfig({
  userId,
  customerId,
  loginCustomerId,
  conversionActionId,
  developerToken,
  clientId,
  clientSecret,
  refreshToken,
  defaultCurrency,
  timezone,
  eventType,
  sendStatuses,
  useCommissionValue,
}) {
  if (!userId) throw new Error("userId é obrigatório.");

  const existing = await prisma.googleConnection.findFirst({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
  });

  const existingCreds = decryptCreds(existing?.encrypted_credentials);
  const mergedCreds = {
    developer_token:
      developerToken && developerToken.trim()
        ? developerToken.trim()
        : existingCreds.developer_token || null,
    client_id:
      clientId && clientId.trim()
        ? clientId.trim()
        : existingCreds.client_id || null,
    client_secret:
      clientSecret && clientSecret.trim()
        ? clientSecret.trim()
        : existingCreds.client_secret || null,
    refresh_token:
      refreshToken && refreshToken.trim()
        ? refreshToken.trim()
        : existingCreds.refresh_token || null,
  };

  const cleanCust =
    customerId !== undefined
      ? cleanCustomerId(customerId)
      : existing?.customer_id || "";

  const hasAllRequired =
    Boolean(cleanCust) &&
    Boolean(mergedCreds.developer_token) &&
    Boolean(mergedCreds.client_id) &&
    Boolean(mergedCreds.client_secret);

  const nextStatus = !hasAllRequired
    ? "INCOMPLETE"
    : !mergedCreds.refresh_token
    ? "AWAITING_AUTH"
    : existing?.connection_status === "CONNECTED" &&
      !developerToken &&
      !clientId &&
      !clientSecret &&
      !refreshToken
    ? "CONNECTED"
    : "AWAITING_AUTH";

  const payload = {
    user_id: userId,
    customer_id: cleanCust || null,
    login_customer_id:
      loginCustomerId !== undefined
        ? cleanCustomerId(loginCustomerId) || null
        : existing?.login_customer_id || null,
    conversion_action_id:
      conversionActionId !== undefined
        ? String(conversionActionId || "").trim() || null
        : existing?.conversion_action_id || null,
    default_currency: defaultCurrency || existing?.default_currency || "USD",
    timezone: timezone || existing?.timezone || "America/Sao_Paulo",
    event_type: eventType || existing?.event_type || "PURCHASE",
    send_statuses: sendStatuses || existing?.send_statuses || "APPROVED",
    use_commission_value:
      useCommissionValue !== undefined
        ? Boolean(useCommissionValue)
        : existing?.use_commission_value ?? true,
    connection_status: nextStatus,
    encrypted_credentials: encrypt(JSON.stringify(mergedCreds)),
    last_error: null,
  };

  if (existing) {
    return prisma.googleConnection.update({
      where: { id: existing.id },
      data: payload,
      select: { id: true, connection_status: true, customer_id: true },
    });
  }

  return prisma.googleConnection.create({
    data: payload,
    select: { id: true, connection_status: true, customer_id: true },
  });
}

export async function disconnectGoogleAds({ userId }) {
  const existing = await prisma.googleConnection.findFirst({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
  });
  if (!existing) return { ok: true };

  await prisma.googleConnection.update({
    where: { id: existing.id },
    data: {
      encrypted_credentials: null,
      account_name: null,
      conversion_action_id: null,
      connection_status: "DISCONNECTED",
      last_error: null,
    },
  });
  return { ok: true };
}

export async function getValidGoogleAuthContext(userId) {
  const connection = await prisma.googleConnection.findFirst({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
  });

  if (!connection) {
    return {
      ok: false,
      code: "DISCONNECTED",
      message: "Conta Google Ads não configurada.",
    };
  }

  const creds = decryptCreds(connection.encrypted_credentials);
  if (
    !connection.customer_id ||
    !creds.developer_token ||
    !creds.client_id ||
    !creds.client_secret
  ) {
    return {
      ok: false,
      code: "INCOMPLETE",
      connection,
      message:
        "Configuração incompleta: informe Customer ID, Developer Token, Client ID e Client Secret.",
    };
  }

  if (!creds.refresh_token) {
    return {
      ok: false,
      code: "AWAITING_AUTH",
      connection,
      creds,
      message: "Aguardando autorização OAuth 2.0 (Refresh Token ausente).",
    };
  }

  const tokenRes = await refreshGoogleAccessToken({
    clientId: creds.client_id,
    clientSecret: creds.client_secret,
    refreshToken: creds.refresh_token,
  });

  if (!tokenRes.ok) {
    return {
      ok: false,
      code: tokenRes.code,
      connection,
      creds,
      retryable: tokenRes.retryable,
      message: tokenRes.message,
    };
  }

  return {
    ok: true,
    connection,
    creds,
    accessToken: tokenRes.accessToken,
  };
}

export async function validateAndFetchGoogleAdsAccount(userId) {
  const ctx = await getValidGoogleAuthContext(userId);
  if (!ctx.ok) {
    if (ctx.connection) {
      await prisma.googleConnection.update({
        where: { id: ctx.connection.id },
        data: {
          connection_status: ctx.code,
          last_verified_at: new Date(),
          last_error: ctx.message,
        },
      });
    }
    return ctx;
  }

  const { connection, creds, accessToken } = ctx;
  const now = new Date();

  const [customerRes, actionsRes] = await Promise.all([
    fetchGoogleAdsCustomer({
      accessToken,
      developerToken: creds.developer_token,
      customerId: connection.customer_id,
      loginCustomerId: connection.login_customer_id,
    }),
    fetchConversionActions({
      accessToken,
      developerToken: creds.developer_token,
      customerId: connection.customer_id,
      loginCustomerId: connection.login_customer_id,
    }),
  ]);

  if (!customerRes.ok) {
    await prisma.googleConnection.update({
      where: { id: connection.id },
      data: {
        connection_status: customerRes.code,
        last_verified_at: now,
        last_error: customerRes.message,
      },
    });
    return {
      ok: false,
      code: customerRes.code,
      message: customerRes.message,
    };
  }

  const customerRow = customerRes.data?.results?.[0]?.customer || {};
  const actions = (actionsRes.data?.results || []).map((r) => ({
    id: r.conversionAction?.id,
    resourceName: r.conversionAction?.resourceName,
    name: r.conversionAction?.name,
    type: r.conversionAction?.type,
    category: r.conversionAction?.category,
    status: r.conversionAction?.status,
  }));

  await prisma.googleConnection.update({
    where: { id: connection.id },
    data: {
      connection_status: "CONNECTED",
      account_name: customerRow.descriptiveName || `Conta ${connection.customer_id}`,
      last_verified_at: now,
      last_error: null,
    },
  });

  return {
    ok: true,
    account: {
      id: customerRow.id || connection.customer_id,
      name: customerRow.descriptiveName || `Conta ${connection.customer_id}`,
      currencyCode: customerRow.currencyCode,
      timeZone: customerRow.timeZone,
    },
    conversionActions: actions,
    verifiedAt: now.toISOString(),
  };
}

/**
 * Executa teste de envio em modo validateOnly=true sem registrar conversão real no Google Ads.
 */
export async function runGoogleAdsValidateOnlyTest({ userId, gclid }) {
  const ctx = await getValidGoogleAuthContext(userId);
  if (!ctx.ok) return ctx;

  const { connection, creds, accessToken } = ctx;
  if (!connection.conversion_action_id) {
    return {
      ok: false,
      code: "INCOMPLETE",
      message: "Selecione uma Ação de Conversão antes de executar o teste.",
    };
  }

  const cleanCust = cleanCustomerId(connection.customer_id);
  const testPayload = [
    {
      gclid: gclid || "EAIaIQobChMI_TEST_VALIDATE_ONLY",
      conversionAction: `customers/${cleanCust}/conversionActions/${connection.conversion_action_id}`,
      conversionDateTime: formatGoogleAdsDateTime(
        new Date(),
        connection.timezone || "America/Sao_Paulo"
      ),
      conversionValue: 1.0,
      currencyCode: connection.default_currency || "USD",
      orderId: `VALIDATE_ONLY_${Date.now()}`,
    },
  ];

  const result = await uploadClickConversions({
    accessToken,
    developerToken: creds.developer_token,
    customerId: connection.customer_id,
    loginCustomerId: connection.login_customer_id,
    conversions: testPayload,
    validateOnly: true,
  });

  if (!result.ok) {
    return {
      ok: false,
      code: result.code,
      message: result.message,
      raw: result.raw,
    };
  }

  return {
    ok: true,
    message:
      "Validação oficial (validateOnly=true) aceita pela Google Ads API sem gravar conversão real.",
    raw: result.data,
  };
}

/**
 * Processa envio ou retração de conversão offline para uma venda real.
 * Nunca lança exceção que impeça o registro da venda no Postback.
 */
export async function processGoogleAdsConversionForSale({
  saleId,
  userId,
}) {
  if (!saleId || !userId) return { skipped: true };

  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    include: {
      click: true,
      campaign: {
        select: { id: true, name: true, google_conversion_action_id: true },
      },
    },
  });

  if (!sale) return { skipped: true };
  assertResourceOwnership(userId, sale.user_id);

  // 1. Caso de Reembolso ou Cancelamento -> Ajuste RETRACTION (nunca como nova venda!)
  if (sale.sale_status === "REFUNDED" || sale.sale_status === "CANCELLED") {
    const originalConversion = await prisma.conversionLog.findUnique({
      where: {
        unique_sale_google_conversion: {
          sale_id: sale.id,
          adjustment_type: "NONE",
        },
      },
    });

    if (!originalConversion || originalConversion.conversion_status !== "SENT") {
      await prisma.conversionLog.upsert({
        where: {
          unique_sale_google_conversion: {
            sale_id: sale.id,
            adjustment_type: "RETRACTION",
          },
        },
        update: {},
        create: {
          user_id: userId,
          sale_id: sale.id,
          campaign_id: sale.campaign_id,
          click_id: sale.click_id,
          order_id: sale.transaction_id,
          conversion_status: "ADJUSTMENT_PENDING",
          adjustment_type: "RETRACTION",
          adjustment_status: "PENDING",
          response_message:
            "Ajuste pendente: a conversão original ainda não foi enviada ao Google Ads.",
        },
      });
      return { ok: false, status: "ADJUSTMENT_PENDING" };
    }

    const existingRetraction = await prisma.conversionLog.findUnique({
      where: {
        unique_sale_google_conversion: {
          sale_id: sale.id,
          adjustment_type: "RETRACTION",
        },
      },
    });

    if (existingRetraction && existingRetraction.conversion_status === "RETRACTED") {
      return { skipped: true, deduplicated: true };
    }

    const ctx = await getValidGoogleAuthContext(userId);
    if (!ctx.ok) {
      await prisma.conversionLog.upsert({
        where: {
          unique_sale_google_conversion: {
            sale_id: sale.id,
            adjustment_type: "RETRACTION",
          },
        },
        update: {
          conversion_status: "ADJUSTMENT_PENDING",
          response_message: ctx.message,
        },
        create: {
          user_id: userId,
          sale_id: sale.id,
          campaign_id: sale.campaign_id,
          click_id: sale.click_id,
          conversion_action_id: originalConversion.conversion_action_id,
          order_id: originalConversion.order_id,
          conversion_status: "ADJUSTMENT_PENDING",
          adjustment_type: "RETRACTION",
          adjustment_status: "PENDING",
          response_message: ctx.message,
        },
      });
      return { ok: false, status: "ADJUSTMENT_PENDING" };
    }

    const { connection, creds, accessToken } = ctx;
    const cleanCust = cleanCustomerId(connection.customer_id);
    const adjustmentDateTime = formatGoogleAdsDateTime(
      new Date(),
      connection.timezone || "America/Sao_Paulo"
    );

    const adjLog =
      existingRetraction ||
      (await prisma.conversionLog.create({
        data: {
          user_id: userId,
          sale_id: sale.id,
          campaign_id: sale.campaign_id,
          click_id: sale.click_id,
          conversion_action_id: originalConversion.conversion_action_id,
          order_id: originalConversion.order_id,
          conversion_status: "SENDING",
          adjustment_type: "RETRACTION",
          adjustment_status: "PENDING",
          attempts: 0,
        },
      }));

    const adjRes = await uploadConversionAdjustments({
      accessToken,
      developerToken: creds.developer_token,
      customerId: connection.customer_id,
      loginCustomerId: connection.login_customer_id,
      conversionAdjustments: [
        {
          orderId: originalConversion.order_id || sale.transaction_id,
          conversionAction: `customers/${cleanCust}/conversionActions/${originalConversion.conversion_action_id}`,
          adjustmentDateTime,
          adjustmentType: "RETRACTION",
        },
      ],
    });

    await prisma.conversionLog.update({
      where: { id: adjLog.id },
      data: {
        conversion_status: adjRes.ok ? "RETRACTED" : "FAILED",
        adjustment_status: adjRes.ok ? "SENT" : "FAILED",
        attempts: (adjLog.attempts || 0) + 1,
        last_attempt_at: new Date(),
        response_message: adjRes.ok
          ? "Retração (RETRACTION) enviada com sucesso ao Google Ads."
          : adjRes.message,
        api_response_raw: JSON.stringify(adjRes.data || adjRes.raw || {}).slice(
          0,
          4000
        ),
      },
    });

    return { ok: adjRes.ok };
  }

  // 2. Evita enviar vendas pendentes/recusadas como conversões aprovadas
  const connection = await prisma.googleConnection.findFirst({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
  });

  const allowedStatuses = new Set(
    (connection?.send_statuses || "APPROVED")
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
  );

  if (!allowedStatuses.has(sale.sale_status)) {
    return { skipped: true, reason: `Status ${sale.sale_status} não configurado para envio.` };
  }

  // Idempotência: evita duplicar conversão já enviada para esta venda
  const existingLog = await prisma.conversionLog.findUnique({
    where: {
      unique_sale_google_conversion: {
        sale_id: sale.id,
        adjustment_type: "NONE",
      },
    },
  });

  if (existingLog && existingLog.conversion_status === "SENT") {
    return { skipped: true, deduplicated: true };
  }

  // 3. Verifica identificador Google prioritário (GCLID > GBRAID > WBRAID)
  const identifier = resolveGoogleClickIdentifier(sale.click);
  if (!identifier) {
    await prisma.conversionLog.upsert({
      where: {
        unique_sale_google_conversion: {
          sale_id: sale.id,
          adjustment_type: "NONE",
        },
      },
      update: {
        conversion_status: "UNATTRIBUTED",
        response_message:
          "Nenhum identificador Google (GCLID, GBRAID ou WBRAID) encontrado no clique.",
      },
      create: {
        user_id: userId,
        sale_id: sale.id,
        campaign_id: sale.campaign_id,
        click_id: sale.click_id,
        conversion_status: "UNATTRIBUTED",
        adjustment_type: "NONE",
        response_message:
          "Nenhum identificador Google (GCLID, GBRAID ou WBRAID) encontrado no clique.",
      },
    });
    return { ok: false, status: "UNATTRIBUTED" };
  }

  const conversionActionId =
    sale.campaign?.google_conversion_action_id ||
    connection?.conversion_action_id ||
    null;

  const conversionValue =
    connection?.use_commission_value === false
      ? Number(sale.sale_amount)
      : Number(sale.commission_amount ?? sale.sale_amount);

  const currencyCode = (
    sale.currency ||
    connection?.default_currency ||
    "USD"
  ).toUpperCase();

  const conversionDateTime = formatGoogleAdsDateTime(
    sale.sale_date,
    connection?.timezone || "America/Sao_Paulo"
  );

  const ctx = await getValidGoogleAuthContext(userId);
  if (!ctx.ok || !conversionActionId) {
    const reason = !ctx.ok
      ? ctx.message
      : "Conversion Action ID não selecionado para a conta ou campanha.";

    await prisma.conversionLog.upsert({
      where: {
        unique_sale_google_conversion: {
          sale_id: sale.id,
          adjustment_type: "NONE",
        },
      },
      update: {
        conversion_status: "AWAITING_CONFIG",
        response_message: reason,
      },
      create: {
        user_id: userId,
        sale_id: sale.id,
        campaign_id: sale.campaign_id,
        click_id: sale.click_id,
        identifier_type: identifier.type,
        identifier_value: identifier.value,
        conversion_action_id: conversionActionId,
        conversion_value: conversionValue,
        currency_code: currencyCode,
        conversion_date_time: conversionDateTime,
        order_id: sale.transaction_id,
        conversion_status: "AWAITING_CONFIG",
        adjustment_type: "NONE",
        response_message: reason,
      },
    });
    return { ok: false, status: "AWAITING_CONFIG" };
  }

  // Registra na fila antes de enviar
  const log =
    existingLog ||
    (await prisma.conversionLog.create({
      data: {
        user_id: userId,
        sale_id: sale.id,
        campaign_id: sale.campaign_id,
        click_id: sale.click_id,
        identifier_type: identifier.type,
        identifier_value: identifier.value,
        conversion_action_id: conversionActionId,
        conversion_value: conversionValue,
        currency_code: currencyCode,
        conversion_date_time: conversionDateTime,
        order_id: sale.transaction_id,
        conversion_status: "SENDING",
        adjustment_type: "NONE",
        attempts: 0,
      },
    }));

  const cleanCust = cleanCustomerId(ctx.connection.customer_id);
  const uploadItem = {
    [identifier.field]: identifier.value,
    conversionAction: `customers/${cleanCust}/conversionActions/${conversionActionId}`,
    conversionDateTime,
    conversionValue,
    currencyCode,
    orderId: sale.transaction_id,
  };

  const uploadRes = await uploadClickConversions({
    accessToken: ctx.accessToken,
    developerToken: ctx.creds.developer_token,
    customerId: ctx.connection.customer_id,
    loginCustomerId: ctx.connection.login_customer_id,
    conversions: [uploadItem],
    validateOnly: false,
  });

  const nextStatus = uploadRes.ok
    ? "SENT"
    : uploadRes.retryable
    ? "PENDING"
    : "FAILED";

  await prisma.conversionLog.update({
    where: { id: log.id },
    data: {
      conversion_status: nextStatus,
      attempts: (log.attempts || 0) + 1,
      last_attempt_at: new Date(),
      next_retry_at:
        !uploadRes.ok && uploadRes.retryable
          ? new Date(Date.now() + 60_000)
          : null,
      response_message: uploadRes.ok
        ? "Conversão offline enviada com sucesso ao Google Ads."
        : uploadRes.message,
      api_response_raw: JSON.stringify(
        uploadRes.data || uploadRes.raw || {}
      ).slice(0, 4000),
    },
  });

  return { ok: uploadRes.ok, status: nextStatus };
}

/**
 * Gera ou rotaciona a URL HTTPS do Feed CSV para importação diária agendada no Google Ads.
 */
export async function generateGoogleAdsFeedUrl({
  userId,
  conversionName,
  timezone,
  defaultCurrency,
  useCommissionValue,
  appOrigin,
}) {
  if (!userId) throw new Error("userId é obrigatório.");

  const rawToken = crypto.randomBytes(16).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const tokenPreview = `${rawToken.slice(0, 4)}...${rawToken.slice(-4)}`;

  const existing = await prisma.googleConnection.findFirst({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
  });

  const cleanName =
    conversionName && conversionName.trim()
      ? conversionName.trim()
      : existing?.feed_conversion_name || "Compra Afiliado";

  if (existing) {
    await prisma.googleConnection.update({
      where: { id: existing.id },
      data: {
        feed_token_hash: tokenHash,
        feed_token_preview: tokenPreview,
        feed_conversion_name: cleanName,
        ...(timezone && { timezone }),
        ...(defaultCurrency && { default_currency: defaultCurrency }),
        ...(useCommissionValue !== undefined && {
          use_commission_value: Boolean(useCommissionValue),
        }),
      },
    });
  } else {
    await prisma.googleConnection.create({
      data: {
        user_id: userId,
        feed_token_hash: tokenHash,
        feed_token_preview: tokenPreview,
        feed_conversion_name: cleanName,
        timezone: timezone || "America/Sao_Paulo",
        default_currency: defaultCurrency || "USD",
        use_commission_value: useCommissionValue ?? true,
        connection_status: "DISCONNECTED",
      },
    });
  }

  const base = (
    appOrigin ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  const feedUrl = `${base}/api/google-ads/feed?uid=${userId}&t=${rawToken}`;
  return { ok: true, feedUrl, conversionName: cleanName };
}
