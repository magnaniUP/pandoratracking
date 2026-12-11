import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  assertResourceOwnership,
  getAuthenticatedUser,
} from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function PATCH(request) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const campaignId = body?.campaign_id;
    const refSeconds = Number(body?.presell_reference_seconds);

    if (!campaignId) {
      return NextResponse.json(
        { ok: false, error: "Campanha não informada." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(refSeconds) || refSeconds < 5 || refSeconds > 3600) {
      return NextResponse.json(
        {
          ok: false,
          error: "O tempo de referência deve estar entre 5 e 3600 segundos.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: { id: true, user_id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Campanha não encontrada." },
        { status: 404 }
      );
    }

    assertResourceOwnership(user.id, existing.user_id);

    const updated = await prisma.campaign.update({
      where: { id: campaignId },
      data: { presell_reference_seconds: Math.round(refSeconds) },
      select: { id: true, name: true, presell_reference_seconds: true },
    });

    return NextResponse.json({ ok: true, campaign: updated });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500
            ? error.message
            : "Erro ao atualizar tempo de referência.",
      },
      { status }
    );
  }
}
