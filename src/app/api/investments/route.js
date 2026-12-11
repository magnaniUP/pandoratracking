import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { createInvestment, listInvestments } from "@/lib/db/investments";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const data = await listInvestments({
      userId: user.id,
      campaignId: searchParams.get("campaignId") || undefined,
      trafficSource: searchParams.get("trafficSource") || undefined,
      currency: searchParams.get("currency") || undefined,
      startDate: searchParams.get("startDate") || undefined,
      endDate: searchParams.get("endDate") || undefined,
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });

    return NextResponse.json({ ok: true, data });
  } catch (error) {
    console.error("[API /api/investments GET]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao listar investimentos." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const body = await request.json();
    const created = await createInvestment({
      userId: user.id,
      campaign_id: body.campaign_id,
      traffic_source: body.traffic_source,
      investment_date: body.investment_date,
      amount: body.amount,
      currency: body.currency,
      notes: body.notes,
      source_type: body.source_type || "MANUAL",
    });

    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (error) {
    console.error("[API /api/investments POST]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao cadastrar investimento." },
      { status: 400 }
    );
  }
}
