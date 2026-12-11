import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  assertResourceOwnership,
  getAuthenticatedUser,
} from "@/lib/auth/session";
import {
  getGoogleAdsOverview,
  saveGoogleAdsConfig,
} from "@/lib/db/googleAds";
import {
  DASHBOARD_PERIODS,
  resolvePeriodRange,
} from "@/lib/dashboard/dateRange";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const campaignId = searchParams.get("campaign_id") || "TODAS";
    const platformId = searchParams.get("platform_id") || "TODAS";
    const statusFilter = searchParams.get("status") || "TODOS";
    const conversionActionId = searchParams.get("conversion_action_id") || "TODAS";
    const period = searchParams.get("period") || DASHBOARD_PERIODS.LAST_30_DAYS;
    const { startDate, endDate } = resolvePeriodRange(period);

    const overview = await getGoogleAdsOverview({
      userId: user.id,
      campaignId,
      platformId,
      statusFilter,
      conversionActionId,
      startDate,
      endDate,
    });

    return NextResponse.json({ ok: true, ...overview });
  } catch (error) {
    console.error("[API GET /api/google-ads]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao carregar integração Google Ads." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const saved = await saveGoogleAdsConfig({
      userId: user.id,
      customerId: body?.customer_id,
      loginCustomerId: body?.login_customer_id,
      conversionActionId: body?.conversion_action_id,
      developerToken: body?.developer_token,
      clientId: body?.client_id,
      clientSecret: body?.client_secret,
      refreshToken: body?.refresh_token,
      defaultCurrency: body?.default_currency,
      timezone: body?.timezone,
      eventType: body?.event_type,
      sendStatuses: body?.send_statuses,
      useCommissionValue: body?.use_commission_value,
    });

    return NextResponse.json({ ok: true, connection: saved });
  } catch (error) {
    console.error("[API POST /api/google-ads]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao salvar configuração." },
      { status: 400 }
    );
  }
}

/**
 * Atualiza a Ação de Conversão específica de uma campanha.
 */
export async function PATCH(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const campaignId = body?.campaign_id;
    if (!campaignId) {
      return NextResponse.json(
        { ok: false, error: "campaign_id é obrigatório." },
        { status: 400 }
      );
    }

    const existing = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: { id: true, user_id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Campanha não encontrada." },
        { status: 404 }
      );
    }
    assertResourceOwnership(user.id, existing.user_id);

    const updated = await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        google_conversion_action_id: body?.google_conversion_action_id
          ? String(body.google_conversion_action_id).trim()
          : null,
      },
      select: { id: true, name: true, google_conversion_action_id: true },
    });

    return NextResponse.json({ ok: true, campaign: updated });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao atualizar campanha." },
      { status }
    );
  }
}
