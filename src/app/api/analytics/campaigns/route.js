import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getCampaignsAnalytics } from "@/lib/db/analytics";
import { DASHBOARD_PERIODS, resolvePeriodRange } from "@/lib/dashboard/dateRange";

export const dynamic = "force-dynamic";

export async function GET(request) {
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

    const data = await getCampaignsAnalytics({
      userId: user.id,
      startDate,
      endDate,
      trafficSource: searchParams.get("trafficSource") || "",
      platformId: searchParams.get("platformId") || "",
      currency: searchParams.get("currency") || "",
      sortBy: searchParams.get("sortBy") || "sales",
      sortOrder: searchParams.get("sortOrder") || "desc",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });

    return NextResponse.json({ ok: true, data });
  } catch (error) {
    console.error("[API /api/analytics/campaigns GET]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao carregar análise de campanhas." },
      { status: 500 }
    );
  }
}
