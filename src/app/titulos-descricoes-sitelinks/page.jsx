"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { AD_LANGUAGES } from "@/lib/adGenerator/languages";
import {
  extractOriginalText,
  extractPtText,
} from "@/lib/adGenerator/validators";
import AnalysisSummaryCard from "@/components/adGenerator/AnalysisSummaryCard";
import AdResultsPanel from "@/components/adGenerator/AdResultsPanel";
import HistoryPanel from "@/components/adGenerator/HistoryPanel";
import {
  Sparkles,
  Search,
  Loader2,
  AlertTriangle,
  History,
  Wand2,
} from "lucide-react";

export default function TitulosDescricoesSitelinksPage() {
  const { showToast } = useToast();

  // Formulário de entrada
  const [url, setUrl] = useState("");
  const [productName, setProductName] = useState("");
  const [targetCountry, setTargetCountry] = useState("");
  const [language, setLanguage] = useState("auto");

  // Estados de análise e geração
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [regeneratingTarget, setRegeneratingTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);

  const [analysis, setAnalysis] = useState(null);
  const [headlines, setHeadlines] = useState(null);
  const [descriptions, setDescriptions] = useState(null);
  const [sitelinks, setSitelinks] = useState(null);
  const [savedId, setSavedId] = useState(null);

  // Histórico
  const [viewMode, setViewMode] = useState("generator"); // "generator" | "history"
  const [historyItems, setHistoryItems] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/ad-generator/history");
      const data = await res.json();
      if (res.ok && data.ok) {
        setHistoryItems(data.items || []);
      }
    } catch {
      // silencioso no carregamento inicial
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!url.trim()) {
      showToast({
        type: "warning",
        title: "URL obrigatória",
        message: "Informe a URL da página de vendas para iniciar a análise.",
      });
      return;
    }

    setAnalyzing(true);
    setErrorBanner(null);

    try {
      const res = await fetch("/api/ad-generator/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          productName: productName.trim() || undefined,
          targetCountry: targetCountry.trim() || undefined,
          language: language === "auto" ? undefined : language,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorBanner(
          data.error || "Não foi possível analisar a página informada."
        );
        return;
      }

      const analyzed = data.analysis;
      setAnalysis(analyzed);
      setHeadlines(null);
      setDescriptions(null);
      setSitelinks(null);
      setSavedId(null);

      if (analyzed.productName && !productName.trim()) {
        setProductName(analyzed.productName);
      }
      if (analyzed.country && !targetCountry.trim()) {
        setTargetCountry(analyzed.country);
      }
      if (language === "auto" && analyzed.language) {
        setLanguage(analyzed.language);
      }

      showToast({
        type: "success",
        title: "Página analisada com sucesso",
        message: "Confira o resumo extraído antes de gerar os anúncios.",
      });
    } catch {
      setErrorBanner(
        "Erro de comunicação ao tentar analisar a página de vendas."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateAll = async () => {
    if (!analysis) return;

    setGenerating(true);
    setErrorBanner(null);

    try {
      const selectedLang =
        language === "auto" ? analysis.language || "pt-BR" : language;

      const updatedAnalysis = {
        ...analysis,
        productName: productName.trim() || analysis.productName,
        country: targetCountry.trim() || analysis.country,
        language: selectedLang,
      };

      const res = await fetch("/api/ad-generator/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysis: updatedAnalysis,
          language: selectedLang,
          country: targetCountry.trim() || analysis.country,
          target: "all",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorBanner(
          data.error || "Não foi possível gerar os anúncios com a IA."
        );
        return;
      }

      setHeadlines(data.result.headlines);
      setDescriptions(data.result.descriptions);
      setSitelinks(data.result.sitelinks);
      setSavedId(null);

      showToast({
        type: "success",
        title: "Anúncios gerados!",
        message:
          "90 títulos, 30 descrições e 10 sitelinks prontos para revisão.",
      });
    } catch {
      setErrorBanner("Erro de comunicação ao gerar anúncios.");
    } finally {
      setGenerating(false);
    }
  };

  const handleRegenerate = async (target) => {
    if (!analysis) return;
    if (target === "all") {
      await handleGenerateAll();
      return;
    }

    setRegeneratingTarget(target);
    try {
      const selectedLang =
        language === "auto" ? analysis.language || "pt-BR" : language;

      const res = await fetch("/api/ad-generator/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysis: {
            ...analysis,
            productName: productName.trim() || analysis.productName,
          },
          language: selectedLang,
          country: targetCountry.trim() || analysis.country,
          target,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast({
          type: "error",
          title: "Falha ao regenerar",
          message: data.error || "Não foi possível regenerar esta seção.",
        });
        return;
      }

      const { section, items } = data.result;
      if (section === "product" || section === "promotion" || section === "benefits") {
        setHeadlines((prev) => ({ ...(prev || {}), [section]: items }));
      } else if (section === "descriptions") {
        setDescriptions(items);
      } else if (section === "sitelinks") {
        setSitelinks(items);
      }

      showToast({
        type: "success",
        title: "Seção regenerada",
        message: "Os demais resultados foram preservados.",
      });
    } catch {
      showToast({
        type: "error",
        title: "Erro ao regenerar",
        message: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setRegeneratingTarget(null);
    }
  };

  const handleUpdateHeadline = (groupKey, index, value, field = "original") => {
    setHeadlines((prev) => {
      if (!prev) return prev;
      const updatedGroup = [...(prev[groupKey] || [])];
      const current = updatedGroup[index];
      if (current && typeof current === "object") {
        updatedGroup[index] = { ...current, [field]: value };
      } else {
        updatedGroup[index] = value;
      }
      return { ...prev, [groupKey]: updatedGroup };
    });
  };

  const handleUpdateDescription = (index, value, field = "original") => {
    setDescriptions((prev) => {
      if (!prev) return prev;
      const updated = [...prev];
      const current = updated[index];
      if (current && typeof current === "object") {
        updated[index] = { ...current, [field]: value };
      } else {
        updated[index] = value;
      }
      return updated;
    });
  };

  const handleUpdateSitelink = (index, field, value) => {
    setSitelinks((prev) => {
      if (!prev) return prev;
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        [field]: value,
        ...(field === "url" ? { isRepeatedUrl: false } : {}),
      };
      return updated;
    });
  };

  const handleCopyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast({
        type: "success",
        title: "Copiado!",
        message: "Texto copiado para a área de transferência.",
      });
    } catch {
      showToast({
        type: "error",
        title: "Erro ao copiar",
        message: "Não foi possível acessar a área de transferência.",
      });
    }
  };

  const handleCopyBatch = async (text, label, hasInvalid) => {
    if (hasInvalid) {
      showToast({
        type: "warning",
        title: "Correção necessária",
        message: `Existem itens em "${label}" fora dos limites do Google Ads. Ajuste-os antes de exportar.`,
      });
      return;
    }
    await handleCopyText(text);
  };

  const handleSave = async () => {
    if (!analysis || !headlines || !descriptions || !sitelinks) return;
    setSaving(true);

    try {
      const selectedLang =
        language === "auto" ? analysis.language || "pt-BR" : language;
      const resolvedProduct =
        productName.trim() || analysis.productName || "Produto sem nome";

      const isUpdate = Boolean(savedId);
      const endpoint = isUpdate
        ? `/api/ad-generator/history/${savedId}`
        : "/api/ad-generator/history";

      const res = await fetch(endpoint, {
        method: isUpdate ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_url: analysis.sourceUrl,
          product_name: resolvedProduct,
          target_country: targetCountry.trim() || analysis.country || null,
          language: selectedLang,
          analysis_json: analysis,
          headlines_json: headlines,
          descriptions_json: descriptions,
          sitelinks_json: sitelinks,
          policy_warnings_json: analysis.policyWarnings || [],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast({
          type: "error",
          title: "Erro ao salvar",
          message: data.error || "Não foi possível salvar no histórico.",
        });
        return;
      }

      setSavedId(data.item.id);
      await loadHistory();
      showToast({
        type: "success",
        title: isUpdate ? "Geração atualizada" : "Geração salva no histórico",
        message: "Você poderá consultar ou editar este anúncio quando quiser.",
      });
    } catch {
      showToast({
        type: "error",
        title: "Erro ao salvar",
        message: "Falha de comunicação ao salvar geração.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadFromHistory = (item) => {
    setUrl(item.source_url || "");
    setProductName(item.product_name || "");
    setTargetCountry(item.target_country || "");
    setLanguage(item.language || "pt-BR");
    setAnalysis(item.analysis_json || { sourceUrl: item.source_url });
    setHeadlines(item.headlines_json || { product: [], promotion: [], benefits: [] });
    setDescriptions(item.descriptions_json || []);
    setSitelinks(item.sitelinks_json || []);
    setSavedId(item.id);
    setViewMode("generator");
    showToast({
      type: "info",
      title: "Geração carregada",
      message: `Editando anúncios salvos de "${item.product_name}".`,
    });
  };

  const handleCopyHistoryItem = async (item) => {
    const h = item.headlines_json || {};
    const formatEntry = (entry) => {
      const orig = extractOriginalText(entry);
      const pt = extractPtText(entry);
      return pt && pt !== orig ? `${orig}  [PT: ${pt}]` : orig;
    };
    const allHeadlines = [
      ...(h.product || []),
      ...(h.promotion || []),
      ...(h.benefits || []),
    ].map(formatEntry);
    const allDescriptions = (item.descriptions_json || []).map(formatEntry);
    const allSitelinks = (item.sitelinks_json || []).map(
      (sl, idx) =>
        `Sitelink ${idx + 1}: ${sl.title} | ${sl.description1} | ${sl.description2} | ${sl.url}`
    );

    const payload = [
      `=== TÍTULOS (${allHeadlines.length}) ===`,
      ...allHeadlines,
      "",
      `=== DESCRIÇÕES (${allDescriptions.length}) ===`,
      ...allDescriptions,
      "",
      `=== SITELINKS (${allSitelinks.length}) ===`,
      ...allSitelinks,
    ].join("\n");

    await handleCopyText(payload);
  };

  const handleDeleteHistory = async (id) => {
    try {
      const res = await fetch(`/api/ad-generator/history/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast({
          type: "error",
          title: "Erro ao excluir",
          message: data.error || "Não foi possível excluir o item.",
        });
        return;
      }
      if (savedId === id) setSavedId(null);
      setHistoryItems((prev) => prev.filter((it) => it.id !== id));
      showToast({
        type: "success",
        title: "Excluído",
        message: "Geração removida do histórico.",
      });
    } catch {
      showToast({
        type: "error",
        title: "Erro ao excluir",
        message: "Falha de comunicação ao excluir.",
      });
    }
  };

  const allowedUrls = analysis
    ? [
        analysis.sourceUrl,
        ...(analysis.internalLinks || []).map((l) => l.url),
      ]
    : [];

  return (
    <AppLayout title="Títulos, descrições e sitelinks">
      <div className="space-y-6 bg-[#F7F9FC] rounded-2xl">
        {/* Cabeçalho da página */}
        <div className="bg-gradient-to-r from-[#123B70] to-[#1769C2] rounded-2xl p-6 text-white shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-[#FFFFFF] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#54A3F7]" />
              Google Ads Search • IA Contextual
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Títulos, descrições e sitelinks
            </h1>
            <p className="text-xs sm:text-sm text-white/85 max-w-2xl">
              Crie anúncios de Google Ads com inteligência artificial, analisando
              diretamente a página de vendas do seu produto.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("generator")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                viewMode === "generator"
                  ? "bg-white text-[#123B70] shadow-sm"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              Gerador
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode("history");
                loadHistory();
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                viewMode === "history"
                  ? "bg-white text-[#123B70] shadow-sm"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Histórico ({historyItems.length})
            </button>
          </div>
        </div>

        {viewMode === "history" ? (
          <HistoryPanel
            items={historyItems}
            loading={loadingHistory}
            onLoad={handleLoadFromHistory}
            onCopyAll={handleCopyHistoryItem}
            onDelete={handleDeleteHistory}
          />
        ) : (
          <>
            {/* Área de entrada da página do produto */}
            <form
              onSubmit={handleAnalyze}
              className="bg-white border border-[#E4ECF6] rounded-2xl shadow-card p-5 sm:p-6 space-y-4"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5">
                  <label className="block text-xs font-bold text-[#123B70] mb-1.5">
                    URL da página de vendas *
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://exemplo.com/produto"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="w-full rounded-xl border border-[#E4ECF6] bg-[#F7F9FC] focus:bg-white px-3.5 py-2.5 text-sm text-[#123B70] focus:border-[#1769C2] focus:outline-none"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label className="block text-xs font-bold text-[#123B70] mb-1.5">
                    Nome do produto (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Preenchido após análise"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="w-full rounded-xl border border-[#E4ECF6] bg-[#F7F9FC] focus:bg-white px-3.5 py-2.5 text-sm text-[#123B70] focus:border-[#1769C2] focus:outline-none"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-xs font-bold text-[#123B70] mb-1.5">
                    País de destino (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Polônia, Itália..."
                    value={targetCountry}
                    onChange={(e) => setTargetCountry(e.target.value)}
                    className="w-full rounded-xl border border-[#E4ECF6] bg-[#F7F9FC] focus:bg-white px-3.5 py-2.5 text-sm text-[#123B70] focus:border-[#1769C2] focus:outline-none"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-xs font-bold text-[#123B70] mb-1.5">
                    Idioma do anúncio
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-xl border border-[#E4ECF6] bg-[#F7F9FC] focus:bg-white px-3 py-2.5 text-sm text-[#123B70] focus:border-[#1769C2] focus:outline-none"
                  >
                    <option value="auto">Detectar automaticamente</option>
                    {AD_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#4A5D78]">
                  A página é acessada com segurança no servidor. Nenhuma
                  informação ausente será inventada.
                </p>
                <Button
                  type="submit"
                  disabled={analyzing}
                  className="bg-[#1769C2] hover:bg-[#123B70] text-white shrink-0"
                  icon={analyzing ? Loader2 : Search}
                >
                  {analyzing
                    ? "Analisando página..."
                    : "Analisar página do produto"}
                </Button>
              </div>
            </form>

            {errorBanner && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3 text-sm text-rose-800">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Não foi possível concluir a etapa</p>
                  <p className="text-xs mt-0.5">{errorBanner}</p>
                </div>
              </div>
            )}

            {/* Resumo da Análise */}
            <AnalysisSummaryCard
              analysis={analysis}
              generating={generating}
              onGenerateAll={handleGenerateAll}
            />

            {/* Resultados Gerados */}
            {headlines && descriptions && sitelinks && (
              <AdResultsPanel
                headlines={headlines}
                descriptions={descriptions}
                sitelinks={sitelinks}
                onUpdateHeadline={handleUpdateHeadline}
                onUpdateDescription={handleUpdateDescription}
                onUpdateSitelink={handleUpdateSitelink}
                onCopyText={handleCopyText}
                onCopyBatch={handleCopyBatch}
                onRegenerate={handleRegenerate}
                regeneratingTarget={regeneratingTarget}
                onSave={handleSave}
                saving={saving}
                savedId={savedId}
                allowedUrls={allowedUrls}
              />
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
