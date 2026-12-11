/**
 * Cliente real para comunicação com a Telegram Bot API (HTTPS).
 * Nunca registra o token do bot em logs nem em mensagens de erro.
 */

const TELEGRAM_API_BASE = "https://api.telegram.org";

function classifyTelegramError(statusCode, description = "", parameters = {}) {
  const desc = String(description || "").toLowerCase();

  if (statusCode === 401 || (statusCode === 404 && !desc.includes("chat"))) {
    return {
      code: "TOKEN_INVALID",
      message: "Token inválido. Verifique o token gerado pelo @BotFather.",
      retryable: false,
    };
  }

  if (statusCode === 429) {
    const retryAfter = Number(parameters?.retry_after) || 5;
    return {
      code: "RATE_LIMITED",
      message: `Limite de requisições da API do Telegram atingido (retry_after: ${retryAfter}s).`,
      retryable: true,
      retryAfterSeconds: retryAfter,
    };
  }

  if (
    desc.includes("bot was blocked") ||
    desc.includes("bot can't initiate conversation") ||
    desc.includes("user is deactivated") ||
    statusCode === 403
  ) {
    return {
      code: "BOT_NOT_STARTED",
      message:
        "Bot ainda não iniciado pelo usuário ou bloqueado. Abra o bot no Telegram e envie /start.",
      retryable: false,
    };
  }

  if (
    desc.includes("chat not found") ||
    desc.includes("chat_id is empty") ||
    desc.includes("peer_id_invalid") ||
    statusCode === 400
  ) {
    return {
      code: "CHAT_ID_INVALID",
      message: "Chat ID inválido ou inacessível pelo bot.",
      retryable: false,
    };
  }

  if (statusCode >= 500) {
    return {
      code: "TELEGRAM_SERVER_ERROR",
      message: `Erro temporário no servidor do Telegram (HTTP ${statusCode}).`,
      retryable: true,
      retryAfterSeconds: 2,
    };
  }

  return {
    code: "TELEGRAM_API_ERROR",
    message: description || `Erro na API do Telegram (HTTP ${statusCode}).`,
    retryable: false,
  };
}

export async function callTelegramApi(botToken, method, payload = null) {
  if (!botToken || typeof botToken !== "string" || !botToken.includes(":")) {
    return {
      ok: false,
      code: "TOKEN_INVALID",
      message: "Token inválido. Formato esperado: 123456789:ABC...",
      retryable: false,
    };
  }

  const url = `${TELEGRAM_API_BASE}/bot${botToken.trim()}/${method}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(url, {
      method: payload ? "POST" : "GET",
      headers: payload ? { "Content-Type": "application/json" } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
      signal: controller.signal,
    });

    clearTimeout(timeout);

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data?.ok) {
      const classified = classifyTelegramError(
        response.status,
        data?.description,
        data?.parameters
      );
      return {
        ok: false,
        ...classified,
      };
    }

    return {
      ok: true,
      result: data.result,
    };
  } catch (error) {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message:
        error?.name === "AbortError"
          ? "Tempo limite excedido ao comunicar com o Telegram."
          : "Erro de comunicação com a API do Telegram.",
      retryable: true,
      retryAfterSeconds: 2,
    };
  }
}

export async function verifyTelegramBot(botToken) {
  return callTelegramApi(botToken, "getMe");
}

export async function sendTelegramMessage(botToken, chatId, text) {
  if (!chatId || !String(chatId).trim()) {
    return {
      ok: false,
      code: "CHAT_ID_INVALID",
      message: "Chat ID não informado.",
      retryable: false,
    };
  }

  return callTelegramApi(botToken, "sendMessage", {
    chat_id: String(chatId).trim(),
    text,
    disable_web_page_preview: true,
  });
}
