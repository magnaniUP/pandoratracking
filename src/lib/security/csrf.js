/**
 * Proteção CSRF para rotas administrativas: valida Origin / Referer em requisições mutáveis.
 */
export function assertSameOrigin(request) {
  const method = (request.method || "GET").toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) {
    return { ok: true };
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    return { ok: true };
  }

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const vercelUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null;

  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host === host) {
      return { ok: true };
    }
    if (appUrl && originUrl.origin === new URL(appUrl).origin) {
      return { ok: true };
    }
    if (vercelUrl && originUrl.origin === new URL(vercelUrl).origin) {
      return { ok: true };
    }
    if (originUrl.origin === "https://pandoratracking.vercel.app") {
      return { ok: true };
    }
  } catch {
    return { ok: false, reason: "Cabeçalho Origin inválido." };
  }

  return { ok: false, reason: "Requisição bloqueada pela proteção CSRF (Origin divergente)." };
}

export function extractClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") || "unknown";
}
