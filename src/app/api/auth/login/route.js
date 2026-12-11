import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertSameOrigin, extractClientIp } from "@/lib/security/csrf";
import {
  checkRateLimit,
  clearRateLimit,
  recordFailedAttempt,
} from "@/lib/security/rateLimit";
import { recordAuditLog } from "@/lib/db/audit";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const csrf = assertSameOrigin(request);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  const clientIp = extractClientIp(request);

  try {
    const body = await request.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, error: "Informe e-mail e senha para entrar." },
        { status: 400 }
      );
    }

    const rateKey = `login:${clientIp}:${email}`;
    const limit = checkRateLimit(rateKey, {
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
    });

    if (!limit.allowed) {
      await recordAuditLog({
        eventType: "AUTH_RATE_LIMITED",
        description: `Bloqueio temporário após excesso de tentativas de login para ${email}.`,
        entityType: "Auth",
        result: "BLOCKED",
        ipAddress: clientIp,
      });

      return NextResponse.json(
        {
          ok: false,
          error: `Muitas tentativas de login. Aguarde ${limit.retryAfterSeconds} segundos e tente novamente.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    const supabase = createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Autenticação não configurada no ambiente. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.",
        },
        { status: 503 }
      );
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data?.user) {
      recordFailedAttempt(rateKey, { windowMs: 15 * 60 * 1000 });
      await recordAuditLog({
        eventType: "AUTH_LOGIN_FAILED",
        description: `Tentativa de login falhou para ${email}.`,
        entityType: "Auth",
        result: "FAILURE",
        ipAddress: clientIp,
      });

      const isUnconfirmed = error?.message
        ?.toLowerCase()
        .includes("email not confirmed");

      return NextResponse.json(
        {
          ok: false,
          error: isUnconfirmed
            ? "E-mail ainda não confirmado. Confirme pelo link enviado ou ative o usuário no Supabase Auth."
            : "E-mail ou senha inválidos.",
        },
        { status: 401 }
      );
    }

    clearRateLimit(rateKey);
    await recordAuditLog({
      userId: data.user.id,
      eventType: "AUTH_LOGIN_SUCCESS",
      description: `Login administrativo realizado com sucesso (${email}).`,
      entityType: "Auth",
      entityId: data.user.id,
      result: "SUCCESS",
      ipAddress: clientIp,
    });

    return NextResponse.json({
      ok: true,
      user: {
        id: data.user.id,
        email: data.user.email,
      },
    });
  } catch (err) {
    console.error("[API /api/auth/login]", err?.message);
    return NextResponse.json(
      { ok: false, error: "Erro interno ao processar autenticação." },
      { status: 500 }
    );
  }
}
