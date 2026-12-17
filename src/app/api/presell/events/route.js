import { NextResponse } from "next/server";
import { recordPresellEvent } from "@/lib/db/presell";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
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
 * Endpoint público de ingestão de eventos de Presell.
 * Recebe eventos do script public/tracking.js capturando IP e telemetria sem redirecionar o domínio.
 */
export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { ok: false, error: "Payload JSON inválido." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ipAddress = forwardedFor
      ? forwardedFor.split(",")[0].trim()
      : request.headers.get("x-real-ip") || null;
    const userAgent = request.headers.get("user-agent") || null;
    const headerReferrer = request.headers.get("referer") || null;
    const country = resolveCountryName(request);

    const result = await recordPresellEvent({
      campaignId: body?.campaign_id,
      clickId: body?.click_id,
      visitorId: body?.visitor_id,
      visitId: body?.visit_id,
      eventType: body?.event_type,
      timeOnPage: body?.time_on_page,
      scrollPercentage: body?.scroll_percentage,
      eventData: body?.event_data,
      ipAddress,
      userAgent,
      headerReferrer,
      country,
    });

    return NextResponse.json(
      {
        ok: true,
        deduplicated: result.deduplicated,
      },
      { status: 201, headers: CORS_HEADERS }
    );
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500 ? error.message : "Erro ao registrar evento de presell.",
      },
      { status, headers: CORS_HEADERS }
    );
  }
}
