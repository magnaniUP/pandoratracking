/**
 * Cliente oficial Google Ads API REST (v26) e OAuth 2.0.
 * Não expõe credenciais no frontend nem registra segredos em logs.
 */

const GOOGLE_ADS_API_VERSION = process.env.GOOGLE_ADS_API_VERSION || "v26";
const GOOGLE_ADS_BASE = `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}`;
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const OAUTH_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";

export function cleanCustomerId(id) {
  return String(id || "").replace(/[^0-9]/g, "");
}

/**
 * Formata Date para o padrão exigido pela Google Ads API:
 * "yyyy-mm-dd hh:mm:ss+|-hh:mm" no fuso horário configurado.
 */
export function formatGoogleAdsDateTime(dateInput, timeZone = "America/Sao_Paulo") {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput || Date.now());
  if (Number.isNaN(date.getTime())) {
    return formatGoogleAdsDateTime(new Date(), timeZone);
  }

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZoneName: "longOffset",
    }).formatToParts(date);

    const get = (type) => parts.find((p) => p.type === type)?.value || "00";
    const year = get("year");
    const month = get("month");
    const day = get("day");
    const hour = get("hour") === "24" ? "00" : get("hour");
    const minute = get("minute");
    const second = get("second");
    const tzName = get("timeZoneName"); // ex: "GMT-03:00" ou "GMT"
    const match = tzName.match(/GMT([+-]\d{2}:\d{2})/);
    const offset = match ? match[1] : "+00:00";

    return `${year}-${month}-${day} ${hour}:${minute}:${second}${offset}`;
  } catch {
    const iso = date.toISOString();
    return `${iso.slice(0, 10)} ${iso.slice(11, 19)}+00:00`;
  }
}

export function buildGoogleOAuthUrl({ clientId, redirectUri, state }) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/adwords",
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${OAUTH_AUTH_URL}?${params.toString()}`;
}

export async function exchangeOAuthCode({
  code,
  clientId,
  clientSecret,
  redirectUri,
}) {
  const res = await fetch(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }).toString(),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.refresh_token && !data.access_token) {
    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message:
        data?.error_description ||
        data?.error ||
        "Falha ao trocar código OAuth 2.0 por tokens.",
    };
  }

  return {
    ok: true,
    accessToken: data.access_token,
    refreshToken: data.refresh_token || null,
  };
}

export async function refreshGoogleAccessToken({
  clientId,
  clientSecret,
  refreshToken,
}) {
  if (!clientId || !clientSecret || !refreshToken) {
    return {
      ok: false,
      code: "INCOMPLETE",
      message: "Credenciais OAuth 2.0 incompletas (Client ID, Secret ou Refresh Token).",
      retryable: false,
    };
  }

  try {
    const res = await fetch(OAUTH_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }).toString(),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
      return {
        ok: false,
        code: "INVALID_CREDENTIALS",
        message:
          data?.error_description ||
          data?.error ||
          "Credenciais OAuth inválidas ou Refresh Token revogado.",
        retryable: false,
      };
    }

    return { ok: true, accessToken: data.access_token };
  } catch {
    return {
      ok: false,
      code: "API_ERROR",
      message: "Erro de rede ao renovar Access Token do Google OAuth.",
      retryable: true,
    };
  }
}

function classifyGoogleAdsError(httpStatus, data) {
  const errMsg =
    data?.error?.message ||
    data?.partialFailureError?.message ||
    `Erro Google Ads API (HTTP ${httpStatus})`;
  const rawStr = JSON.stringify(data || {}).toUpperCase();

  if (httpStatus === 401 || rawStr.includes("UNAUTHENTICATED")) {
    return {
      code: "INVALID_CREDENTIALS",
      message: errMsg,
      retryable: false,
    };
  }

  if (
    httpStatus === 403 ||
    rawStr.includes("PERMISSION_DENIED") ||
    rawStr.includes("DEVELOPER_TOKEN_NOT_APPROVED") ||
    rawStr.includes("CUSTOMER_NOT_ALLOWLISTED")
  ) {
    return {
      code: "INSUFFICIENT_ACCESS",
      message: errMsg,
      retryable: false,
    };
  }

  if (httpStatus === 429 || httpStatus >= 500 || rawStr.includes("TRANSIENT")) {
    return {
      code: "API_ERROR",
      message: errMsg,
      retryable: true,
    };
  }

  return {
    code: "API_ERROR",
    message: errMsg,
    retryable: false,
  };
}

async function callGoogleAdsEndpoint({
  path,
  accessToken,
  developerToken,
  loginCustomerId,
  body,
}) {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "developer-token": developerToken,
    "Content-Type": "application/json",
  };
  const cleanLogin = cleanCustomerId(loginCustomerId);
  if (cleanLogin) {
    headers["login-customer-id"] = cleanLogin;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    const res = await fetch(`${GOOGLE_ADS_BASE}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return {
        ok: false,
        raw: data,
        ...classifyGoogleAdsError(res.status, data),
      };
    }

    if (data?.partialFailureError) {
      return {
        ok: false,
        raw: data,
        ...classifyGoogleAdsError(400, data),
      };
    }

    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      code: "API_ERROR",
      message:
        err?.name === "AbortError"
          ? "Timeout ao comunicar com a Google Ads API."
          : "Erro de comunicação com a Google Ads API.",
      retryable: true,
      raw: null,
    };
  }
}

export async function fetchGoogleAdsCustomer({
  accessToken,
  developerToken,
  customerId,
  loginCustomerId,
}) {
  const cleanId = cleanCustomerId(customerId);
  return callGoogleAdsEndpoint({
    path: `/customers/${cleanId}/googleAds:search`,
    accessToken,
    developerToken,
    loginCustomerId,
    body: {
      query:
        "SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.time_zone FROM customer LIMIT 1",
    },
  });
}

export async function fetchConversionActions({
  accessToken,
  developerToken,
  customerId,
  loginCustomerId,
}) {
  const cleanId = cleanCustomerId(customerId);
  return callGoogleAdsEndpoint({
    path: `/customers/${cleanId}/googleAds:search`,
    accessToken,
    developerToken,
    loginCustomerId,
    body: {
      query:
        "SELECT conversion_action.id, conversion_action.resource_name, conversion_action.name, conversion_action.type, conversion_action.category, conversion_action.status FROM conversion_action WHERE conversion_action.status = 'ENABLED'",
    },
  });
}

export async function uploadClickConversions({
  accessToken,
  developerToken,
  customerId,
  loginCustomerId,
  conversions,
  validateOnly = false,
}) {
  const cleanId = cleanCustomerId(customerId);
  return callGoogleAdsEndpoint({
    path: `/customers/${cleanId}:uploadClickConversions`,
    accessToken,
    developerToken,
    loginCustomerId,
    body: {
      conversions,
      partialFailure: true,
      validateOnly: Boolean(validateOnly),
    },
  });
}

export async function uploadConversionAdjustments({
  accessToken,
  developerToken,
  customerId,
  loginCustomerId,
  conversionAdjustments,
  validateOnly = false,
}) {
  const cleanId = cleanCustomerId(customerId);
  return callGoogleAdsEndpoint({
    path: `/customers/${cleanId}:uploadConversionAdjustments`,
    accessToken,
    developerToken,
    loginCustomerId,
    body: {
      conversionAdjustments,
      partialFailure: true,
      validateOnly: Boolean(validateOnly),
    },
  });
}
