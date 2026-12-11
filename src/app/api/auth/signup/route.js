import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertSameOrigin, extractClientIp } from "@/lib/security/csrf";
import {
  checkRateLimit,
  recordFailedAttempt,
} from "@/lib/security/rateLimit";
import { recordAuditLog } from "@/lib/db/audit";
import {
  hasExistingAdmin,
  isEmailAlreadyRegistered,
  validateSignupInput,
} from "@/lib/auth/signup";

export const dynamic = "force-dynamic";

const SIGNUP_LOCK_ID = 982451653;

export async function GET() {
  try {
    const adminExists = await hasExistingAdmin(prisma);
    return NextResponse.json({
      ok: true,
      signupAllowed: !adminExists,
    });
  } catch {
    return NextResponse.json({
      ok: true,
      signupAllowed: false,
    });
  }
}

export async function POST(request) {
  const csrf = assertSameOrigin(request);
  if (!csrf.ok) {
    return NextResponse.json({ ok: false, error: csrf.reason }, { status: 403 });
  }

  const clientIp = extractClientIp(request);
  const rateKey = `signup:${clientIp}`;
  const limit = checkRateLimit(rateKey, {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!limit.allowed) {
    await recordAuditLog({
      eventType: "ADMIN_SIGNUP_RATE_LIMITED",
      description: "Bloqueio temporário por excesso de tentativas na rota de cadastro.",
      entityType: "Auth",
      result: "BLOCKED",
      ipAddress: clientIp,
    });

    return NextResponse.json(
      {
        ok: false,
        error: `Muitas tentativas de cadastro. Aguarde ${limit.retryAfterSeconds} segundos e tente novamente.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await request.json();

    // Validação estrita no backend (ignora qualquer papel/role enviado pelo cliente)
    const validation = validateSignupInput({
      fullName: body?.fullName,
      email: body?.email,
      password: body?.password,
      confirmPassword: body?.confirmPassword,
    });

    if (!validation.valid) {
      recordFailedAttempt(rateKey);
      return NextResponse.json(
        { ok: false, error: validation.error },
        { status: 400 }
      );
    }

    const { fullName, email, password } = validation.data;
    const supabase = createSupabaseServerClient();

    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Autenticação não configurada no ambiente. Configure as variáveis do Supabase Auth.",
        },
        { status: 503 }
      );
    }

    // Transação com advisory lock no PostgreSQL para impedir condição de corrida
    // entre dois cadastros administrativos simultâneos.
    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SIGNUP_LOCK_ID})`;

      const adminExists = await hasExistingAdmin(tx);
      if (adminExists) {
        return {
          status: 403,
          error:
            "Já existe um administrador cadastrado. Novos cadastros públicos estão bloqueados.",
          auditEvent: "ADMIN_SIGNUP_BLOCKED",
        };
      }

      const duplicateEmail = await isEmailAlreadyRegistered(tx, email);
      if (duplicateEmail) {
        return {
          status: 409,
          error: "Este e-mail já está cadastrado.",
          auditEvent: "ADMIN_SIGNUP_DUPLICATE",
        };
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: "admin",
          },
        },
      });

      if (error || !data?.user?.id) {
        const msg = error?.message || "";
        const isDuplicate =
          msg.toLowerCase().includes("already") ||
          msg.toLowerCase().includes("registered");
        return {
          status: isDuplicate ? 409 : 400,
          error: isDuplicate
            ? "Este e-mail já está cadastrado."
            : "Não foi possível concluir o cadastro. Verifique os dados e tente novamente.",
          auditEvent: "ADMIN_SIGNUP_FAILED",
        };
      }

      // Cria configurações iniciais com o nome do administrador
      await tx.systemSetting.upsert({
        where: { user_id: data.user.id },
        create: {
          user_id: data.user.id,
          admin_name: fullName,
        },
        update: {
          admin_name: fullName,
        },
      });

      return {
        status: 201,
        userId: data.user.id,
        hasSession: Boolean(data.session),
      };
    });

    if (txResult.error) {
      recordFailedAttempt(rateKey);
      await recordAuditLog({
        eventType: txResult.auditEvent || "ADMIN_SIGNUP_FAILED",
        description: `Cadastro administrativo recusado para ${email}: ${txResult.error}`,
        entityType: "Auth",
        result: txResult.status === 403 ? "BLOCKED" : "FAILURE",
        ipAddress: clientIp,
      });

      return NextResponse.json(
        { ok: false, error: txResult.error },
        { status: txResult.status }
      );
    }

    await recordAuditLog({
      userId: txResult.userId,
      eventType: "ADMIN_SIGNUP_SUCCESS",
      description: `Primeiro administrador cadastrado com sucesso (${email}).`,
      entityType: "Auth",
      entityId: txResult.userId,
      result: "SUCCESS",
      ipAddress: clientIp,
    });

    return NextResponse.json(
      {
        ok: true,
        requiresEmailConfirmation: !txResult.hasSession,
        message: txResult.hasSession
          ? "Conta administrativa criada com sucesso! Redirecionando para o painel..."
          : "Conta administrativa criada com sucesso! Verifique seu e-mail para confirmar o acesso e faça login.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[API /api/auth/signup]", err?.message);
    return NextResponse.json(
      { ok: false, error: "Erro interno ao processar o cadastro." },
      { status: 500 }
    );
  }
}
