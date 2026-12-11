import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  deleteCampaign,
  getCampaignById,
  updateCampaign,
} from "@/lib/db/campaigns";

export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const campaign = await getCampaignById(params?.id, user.id);
    if (!campaign) {
      return NextResponse.json(
        { ok: false, error: "Campanha não encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, campaign });
  } catch (error) {
    console.error("[API GET /api/campaigns/[id]]", error?.message);
    return NextResponse.json(
      { ok: false, error: "Erro ao consultar campanha." },
      { status: 500 }
    );
  }
}

export async function PUT(request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const campaign = await updateCampaign(
      params?.id,
      {
        name: body?.name,
        product_name: body?.product_name,
        affiliate_platform_id: body?.affiliate_platform_id,
        traffic_source: body?.traffic_source,
        destination_url: body?.destination_url,
        status: body?.status,
      },
      user.id
    );

    return NextResponse.json({ ok: true, campaign });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500 ? error.message : "Erro interno ao atualizar campanha.",
      },
      { status }
    );
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    await deleteCampaign(params?.id, user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      {
        ok: false,
        error:
          status < 500 ? error.message : "Erro interno ao excluir campanha.",
      },
      { status }
    );
  }
}
