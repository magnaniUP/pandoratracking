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

/**
 * Endpoint público de ingestão de eventos de Presell.
 * Recebe eventos do script public/tracking.js sem armazenar IP puro.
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

    const result = await recordPresellEvent({
      campaignId: body?.campaign_id,
      clickId: body?.click_id,
      visitorId: body?.visitor_id,
      visitId: body?.visit_id,
      eventType: body?.event_type,
      timeOnPage: body?.time_on_page,
      scrollPercentage: body?.scroll_percentage,
      eventData: body?.event_data,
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
