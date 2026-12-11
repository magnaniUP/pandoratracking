/**
 * Resolução centralizada da URL pública da aplicação.
 * Suporta desenvolvimento local (http://localhost:3000) e produção na Vercel
 * (https://pandoratracking.vercel.app) sem hardcoding destrutivo.
 */

export const PRODUCTION_APP_URL = "https://pandoratracking.vercel.app";
export const DEVELOPMENT_APP_URL = "http://localhost:3000";

function stripTrailingSlash(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

export function resolveAppBaseUrl(requestOrigin = "") {
  const cleanOrigin = stripTrailingSlash(requestOrigin);
  if (cleanOrigin) {
    return cleanOrigin;
  }

  const envUrl = stripTrailingSlash(process.env.NEXT_PUBLIC_APP_URL);
  if (envUrl) {
    return envUrl;
  }

  if (process.env.VERCEL_URL) {
    return `https://${stripTrailingSlash(process.env.VERCEL_URL)}`;
  }

  return process.env.NODE_ENV === "production"
    ? PRODUCTION_APP_URL
    : DEVELOPMENT_APP_URL;
}

export function resolveRequestOrigin(request) {
  if (!request) return resolveAppBaseUrl();

  const forwardedHost = request.headers?.get?.("x-forwarded-host");
  const forwardedProto = request.headers?.get?.("x-forwarded-proto") || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${stripTrailingSlash(forwardedHost)}`;
  }

  try {
    const parsed = new URL(request.url);
    if (parsed.origin && parsed.origin !== "null") {
      return stripTrailingSlash(parsed.origin);
    }
  } catch {
    // fallback abaixo
  }

  return resolveAppBaseUrl();
}
