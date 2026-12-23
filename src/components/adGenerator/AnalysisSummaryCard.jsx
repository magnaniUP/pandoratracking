"use client";

import React from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import {
  CheckCircle2,
  AlertTriangle,
  Globe,
  Tag,
  CreditCard,
  Truck,
  Sparkles,
  Link2,
  ShieldAlert,
  Loader2,
} from "lucide-react";

export default function AnalysisSummaryCard({
  analysis,
  generating,
  onGenerateAll,
}) {
  if (!analysis) return null;

  const riskBadgeVariant =
    analysis.policyRiskLevel === "HIGH"
      ? "danger"
      : analysis.policyRiskLevel === "MEDIUM"
      ? "warning"
      : "success";

  const riskLabel =
    analysis.policyRiskLevel === "HIGH"
      ? "Risco alto de política"
      : analysis.policyRiskLevel === "MEDIUM"
      ? "Atenção às políticas"
      : "Baixo risco de política";

  return (
    <div className="bg-[#FFFFFF] border border-[#E4ECF6] rounded-2xl shadow-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#EDF2F8] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-[#123B70]">
              Resumo da análise da página
            </h2>
            <Badge variant={riskBadgeVariant} dot>
              {riskLabel}
            </Badge>
          </div>
          <p className="text-xs text-[#4A5D78] break-all">
            URL analisada:{" "}
            <a
              href={analysis.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1769C2] hover:underline font-medium"
            >
              {analysis.sourceUrl}
            </a>
          </p>
        </div>

        <Button
          onClick={onGenerateAll}
          disabled={generating}
          className="bg-[#1769C2] hover:bg-[#123B70] text-white shrink-0"
          icon={generating ? Loader2 : Sparkles}
        >
          {generating
            ? "Gerando anúncios..."
            : "Gerar 30 títulos, 10 descrições e 10 sitelinks"}
        </Button>
      </div>

      {/* Alertas de políticas do Google Ads */}
      {Array.isArray(analysis.policyWarnings) &&
        analysis.policyWarnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800 uppercase tracking-wide">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Pontos de atenção — Políticas do Google Ads
            </div>
            <ul className="list-disc pl-5 text-xs text-amber-900 space-y-1">
              {analysis.policyWarnings.map((warning, idx) => (
                <li key={idx}>{warning}</li>
              ))}
            </ul>
          </div>
        )}

      {/* Grid de metadados comerciais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl bg-[#F7F9FC] border border-[#E4ECF6] p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#8EA4C7]">
            <Tag className="w-3.5 h-3.5 text-[#1769C2]" />
            Produto e Marca
          </div>
          <p className="mt-1 text-sm font-bold text-[#123B70]">
            {analysis.productName || "Não identificado"}
          </p>
          <p className="text-xs text-[#4A5D78]">
            Marca: {analysis.brand || "Não informada"} •{" "}
            {analysis.category || "Categoria geral"}
          </p>
        </div>

        <div className="rounded-xl bg-[#F7F9FC] border border-[#E4ECF6] p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#8EA4C7]">
            <Globe className="w-3.5 h-3.5 text-[#1769C2]" />
            Mercado e Idioma
          </div>
          <p className="mt-1 text-sm font-bold text-[#123B70]">
            {analysis.languageLabel || analysis.language}
          </p>
          <p className="text-xs text-[#4A5D78]">
            País: {analysis.country || "Não identificado"}
          </p>
        </div>

        <div className="rounded-xl bg-[#F7F9FC] border border-[#E4ECF6] p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#8EA4C7]">
            <CreditCard className="w-3.5 h-3.5 text-[#1769C2]" />
            Preços e Desconto
          </div>
          <p className="mt-1 text-sm font-bold text-[#123B70]">
            {analysis.promotionalPrice ||
              analysis.originalPrice ||
              "Preço não informado"}
          </p>
          <p className="text-xs text-[#4A5D78]">
            {analysis.originalPrice && analysis.promotionalPrice
              ? `De ${analysis.originalPrice} por ${analysis.promotionalPrice}`
              : ""}
            {analysis.discount ? ` (${analysis.discount})` : ""}
            {!analysis.originalPrice &&
            !analysis.promotionalPrice &&
            !analysis.discount
              ? "Sem desconto comprovado na página"
              : ""}
          </p>
        </div>

        <div className="rounded-xl bg-[#F7F9FC] border border-[#E4ECF6] p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#8EA4C7]">
            <Truck className="w-3.5 h-3.5 text-[#1769C2]" />
            Entrega e Pagamento
          </div>
          <p className="mt-1 text-sm font-bold text-[#123B70]">
            {analysis.shippingInfo || "Frete não especificado"}
          </p>
          <p className="text-xs text-[#4A5D78] truncate">
            {analysis.paymentMethods?.length > 0
              ? analysis.paymentMethods.join(", ")
              : "Pagamento não detalhado"}
          </p>
        </div>
      </div>

      {/* Benefícios, características, necessidades e links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="rounded-xl border border-[#E4ECF6] p-4 space-y-2">
          <h3 className="font-bold text-[#123B70] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#1769C2]" />
            Benefícios identificados
          </h3>
          {analysis.benefits?.length > 0 ? (
            <ul className="space-y-1 text-[#4A5D78] list-disc pl-4">
              {analysis.benefits.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          ) : (
            <p className="text-[#8EA4C7]">Nenhum benefício explícito extraído.</p>
          )}
        </div>

        <div className="rounded-xl border border-[#E4ECF6] p-4 space-y-2">
          <h3 className="font-bold text-[#123B70] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#54A3F7]" />
            Necessidades e Público
          </h3>
          {analysis.targetAudience && (
            <p className="text-[#4A5D78]">
              <strong className="text-[#123B70]">Público:</strong>{" "}
              {analysis.targetAudience}
            </p>
          )}
          {analysis.problemsAddressed?.length > 0 ? (
            <ul className="space-y-1 text-[#4A5D78] list-disc pl-4">
              {analysis.problemsAddressed.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          ) : (
            <p className="text-[#8EA4C7]">Sem necessidades específicas listadas.</p>
          )}
        </div>

        <div className="rounded-xl border border-[#E4ECF6] p-4 space-y-2">
          <h3 className="font-bold text-[#123B70] flex items-center gap-1.5">
            <Link2 className="w-4 h-4 text-[#1769C2]" />
            Links internos ({analysis.internalLinks?.length || 0})
          </h3>
          {analysis.internalLinks?.length > 0 ? (
            <ul className="space-y-1 text-[#4A5D78] max-h-32 overflow-y-auto pr-1">
              {analysis.internalLinks.slice(0, 8).map((link, i) => (
                <li key={i} className="truncate">
                  <span className="font-medium text-[#123B70]">
                    {link.label}:
                  </span>{" "}
                  <span className="text-[#1769C2]">{link.url}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[#8EA4C7]">
              Somente a URL principal foi identificada. Os sitelinks usarão a URL
              original com opção de edição manual.
            </p>
          )}
        </div>
      </div>

      {analysis.missingInfo?.length > 0 && (
        <div className="flex items-start gap-2 text-xs text-[#4A5D78] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl px-3.5 py-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-[#123B70]">
              Informações ausentes na página (não serão inventadas):
            </span>{" "}
            {analysis.missingInfo.join(" • ")}
          </div>
        </div>
      )}
    </div>
  );
}
