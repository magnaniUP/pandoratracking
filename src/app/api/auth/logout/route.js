import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { assertSameOrigin, extractClientIp } from "@/lib/security/csrf";
import { recordAuditLog } from "@/lib/db/audit";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const csrf = assertSameOrigin(request);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  const clientIp = extractClientIp(request);

  try {
    const { user } = await getAuthenticatedUser();
    const supabase = createSupabaseServerClient();
    if (supabase) {
      await supabase.auth.signOut();
    }

    if (user?.id) {
      await recordAuditLog({
        userId: user.id,
        eventType: "AUTH_LOGOUT",
        description: `Sessão administrativa encerrada (${user.email || user.id}).`,
        entityType: "Auth",
        entityId: user.id,
        result: "SUCCESS",
        ipAddress: clientIp,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[API /api/auth/logout]", err?.message);
    return NextResponse.json(
      { ok: false, error: "Não foi possível encerrar a sessão." },
      { status: 500 }
    );
  }
}
