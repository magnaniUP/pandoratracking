import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getPresellStats } from "@/lib/db/presell";
import { getCampaigns } from "@/lib/db/campaigns";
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
    const period = searchParams.get("period") || DASHBOARD_PERIODS.LAST_7_DAYS;
    const customStart = searchParams.get("startDate") || undefined;
    const customEnd = searchParams.get("endDate") || undefined;

    const { startDate, endDate } = resolvePeriodRange(
      period,
      customStart,
      customEnd
    );

    const [stats, campaignsResult] = await Promise.all([
      getPresellStats({
        userId: user.id,
        campaignId,
        startDate,
        endDate,
      }),
      getCampaigns({ userId: user.id, limit: 100 }),
    ]);

    return NextResponse.json({
      ok: true,
      stats,
      campaigns: campaignsResult.campaigns,
    });
  } catch (error) {
    console.error("[API GET /api/presell/stats]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao carregar estatísticas de presell." },
      { status: 500 }
    );
  }
}
