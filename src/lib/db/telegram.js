import prisma from "@/lib/prisma";
import { decrypt, encrypt } from "@/lib/crypto";
import {
  sendTelegramMessage,
  verifyTelegramBot,
} from "@/lib/telegram/client";
import { formatSaleTelegramMessage } from "@/lib/telegram/messages";

const EVENT_PREFERENCE_FIELD = {
  APPROVED: "notify_approved",
  PENDING: "notify_pending",
  REFUNDED: "notify_refunded",
  CANCELLED: "notify_cancelled",
  REJECTED: "notify_rejected",
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function maskTokenPreview(token) {
  if (!token || token.length < 10) return null;
  return `${token.slice(0, 6)}...${token.slice(-4)}`;
}

export async function getTelegramOverview({
  userId,
  statusFilter = "TODOS",
  startDate,
  endDate,
} = {}) {
  if (!userId) throw new Error("userId é obrigatório.");

  const logWhere = {
    user_id: userId,
    ...(statusFilter && statusFilter !== "TODOS" && { notification_status: statusFilter }),
    ...(startDate || endDate
      ? {
          created_at: {
            ...(startDate && { gte: startDate }),
            ...(endDate && { lte: endDate }),
          },
        }
      : {}),
  };

  const [connection, logs] = await Promise.all([
    prisma.telegramConnection.findFirst({
      where: { user_id: userId },
      orderBy: { created_at: "desc" },
    }),
    prisma.notificationLog.findMany({
      where: logWhere,
      orderBy: { created_at: "desc" },
      take: 100,
      include: {
        sale: {
          select: {
            id: true,
            product_name: true,
            sale_amount: true,
            currency: true,
            transaction_id: true,
            affiliate_platform: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  // Nunca envia bot_token_encrypted ou token puro ao frontend
  const safeConnection = connection
    ? {
        id: connection.id,
        has_token: Boolean(connection.bot_token_encrypted),
        bot_username: connection.bot_username,
        chat_id: connection.chat_id || "",
        connection_status: connection.connection_status,
        last_verified_at: connection.last_verified_at
          ? connection.last_verified_at.toISOString()
          : null,
        last_error: connection.last_error || null,
        notifications_enabled: connection.notifications_enabled,
        notify_approved: connection.notify_approved,
        notify_pending: connection.notify_pending,
        notify_refunded: connection.notify_refunded,
        notify_cancelled: connection.notify_cancelled,
        notify_rejected: connection.notify_rejected,
      }
    : {
        id: null,
        has_token: false,
        bot_username: null,
        chat_id: "",
        connection_status: "DISCONNECTED",
        last_verified_at: null,
        last_error: null,
        notifications_enabled: true,
        notify_approved: true,
        notify_pending: true,
        notify_refunded: true,
        notify_cancelled: true,
        notify_rejected: true,
      };

  return { connection: safeConnection, logs };
}

export async function saveTelegramConfig({
  userId,
  botToken,
  chatId,
  preferences = {},
}) {
  if (!userId) throw new Error("userId é obrigatório.");

  const existing = await prisma.telegramConnection.findFirst({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
  });

  const cleanToken = botToken ? String(botToken).trim() : "";
  const cleanChatId = chatId !== undefined ? String(chatId).trim() : existing?.chat_id || "";

  if (!existing && !cleanToken) {
    const err = new Error("Informe o Token do bot do Telegram.");
    err.statusCode = 400;
    throw err;
  }

  const dataPayload = {
    user_id: userId,
    chat_id: cleanChatId || null,
    notifications_enabled:
      preferences.notifications_enabled ?? existing?.notifications_enabled ?? true,
    notify_approved: preferences.notify_approved ?? existing?.notify_approved ?? true,
    notify_pending: preferences.notify_pending ?? existing?.notify_pending ?? true,
    notify_refunded: preferences.notify_refunded ?? existing?.notify_refunded ?? true,
    notify_cancelled: preferences.notify_cancelled ?? existing?.notify_cancelled ?? true,
    notify_rejected: preferences.notify_rejected ?? existing?.notify_rejected ?? true,
  };

  if (cleanToken) {
    dataPayload.bot_token_encrypted = encrypt(cleanToken);
    // Alterar o token exige nova verificação real via getMe
    dataPayload.connection_status = "PENDING_VERIFICATION";
    dataPayload.bot_username = null;
    dataPayload.last_error = null;
  }

  if (existing) {
    return prisma.telegramConnection.update({
      where: { id: existing.id },
      data: dataPayload,
      select: { id: true, connection_status: true, chat_id: true },
    });
  }

  return prisma.telegramConnection.create({
    data: dataPayload,
    select: { id: true, connection_status: true, chat_id: true },
  });
}

async function resolveUserBotToken(userId, overrideToken = "") {
  if (overrideToken && overrideToken.trim()) {
    return { token: overrideToken.trim(), connection: null };
  }

  const connection = await prisma.telegramConnection.findFirst({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
  });

  if (!connection || !connection.bot_token_encrypted) {
    return { token: null, connection };
  }

  return {
    token: decrypt(connection.bot_token_encrypted),
    connection,
  };
}

export async function verifyAndTestTelegram({
  userId,
  action,
  overrideToken = "",
  overrideChatId = "",
}) {
  const { token, connection } = await resolveUserBotToken(userId, overrideToken);
  if (!token) {
    return {
      ok: false,
      code: "TOKEN_MISSING",
      message: "Nenhum token configurado. Informe e salve o token do bot primeiro.",
    };
  }

  const now = new Date();

  if (action === "verify") {
    const me = await verifyTelegramBot(token);
    if (connection) {
      await prisma.telegramConnection.update({
        where: { id: connection.id },
        data: {
          connection_status: me.ok ? "CONNECTED" : "ERROR",
          bot_username: me.ok ? me.result?.username || null : null,
          last_verified_at: now,
          last_error: me.ok ? null : me.message,
        },
      });
    }

    if (!me.ok) {
      return { ok: false, code: me.code, message: me.message };
    }

    return {
      ok: true,
      message: `Conexão estabelecida com sucesso (@${me.result?.username || "bot"}).`,
      botUsername: me.result?.username || null,
      verifiedAt: now.toISOString(),
    };
  }

  if (action === "send_test") {
    const targetChatId =
      (overrideChatId && overrideChatId.trim()) || connection?.chat_id || "";

    const me = await verifyTelegramBot(token);
    if (!me.ok) {
      if (connection) {
        await prisma.telegramConnection.update({
          where: { id: connection.id },
          data: {
            connection_status: "ERROR",
            last_verified_at: now,
            last_error: me.message,
          },
        });
      }
      return { ok: false, code: me.code, message: me.message };
    }

    const testMessage = [
      "✅ TESTE DE CONEXÃO PANDORATRACKING",
      "",
      `Bot: @${me.result?.username || "pandora_bot"}`,
      `Data: ${now.toLocaleString("pt-BR")}`,
      "",
      "Sua integração com o Telegram está ativa e pronta para notificar vendas.",
    ].join("\n");

    const sent = await sendTelegramMessage(token, targetChatId, testMessage);

    if (connection) {
      await prisma.telegramConnection.update({
        where: { id: connection.id },
        data: {
          connection_status: sent.ok ? "CONNECTED" : "ERROR",
          bot_username: me.result?.username || null,
          last_verified_at: now,
          last_error: sent.ok ? null : sent.message,
        },
      });
    }

    if (!sent.ok) {
      return { ok: false, code: sent.code, message: sent.message };
    }

    return {
      ok: true,
      message: "Mensagem de teste enviada com sucesso ao Telegram!",
      botUsername: me.result?.username || null,
      verifiedAt: now.toISOString(),
    };
  }

  return { ok: false, message: "Ação desconhecida." };
}

export async function disconnectTelegram({ userId }) {
  const existing = await prisma.telegramConnection.findFirst({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
  });

  if (!existing) return { ok: true };

  await prisma.telegramConnection.update({
    where: { id: existing.id },
    data: {
      bot_token_encrypted: null,
      bot_username: null,
      chat_id: null,
      connection_status: "DISCONNECTED",
      last_error: null,
    },
  });

  return { ok: true };
}

/**
 * Dispara notificação automática para uma venda real recebida via Postback.
 * Compatível com ambiente serverless (sem workers permanentes), registra antes de enviar,
 * previne duplicidades via (sale_id, event_type) e respeita retry_after para erros temporários.
 */
export async function dispatchTelegramNotificationForSale({
  saleId,
  eventType,
  userId,
}) {
  if (!saleId || !eventType || !userId) return { skipped: true };

  const prefField = EVENT_PREFERENCE_FIELD[eventType];
  if (!prefField) return { skipped: true };

  const connection = await prisma.telegramConnection.findFirst({
    where: { user_id: userId },
    orderBy: { created_at: "desc" },
  });

  if (
    !connection ||
    !connection.bot_token_encrypted ||
    !connection.chat_id ||
    !connection.notifications_enabled ||
    !connection[prefField]
  ) {
    return { skipped: true };
  }

  // Prevenção de notificações duplicadas para o mesmo evento da mesma venda
  const existingLog = await prisma.notificationLog.findUnique({
    where: {
      unique_sale_telegram_event: {
        sale_id: saleId,
        event_type: eventType,
      },
    },
  });

  if (existingLog && existingLog.notification_status === "SENT") {
    return { skipped: true, deduplicated: true };
  }

  const [sale, googleConnection] = await Promise.all([
    prisma.sale.findUnique({
      where: { id: saleId },
      include: {
        campaign: {
          select: {
            name: true,
            traffic_source: true,
            google_conversion_action_id: true,
          },
        },
        affiliate_platform: { select: { name: true } },
        click: {
          select: {
            gclid: true,
            gbraid: true,
            wbraid: true,
            utm_source: true,
            utm_term: true,
            user_agent: true,
            referrer: true,
            country: true,
          },
        },
      },
    }),
    prisma.googleConnection.findFirst({
      where: { user_id: userId },
      select: {
        conversion_action_id: true,
        feed_conversion_name: true,
      },
    }),
  ]);

  if (!sale) return { skipped: true };

  // Registro da notificação ANTES do envio
  const log =
    existingLog ||
    (await prisma.notificationLog.create({
      data: {
        user_id: userId,
        sale_id: sale.id,
        event_type: eventType,
        notification_status: "PENDING",
        attempts: 0,
      },
    }));

  const botToken = decrypt(connection.bot_token_encrypted);
  const message = formatSaleTelegramMessage(sale, eventType, {
    googleConnection,
  });

  let attempts = log.attempts || 0;
  let lastResult = null;
  const maxInlineAttempts = 2;

  for (let i = 0; i < maxInlineAttempts; i++) {
    attempts += 1;
    lastResult = await sendTelegramMessage(botToken, connection.chat_id, message);

    if (lastResult.ok) {
      await prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          notification_status: "SENT",
          attempts,
          sent_at: new Date(),
          next_retry_at: null,
          response_message: "Mensagem entregue com sucesso.",
        },
      });
      return { ok: true, attempts };
    }

    // Respeita retry_after quando erro é temporário e curto (<= 5s) em serverless
    if (
      lastResult.retryable &&
      i < maxInlineAttempts - 1 &&
      (lastResult.retryAfterSeconds || 2) <= 5
    ) {
      await sleep((lastResult.retryAfterSeconds || 2) * 1000);
      continue;
    }

    break;
  }

  const isTemporary = Boolean(lastResult?.retryable);
  const nextRetryAt = isTemporary
    ? new Date(Date.now() + (lastResult?.retryAfterSeconds || 30) * 1000)
    : null;

  await prisma.notificationLog.update({
    where: { id: log.id },
    data: {
      notification_status: isTemporary ? "PENDING" : "FAILED",
      attempts,
      next_retry_at: nextRetryAt,
      response_message: lastResult?.message || "Falha ao enviar notificação.",
    },
  });

  return {
    ok: false,
    status: isTemporary ? "PENDING" : "FAILED",
    error: lastResult?.message,
  };
}
