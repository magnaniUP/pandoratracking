import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getVisitorsAnalytics } from "@/lib/db/analytics";
import { DASHBOARD_PERIODS, resolvePeriodRange } from "@/lib/dashboard/dateRange";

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
    const period = searchParams.get("period") || DASHBOARD_PERIODS.LAST_7_DAYS;
    const customStart = searchParams.get("startDate") || undefined;
    const customEnd = searchParams.get("endDate") || undefined;
    const campaignId = searchParams.get("campaignId") || "";
    const botFilter = searchParams.get("botFilter") || "all";
    const page = Number(searchParams.get("page") || 1);
    const pageSize = Number(searchParams.get("pageSize") || 25);

    const { startDate, endDate } = resolvePeriodRange(
      period,
      customStart,
      customEnd
    );

    const data = await getVisitorsAnalytics({
      userId: user.id,
      startDate,
      endDate,
      campaignId,
      botFilter,
      page,
      pageSize,
    });

    return NextResponse.json({ ok: true, data });
  } catch (error) {
    console.error("[API /api/analytics/visitors]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao carregar visitantes." },
      { status: 500 }
    );
  }
}
