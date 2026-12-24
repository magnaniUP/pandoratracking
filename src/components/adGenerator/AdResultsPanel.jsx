"use client";

import React, { useState } from "react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import {
  GOOGLE_ADS_LIMITS,
  extractOriginalText,
  extractPtText,
  validateDescription,
  validateHeadline,
  validateSitelink,
} from "@/lib/adGenerator/validators";
import {
  CheckCircle2,
  AlertCircle,
  Copy,
  RefreshCw,
  Save,
  Loader2,
  Info,
  Link2,
} from "lucide-react";

function CharCounter({ check }) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
        check.valid
          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
          : "bg-rose-50 text-rose-700 border border-rose-200"
      }`}
    >
      {check.valid ? (
        <CheckCircle2 className="w-3 h-3" />
      ) : (
        <AlertCircle className="w-3 h-3" />
      )}
      {check.length}/{check.maxLength}
    </span>
  );
}

export default function AdResultsPanel({
  headlines,
  descriptions,
  sitelinks,
  onUpdateHeadline,
  onUpdateDescription,
  onUpdateSitelink,
  onCopyText,
  onCopyBatch,
  onRegenerate,
  regeneratingTarget,
  onSave,
  saving,
  savedId,
  allowedUrls = [],
}) {
  const [activeTab, setActiveTab] = useState("headlines");

  const productList = headlines?.product || [];
  const promotionList = headlines?.promotion || [];
  const benefitsList = headlines?.benefits || [];

  const g1Checks = productList.map(validateHeadline);
  const g2Checks = promotionList.map(validateHeadline);
  const g3Checks = benefitsList.map(validateHeadline);
  const descChecks = (descriptions || []).map(validateDescription);
  const slChecks = (sitelinks || []).map((sl) =>
    validateSitelink(sl, allowedUrls)
  );

  const invalidHeadlinesCount = [...g1Checks, ...g2Checks, ...g3Checks].filter(
    (c) => !c.valid
  ).length;
  const invalidDescriptionsCount = descChecks.filter((c) => !c.valid).length;
  const invalidSitelinksCount = slChecks.filter((c) => !c.valid).length;
  const totalInvalid =
    invalidHeadlinesCount + invalidDescriptionsCount + invalidSitelinksCount;

  const headlineGroups = [
    {
      key: "product",
      target: "group1",
      title: "Grupo 1 — Qualidade e Benefícios",
      subtitle: "Foco: Produto + Qualidade, marca e oferta oficial.",
      items: productList,
      checks: g1Checks,
    },
    {
      key: "promotion",
      target: "group2",
      title: "Grupo 2 — Promoção e Descontos",
      subtitle: "Foco: Oferta, preço, desconto, economia e valor.",
      items: promotionList,
      checks: g2Checks,
    },
    {
      key: "benefits",
      target: "group3",
      title: "Grupo 3 — Dor do Lead",
      subtitle: "Foco: Solução, alívio e bem-estar para o público.",
      items: benefitsList,
      checks: g3Checks,
    },
  ];

  const handleCopyGroup = (items, checks, label) => {
    const hasInvalid = checks.some((c) => !c.valid);
    if (hasInvalid) {
      onCopyBatch(null, label, true);
      return;
    }
    onCopyBatch(items.map(extractOriginalText).join("\n"), label, false);
  };

  const handleCopyAllHeadlines = () => {
    const allChecks = [...g1Checks, ...g2Checks, ...g3Checks];
    if (allChecks.some((c) => !c.valid)) {
      onCopyBatch(null, "Todos os títulos", true);
      return;
    }
    const text = [...productList, ...promotionList, ...benefitsList]
      .map(extractOriginalText)
      .join("\n");
    onCopyBatch(text, `Todos os ${allChecks.length} títulos`, false);
  };

  const handleCopyAllHeadlinesBilingual = () => {
    const allChecks = [...g1Checks, ...g2Checks, ...g3Checks];
    if (allChecks.some((c) => !c.valid)) {
      onCopyBatch(null, "Todos os títulos (bilíngue)", true);
      return;
    }
    const formatGroup = (label, list) =>
      `=== ${label} ===\n` +
      list
        .map((item, idx) => {
          const orig = extractOriginalText(item);
          const pt = extractPtText(item);
          return pt && pt !== orig
            ? `${idx + 1}. [Original]: ${orig}\n   [Português]: ${pt}`
            : `${idx + 1}. ${orig}`;
        })
        .join("\n");

    const text = [
      formatGroup("Grupo 1: Qualidade e Benefícios", productList),
      formatGroup("Grupo 2: Promoção e Descontos", promotionList),
      formatGroup("Grupo 3: Dor do Lead", benefitsList),
    ].join("\n\n");
    onCopyBatch(text, "Todos os títulos (bilíngue)", false);
  };

  const handleCopyAllDescriptions = () => {
    if (descChecks.some((c) => !c.valid)) {
      onCopyBatch(null, "Todas as descrições", true);
      return;
    }
    onCopyBatch(
      (descriptions || []).map(extractOriginalText).join("\n"),
      `Todas as ${(descriptions || []).length} descrições`,
      false
    );
  };

  const handleCopyAllDescriptionsBilingual = () => {
    if (descChecks.some((c) => !c.valid)) {
      onCopyBatch(null, "Todas as descrições (bilíngue)", true);
      return;
    }
    const text = (descriptions || [])
      .map((item, idx) => {
        const orig = extractOriginalText(item);
        const pt = extractPtText(item);
        return pt && pt !== orig
          ? `${idx + 1}. [Original]: ${orig}\n   [Português]: ${pt}`
          : `${idx + 1}. ${orig}`;
      })
      .join("\n\n");
    onCopyBatch(text, "Todas as descrições (bilíngue)", false);
  };

  const handleCopyAllSitelinks = () => {
    if (slChecks.some((c) => !c.valid)) {
      onCopyBatch(null, "Todos os sitelinks", true);
      return;
    }
    const formatted = (sitelinks || [])
      .map(
        (sl, idx) =>
          `Sitelink ${idx + 1}\nTítulo: ${sl.title}\nDescrição 1: ${sl.description1}\nDescrição 2: ${sl.description2}\nURL: ${sl.url}`
      )
      .join("\n\n");
    onCopyBatch(formatted, "Todos os 10 sitelinks", false);
  };

  return (
    <div className="bg-white border border-[#E4ECF6] rounded-2xl shadow-card overflow-hidden">
      {/* Barra superior de ações e validação */}
      <div className="p-5 sm:p-6 border-b border-[#EDF2F8] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#F7F9FC]/60">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-[#123B70]">
              Anúncios gerados para Google Ads
            </h2>
            {totalInvalid === 0 ? (
              <Badge variant="success" dot>
                Todos os limites válidos
              </Badge>
            ) : (
              <Badge variant="danger" dot>
                {totalInvalid} {totalInvalid === 1 ? "item precisa" : "itens precisam"} de correção
              </Badge>
            )}
          </div>
          <p className="text-xs text-[#4A5D78]">
            Edite qualquer texto diretamente abaixo. A contagem de caracteres é
            atualizada em tempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onRegenerate("all")}
            disabled={Boolean(regeneratingTarget)}
            icon={regeneratingTarget === "all" ? Loader2 : RefreshCw}
          >
            {regeneratingTarget === "all" ? "Regenerando..." : "Regenerar tudo"}
          </Button>
          <Button
            size="sm"
            onClick={onSave}
            disabled={saving}
            className="bg-[#1769C2] hover:bg-[#123B70] text-white"
            icon={saving ? Loader2 : Save}
          >
            {saving
              ? "Salvando..."
              : savedId
              ? "Atualizar geração salva"
              : "Salvar geração"}
          </Button>
        </div>
      </div>

      {/* Abas */}
      <div className="px-5 sm:px-6 pt-3 border-b border-[#EDF2F8] flex flex-wrap gap-2">
        {[
          {
            id: "headlines",
            label: `Títulos (${productList.length + promotionList.length + benefitsList.length})`,
            invalid: invalidHeadlinesCount,
          },
          {
            id: "descriptions",
            label: `Descrições (${(descriptions || []).length})`,
            invalid: invalidDescriptionsCount,
          },
          {
            id: "sitelinks",
            label: `Sitelinks (${(sitelinks || []).length})`,
            invalid: invalidSitelinksCount,
          },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${
                active
                  ? "border-[#1769C2] text-[#123B70]"
                  : "border-transparent text-[#8EA4C7] hover:text-[#4A5D78]"
              }`}
            >
              {tab.label}
              {tab.invalid > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-100 text-rose-700">
                  {tab.invalid}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Conteúdo das Abas */}
      <div className="p-5 sm:p-6 space-y-6">
        {activeTab === "headlines" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#4A5D78]">
                Limite máximo por título:{" "}
                <strong className="text-[#123B70]">
                  {GOOGLE_ADS_LIMITS.headline} caracteres
                </strong>
                .
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={Copy}
                  onClick={handleCopyAllHeadlinesBilingual}
                >
                  Copiar bilíngue
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Copy}
                  onClick={handleCopyAllHeadlines}
                >
                  Copiar todos os títulos
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
              {headlineGroups.map((group) => (
                <div
                  key={group.key}
                  className="rounded-2xl border border-[#E4ECF6] bg-[#F7F9FC]/60 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#E4ECF6]">
                    <div>
                      <h3 className="text-sm font-bold text-[#123B70]">
                        {group.title}
                      </h3>
                      <p className="text-[11px] text-[#4A5D78] mt-0.5">
                        {group.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={Copy}
                      onClick={() =>
                        handleCopyGroup(group.items, group.checks, group.title)
                      }
                    >
                      Copiar grupo
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={Boolean(regeneratingTarget)}
                      icon={
                        regeneratingTarget === group.target
                          ? Loader2
                          : RefreshCw
                      }
                      onClick={() => onRegenerate(group.target)}
                    >
                      {regeneratingTarget === group.target
                        ? "Regenerando..."
                        : "Regenerar grupo"}
                    </Button>
                  </div>

                  <div className="space-y-2.5">
                    {group.items.map((item, idx) => {
                      const check = group.checks[idx];
                      const origText = extractOriginalText(item);
                      const ptText = extractPtText(item);
                      const showPt =
                        typeof item === "object" &&
                        item !== null &&
                        ptText &&
                        ptText !== origText;

                      return (
                        <div
                          key={idx}
                          className={`rounded-xl bg-white border p-2.5 space-y-1.5 ${
                            check.valid
                              ? "border-[#E4ECF6]"
                              : "border-rose-300 bg-rose-50/30"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#8EA4C7]">
                              #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <CharCounter check={check} />
                              <button
                                type="button"
                                onClick={() => onCopyText(origText)}
                                title="Copiar título"
                                className="p-1 rounded-lg text-[#4A5D78] hover:text-[#1769C2] hover:bg-[#EDF4FE] transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            value={origText}
                            onChange={(e) =>
                              onUpdateHeadline(group.key, idx, e.target.value, "original")
                            }
                            className="w-full text-xs sm:text-sm font-medium text-[#123B70] bg-transparent border border-transparent focus:border-[#54A3F7] focus:bg-white rounded-lg px-2 py-1 focus:outline-none"
                          />
                          {showPt && (
                            <div className="flex items-center gap-1.5 pt-1 border-t border-[#F0F4FA]">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8EA4C7] shrink-0">
                                PT:
                              </span>
                              <input
                                type="text"
                                value={ptText}
                                onChange={(e) =>
                                  onUpdateHeadline(group.key, idx, e.target.value, "pt")
                                }
                                className="w-full text-[11px] text-[#4A5D78] bg-transparent border border-transparent focus:border-[#54A3F7] focus:bg-white rounded px-1.5 py-0.5 focus:outline-none"
                              />
                            </div>
                          )}
                          {!check.valid && (
                            <p className="text-[11px] text-rose-600 font-medium">
                              {check.isEmpty
                                ? "O título não pode ficar vazio."
                                : `Ultrapassou o limite de ${GOOGLE_ADS_LIMITS.headline} caracteres.`}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === "descriptions" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#4A5D78]">
                Limite máximo por descrição:{" "}
                <strong className="text-[#123B70]">
                  {GOOGLE_ADS_LIMITS.description} caracteres
                </strong>
                .
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={Boolean(regeneratingTarget)}
                  icon={
                    regeneratingTarget === "descriptions"
                      ? Loader2
                      : RefreshCw
                  }
                  onClick={() => onRegenerate("descriptions")}
                >
                  {regeneratingTarget === "descriptions"
                    ? "Regenerando..."
                    : "Regenerar descrições"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={Copy}
                  onClick={handleCopyAllDescriptionsBilingual}
                >
                  Copiar bilíngue
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Copy}
                  onClick={handleCopyAllDescriptions}
                >
                  Copiar todas as descrições
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {(descriptions || []).map((desc, idx) => {
                const check = descChecks[idx];
                const origText = extractOriginalText(desc);
                const ptText = extractPtText(desc);
                const showPt =
                  typeof desc === "object" &&
                  desc !== null &&
                  ptText &&
                  ptText !== origText;

                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      check.valid
                        ? "border-[#E4ECF6] bg-[#F7F9FC]/40"
                        : "border-rose-300 bg-rose-50/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#123B70]">
                        Descrição #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <CharCounter check={check} />
                        <button
                          type="button"
                          onClick={() => onCopyText(origText)}
                          title="Copiar descrição"
                          className="p-1 rounded-lg text-[#4A5D78] hover:text-[#1769C2] hover:bg-[#EDF4FE] transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={origText}
                      onChange={(e) =>
                        onUpdateDescription(idx, e.target.value, "original")
                      }
                      className="w-full text-xs sm:text-sm text-[#123B70] bg-white border border-[#E4ECF6] focus:border-[#54A3F7] rounded-xl px-3 py-2 focus:outline-none resize-none"
                    />
                    {showPt && (
                      <div className="flex items-start gap-1.5 pt-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#8EA4C7] shrink-0 mt-1.5">
                          PT:
                        </span>
                        <textarea
                          rows={2}
                          value={ptText}
                          onChange={(e) =>
                            onUpdateDescription(idx, e.target.value, "pt")
                          }
                          className="w-full text-[11px] text-[#4A5D78] bg-white/70 border border-[#E4ECF6] focus:border-[#54A3F7] rounded-lg px-2.5 py-1.5 focus:outline-none resize-none"
                        />
                      </div>
                    )}
                    {!check.valid && (
                      <p className="text-[11px] text-rose-600 font-medium">
                        {check.isEmpty
                          ? "A descrição não pode ficar vazia."
                          : `Ultrapassou o limite de ${GOOGLE_ADS_LIMITS.description} caracteres.`}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeTab === "sitelinks" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#4A5D78]">
                Limites:{" "}
                <strong className="text-[#123B70]">
                  Título até {GOOGLE_ADS_LIMITS.sitelinkTitle} chars
                </strong>{" "}
                •{" "}
                <strong className="text-[#123B70]">
                  Descrições até {GOOGLE_ADS_LIMITS.sitelinkDescription1} chars
                </strong>
                .
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={Boolean(regeneratingTarget)}
                  icon={
                    regeneratingTarget === "sitelinks" ? Loader2 : RefreshCw
                  }
                  onClick={() => onRegenerate("sitelinks")}
                >
                  {regeneratingTarget === "sitelinks"
                    ? "Regenerando..."
                    : "Regenerar sitelinks"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Copy}
                  onClick={handleCopyAllSitelinks}
                >
                  Copiar todos os sitelinks
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(sitelinks || []).map((sl, idx) => {
                const check = slChecks[idx];
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      check.valid
                        ? "border-[#E4ECF6] bg-[#F7F9FC]/50"
                        : "border-rose-300 bg-rose-50/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#123B70]">
                          Sitelink #{idx + 1}
                        </span>
                        {sl.isRepeatedUrl && (
                          <Badge variant="warning" size="sm">
                            URL principal repetida
                          </Badge>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onCopyText(
                            `${sl.title}\n${sl.description1}\n${sl.description2}\n${sl.url}`
                          )
                        }
                        title="Copiar sitelink"
                        className="p-1.5 rounded-lg text-[#4A5D78] hover:text-[#1769C2] hover:bg-[#EDF4FE] transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-[#4A5D78]">
                            Título
                          </label>
                          <CharCounter check={check.title} />
                        </div>
                        <input
                          type="text"
                          value={sl.title || ""}
                          onChange={(e) =>
                            onUpdateSitelink(idx, "title", e.target.value)
                          }
                          className="w-full text-xs sm:text-sm font-semibold text-[#123B70] bg-white border border-[#E4ECF6] focus:border-[#54A3F7] rounded-xl px-3 py-1.5 focus:outline-none"
                        />
                        {sl.titlePt && sl.titlePt !== sl.title && (
                          <p className="text-[11px] text-[#4A5D78] mt-1 px-1">
                            <span className="font-bold text-[#8EA4C7]">PT:</span> {sl.titlePt}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-semibold text-[#4A5D78]">
                              Descrição 1
                            </label>
                            <CharCounter check={check.description1} />
                          </div>
                          <input
                            type="text"
                            value={sl.description1 || ""}
                            onChange={(e) =>
                              onUpdateSitelink(
                                idx,
                                "description1",
                                e.target.value
                              )
                            }
                            className="w-full text-xs text-[#123B70] bg-white border border-[#E4ECF6] focus:border-[#54A3F7] rounded-xl px-3 py-1.5 focus:outline-none"
                          />
                          {sl.description1Pt && sl.description1Pt !== sl.description1 && (
                            <p className="text-[11px] text-[#4A5D78] mt-1 px-1">
                              <span className="font-bold text-[#8EA4C7]">PT:</span> {sl.description1Pt}
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-semibold text-[#4A5D78]">
                              Descrição 2
                            </label>
                            <CharCounter check={check.description2} />
                          </div>
                          <input
                            type="text"
                            value={sl.description2 || ""}
                            onChange={(e) =>
                              onUpdateSitelink(
                                idx,
                                "description2",
                                e.target.value
                              )
                            }
                            className="w-full text-xs text-[#123B70] bg-white border border-[#E4ECF6] focus:border-[#54A3F7] rounded-xl px-3 py-1.5 focus:outline-none"
                          />
                          {sl.description2Pt && sl.description2Pt !== sl.description2 && (
                            <p className="text-[11px] text-[#4A5D78] mt-1 px-1">
                              <span className="font-bold text-[#8EA4C7]">PT:</span> {sl.description2Pt}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-[#4A5D78] flex items-center gap-1">
                            <Link2 className="w-3 h-3 text-[#1769C2]" />
                            URL de destino (editável)
                          </label>
                          {!check.urlValid && (
                            <span className="text-[11px] font-bold text-rose-600">
                              URL inválida
                            </span>
                          )}
                        </div>
                        <input
                          type="url"
                          value={sl.url || ""}
                          onChange={(e) =>
                            onUpdateSitelink(idx, "url", e.target.value)
                          }
                          className="w-full text-xs text-[#1769C2] bg-white border border-[#E4ECF6] focus:border-[#54A3F7] rounded-xl px-3 py-1.5 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Aviso obrigatório de revisão humana e políticas do Google Ads */}
        <div className="rounded-xl bg-[#EDF4FE]/70 border border-[#54A3F7]/40 p-3.5 flex items-start gap-2.5 text-xs text-[#123B70]">
          <Info className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
          <p>
            <strong>Revisão humana recomendada:</strong> Os textos gerados por
            inteligência artificial precisam de revisão antes da publicação. A
            aprovação final no Google Ads depende das políticas vigentes da
            plataforma e da conformidade contínua da página de destino.
          </p>
        </div>
      </div>
    </div>
  );
}
