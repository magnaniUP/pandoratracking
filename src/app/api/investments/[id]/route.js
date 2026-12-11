import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { deleteInvestment, updateInvestment } from "@/lib/db/investments";
import { recordAuditLog } from "@/lib/db/audit";
import { extractClientIp } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const body = await request.json();
    const updated = await updateInvestment({
      id: params.id,
      userId: user.id,
      campaign_id: body.campaign_id,
      traffic_source: body.traffic_source,
      investment_date: body.investment_date,
      amount: body.amount,
      currency: body.currency,
      notes: body.notes,
    });

    return NextResponse.json({ ok: true, data: updated });
  } catch (error) {
    console.error("[API /api/investments/[id] PUT]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao atualizar investimento." },
      { status: 400 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const res = await deleteInvestment(params.id, user.id);
    await recordAuditLog({
      userId: user.id,
      eventType: "INVESTMENT_DELETED",
      description: `Lançamento de investimento ${params.id} excluído.`,
      entityType: "AdInvestment",
      entityId: params.id,
      result: "SUCCESS",
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json({ ok: true, data: res });
  } catch (error) {
    console.error("[API /api/investments/[id] DELETE]", error?.message);
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao excluir investimento." },
      { status: 400 }
    );
  }
}
