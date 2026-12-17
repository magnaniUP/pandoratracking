import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { createClick } from "@/lib/db/clicks";
import {
  generateClickId,
  validateDestinationUrl,
} from "@/lib/tracking/validators";

const ALLOWED_SUBID_PARAMS = new Set(["subid", "aff_sub", "click_id", "tid"]);

function pickParam(searchParams, key, fallbackValue) {
  const fromQuery = searchParams.get(key);
  if (fromQuery && fromQuery.trim()) {
    return fromQuery.trim().slice(0, 255);
  }
  return fallbackValue || null;
}

function isPrefetchRequest(request) {
  const purpose = (
    request.headers.get("purpose") ||
    request.headers.get("sec-purpose") ||
    request.headers.get("x-purpose") ||
    ""
  ).toLowerCase();
  if (!purpose) return false;
  // Prerender pode ser ativado quando o usuário clica sem disparar nova requisição HTTP
  if (purpose.includes("prerender")) return false;
  return purpose.includes("prefetch") || purpose.includes("preview");
}

function resolveCountryName(request) {
  const code = (
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    ""
  )
    .trim()
    .toUpperCase();
  if (!code || code === "XX" || code === "T1") return null;
  try {
    const regionNames = new Intl.DisplayNames(["pt-BR"], { type: "region" });
    return regionNames.of(code) || code;
  } catch {
    return code;
  }
}

/**
 * Motor público de rastreamento e redirecionamento (/r/[code] e /t/[code]).
 * Não expõe dados privados do banco e não confia em identificadores de proprietário da query string.
 */
export async function handleTrackingRedirect(request, params) {
  try {
    const code = params?.code ? String(params.code).trim() : "";
    if (!code) {
      return NextResponse.json(
        { error: "Link de rastreamento não encontrado." },
        { status: 404 }
      );
    }

    const link = await prisma.trackingLink.findUnique({
      where: { tracking_code: code },
      select: {
        id: true,
        user_id: true,
        campaign_id: true,
        original_url: true,
        status: true,
        utm_source: true,
        utm_medium: true,
        utm_campaign: true,
        utm_content: true,
        utm_term: true,
        subid_param: true,
        capture_gclid: true,
        capture_fbclid: true,
      },
    });

    if (!link || link.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Link indisponível ou inativo." },
        { status: 404 }
      );
    }

    // Valida destino salvo no banco para impedir open redirects e protocolos maliciosos
    const urlCheck = validateDestinationUrl(link.original_url);
    if (!urlCheck.valid) {
      return NextResponse.json(
        { error: "Destino de redirecionamento inválido." },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const clickId = generateClickId();

    const utmSource = pickParam(searchParams, "utm_source", link.utm_source);
    const utmMedium = pickParam(searchParams, "utm_medium", link.utm_medium);
    const utmCampaign = pickParam(
      searchParams,
      "utm_campaign",
      link.utm_campaign
    );
    const utmContent = pickParam(searchParams, "utm_content", link.utm_content);
    const utmTerm = pickParam(searchParams, "utm_term", link.utm_term);

    const gclid = link.capture_gclid
      ? pickParam(searchParams, "gclid", null)
      : null;
    const gbraid = link.capture_gclid
      ? pickParam(searchParams, "gbraid", null)
      : null;
    const wbraid = link.capture_gclid
      ? pickParam(searchParams, "wbraid", null)
      : null;
    const fbclid = link.capture_fbclid
      ? pickParam(searchParams, "fbclid", null)
      : null;

    // Evita registrar cliques duplicados de pré-carregamento (prefetch) do navegador
    if (!isPrefetchRequest(request)) {
      const forwardedFor = request.headers.get("x-forwarded-for");
      const ipAddress = forwardedFor
        ? forwardedFor.split(",")[0].trim()
        : request.headers.get("x-real-ip") || null;

      const userAgent = request.headers.get("user-agent") || null;
      const referrer = request.headers.get("referer") || null;
      const country = resolveCountryName(request);

      try {
        await createClick({
          user_id: link.user_id,
          campaign_id: link.campaign_id,
          tracking_link_id: link.id,
          click_id: clickId,
          gclid,
          gbraid,
          wbraid,
          fbclid,
          utm_source: utmSource,
          utm_medium: utmMedium,
          utm_campaign: utmCampaign,
          utm_content: utmContent,
          utm_term: utmTerm,
          ip_address: ipAddress,
          user_agent: userAgent,
          referrer,
          country,
        });
      } catch (clickErr) {
        console.error(
          "[Tracking Redirect] Falha ao registrar clique (redirecionamento mantido):",
          clickErr?.message
        );
      }
    }

    // Monta URL de destino preservando query params originais, fragmentos (#) e sem sobrescrever existentes
    const destination = new URL(urlCheck.url);

    const subidKey = ALLOWED_SUBID_PARAMS.has(link.subid_param)
      ? link.subid_param
      : "subid";
    if (!destination.searchParams.has(subidKey)) {
      destination.searchParams.set(subidKey, clickId);
    }

    const attributionParams = [
      ["utm_source", utmSource],
      ["utm_medium", utmMedium],
      ["utm_campaign", utmCampaign],
      ["utm_content", utmContent],
      ["utm_term", utmTerm],
      ["gclid", gclid],
      ["gbraid", gbraid],
      ["wbraid", wbraid],
      ["fbclid", fbclid],
    ];

    for (const [key, val] of attributionParams) {
      if (val && !destination.searchParams.has(key)) {
        destination.searchParams.set(key, val);
      }
    }

    const response = NextResponse.redirect(destination.toString(), {
      status: 302,
    });
    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate"
    );
    return response;
  } catch (error) {
    console.error("[Tracking Redirect] Erro:", error?.message);
    return NextResponse.json(
      { error: "Erro ao processar redirecionamento." },
      { status: 500 }
    );
  }
}
