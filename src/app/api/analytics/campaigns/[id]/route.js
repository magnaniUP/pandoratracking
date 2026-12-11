import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getCampaignDetailAnalytics } from "@/lib/db/analytics";
import { DASHBOARD_PERIODS, resolvePeriodRange } from "@/lib/dashboard/dateRange";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || DASHBOARD_PERIODS.LAST_30_DAYS;
    const { startDate, endDate } = resolvePeriodRange(
      period,
      searchParams.get("startDate") || undefined,
      searchParams.get("endDate") || undefined
    );

    const data = await getCampaignDetailAnalytics({
      userId: user.id,
      campaignId: params.id,
      startDate,
      endDate,
      granularity: searchParams.get("granularity") || "daily",
    });

    if (!data) {
      return NextResponse.json(
        { ok: false, error: "Campanha não encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, data });
  } catch (error) {
    console.error("[API /api/analytics/campaigns/[id] GET]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao carregar detalhes da campanha." },
      { status: 500 }
    );
  }
}
