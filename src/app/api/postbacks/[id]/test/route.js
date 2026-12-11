import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  assertResourceOwnership,
  getAuthenticatedUser,
} from "@/lib/auth/session";
import { parsePlatformPostback } from "@/lib/postbacks/adapters";

export const dynamic = "force-dynamic";

/**
 * Endpoint de teste controlado (não cria vendas reais nem dispara conversões externas).
 * Valida o adaptador e registra um log claramente marcado como [TESTE].
 */
export async function POST(_request, { params }) {
  try {
    const { authenticated, user } = await getAuthenticatedUser();
    if (!authenticated || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Não autorizado." },
        { status: 401 }
      );
    }

    const postback = await prisma.postback.findUnique({
      where: { id: params?.id },
      include: { affiliate_platform: true },
    });

    if (!postback) {
      return NextResponse.json(
        { ok: false, error: "Configuração não encontrada." },
        { status: 404 }
      );
    }

    assertResourceOwnership(user.id, postback.user_id);

    const testTx = `TEST_${Date.now()}`;
    const samplePayload = {
      transaction_id: testTx,
      [postback.click_id_param || "click_id"]: "clk_teste_ficticio",
      sale_amount: "97.00",
      currency: "USD",
      sale_status: "approved",
      product_name: "[TESTE] Produto de Simulação",
      receipt: testTx,
      custom: "clk_teste_ficticio",
    };

    let customMapping = {};
    if (postback.parameter_mapping) {
      try {
        customMapping = JSON.parse(postback.parameter_mapping);
      } catch {}
    }

    const parsed = parsePlatformPostback({
      slug: postback.affiliate_platform.slug,
      payload: samplePayload,
      clickIdParam: postback.click_id_param,
      customMapping,
    });

    await prisma.postbackLog.create({
      data: {
        user_id: user.id,
        postback_id: postback.id,
        affiliate_platform_id: postback.affiliate_platform_id,
        campaign_id: postback.campaign_id,
        http_method: "TEST",
        request_signature_valid: true,
        processing_status: "TEST_SUCCESS",
        error_message: "[TESTE] Simulação executada localmente sem gravar venda real.",
        transaction_id: testTx,
        click_id_received: "clk_teste_ficticio",
        sale_amount: parsed.normalized?.sale_amount || 97,
        currency: "USD",
        sale_status: parsed.normalized?.sale_status || "APPROVED",
        sanitized_payload: JSON.stringify(samplePayload),
      },
    });

    return NextResponse.json({
      ok: true,
      message: "Teste de adaptador executado e registrado no histórico.",
      normalized: parsed.normalized,
    });
  } catch (error) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      { ok: false, error: error?.message || "Erro ao testar postback." },
      { status }
    );
  }
}
