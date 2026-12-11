import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { buildCsvDocument, generateReportData, REPORT_TYPES } from "@/lib/db/analytics";
import { DASHBOARD_PERIODS, resolvePeriodRange } from "@/lib/dashboard/dateRange";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const reportType = searchParams.get("type") || "campaigns";
    const format = searchParams.get("format") || "json";
    const period = searchParams.get("period") || DASHBOARD_PERIODS.LAST_30_DAYS;
    const { startDate, endDate } = resolvePeriodRange(
      period,
      searchParams.get("startDate") || undefined,
      searchParams.get("endDate") || undefined
    );

    const data = await generateReportData({
      userId: user.id,
      reportType,
      startDate,
      endDate,
      campaignId: searchParams.get("campaignId") || "",
      platformId: searchParams.get("platformId") || "",
      trafficSource: searchParams.get("trafficSource") || "",
      saleStatus: searchParams.get("saleStatus") || "",
      currency: searchParams.get("currency") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 25),
      forExport: format === "csv",
    });

    if (format === "csv") {
      const csv = buildCsvDocument(data.headers, data.rows);
      const filename = `pandoratracking-${reportType}-${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json({
      ok: true,
      reportTypes: REPORT_TYPES,
      data,
    });
  } catch (error) {
    console.error("[API /api/reports GET]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao gerar relatório." },
      { status: 400 }
    );
  }
}
