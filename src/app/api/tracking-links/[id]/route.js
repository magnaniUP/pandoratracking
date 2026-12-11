import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  deleteTrackingLink,
  updateTrackingLink,
} from "@/lib/db/trackingLinks";

export const dynamic = "force-dynamic";

async function handleUpdate(request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const requestOrigin = new URL(request.url).origin;

    const link = await updateTrackingLink({
      id: params?.id,
      userId: user.id,
      name: body?.name,
      campaignId: body?.campaign_id,
      domainId: body?.domain_id,
      originalUrl: body?.original_url,
      trafficSource: body?.traffic_source,
      generationMode: body?.generation_mode,
      subidParam: body?.subid_param,
      utmSource: body?.utm_source,
      utmMedium: body?.utm_medium,
      utmCampaign: body?.utm_campaign,
      utmContent: body?.utm_content,
      utmTerm: body?.utm_term,
      captureGclid: body?.capture_gclid,
      captureFbclid: body?.capture_fbclid,
      status: body?.status,
      appOrigin: requestOrigin,
    });

    return NextResponse.json({ ok: true, link });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500
            ? error.message
            : "Erro interno ao atualizar link de rastreamento.",
      },
      { status }
    );
  }
}

export async function PATCH(request, context) {
  return handleUpdate(request, context);
}

export async function PUT(request, context) {
  return handleUpdate(request, context);
}

export async function DELETE(_request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    await deleteTrackingLink({
      id: params?.id,
      userId: user.id,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500
            ? error.message
            : "Erro interno ao excluir link de rastreamento.",
      },
      { status }
    );
  }
}
