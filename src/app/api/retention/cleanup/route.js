import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { assertSameOrigin, extractClientIp } from "@/lib/security/csrf";
import { runRetentionCleanup } from "@/lib/db/settings";
import { recordAuditLog } from "@/lib/db/audit";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const csrf = assertSameOrigin(request);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json({ ok: false, error: "Não autorizado." }, { status: 401 });
    }

    const result = await runRetentionCleanup(user.id);

    await recordAuditLog({
      userId: user.id,
      eventType: "RETENTION_CLEANUP",
      description: `Limpeza de retenção executada: ${result.deletedClicks} cliques, ${result.deletedPresellEvents} eventos de presell, ${result.deletedPostbackLogs} logs de postback e ${result.deletedAuditLogs} logs de auditoria removidos.`,
      entityType: "Retention",
      result: "SUCCESS",
      ipAddress: extractClientIp(request),
    });

    return NextResponse.json({ ok: true, data: result });
  } catch (err) {
    console.error("[API /api/retention/cleanup POST]", err?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao executar limpeza de retenção." },
      { status: 500 }
    );
  }
}
