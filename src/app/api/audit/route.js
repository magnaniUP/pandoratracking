import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { listAuditLogs } from "@/lib/db/audit";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const data = await listAuditLogs({
      userId: user.id,
      eventType: searchParams.get("eventType") || "",
      result: searchParams.get("result") || "",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });

    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("[API /api/audit GET]", err?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao consultar logs de auditoria." },
      { status: 500 }
    );
  }
}
