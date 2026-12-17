"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import AppLayout from "@/components/layout/AppLayout";
import MetricCard from "@/components/ui/MetricCard";
import PeriodFilter from "@/components/ui/PeriodFilter";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { DASHBOARD_PERIODS } from "@/lib/dashboard/dateRange";
import { formatNumber, formatPercent } from "@/lib/utils";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Users,
  UserCheck,
  Clock,
  Activity,
  ArrowDownCircle,
  MousePointer,
  Percent,
  Code2,
  Copy,
  Check,
  RefreshCw,
  AlertTriangle,
  Save,
  ShieldCheck,
  FileCode2,
} from "lucide-react";

function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function DistributionChart({ title, subtitle, data = [], color, loading }) {
  const hasData = data.some((d) => d.count > 0);

  return (
    <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card flex flex-col justify-between">
      <div className="mb-4">
        <h3 className="text-base font-extrabold text-[#162846]">{title}</h3>
        <p className="text-xs text-[#8EA4C7] mt-0.5 font-medium">{subtitle}</p>
      </div>

      {loading ? (
        <div className="h-56 rounded-2xl bg-[#F4F7FC] animate-pulse" />
      ) : !hasData ? (
        <div className="h-56 rounded-2xl bg-[#F8FAFD] border border-dashed border-[#E4ECF6] flex items-center justify-center text-center p-6">
          <p className="text-xs font-semibold text-[#8EA4C7]">
            Sem dados suficientes neste período.
          </p>
        </div>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#F0F4FA"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                stroke="#8EA4C7"
                fontSize={11}
                fontWeight={600}
                tickLine={false}
                axisLine={{ stroke: "#E4ECF6" }}
              />
              <YAxis
                stroke="#8EA4C7"
                fontSize={11}
                fontWeight={600}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip
                formatter={(value) => [formatNumber(value), "Visitantes"]}
                contentStyle={{
                  borderRadius: "12px",
                  borderColor: "#E4ECF6",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="count" fill={color} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export default function RastreamentoPresellPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState("panel");

  // Filtros do painel
  const [period, setPeriod] = useState(DASHBOARD_PERIODS.LAST_7_DAYS);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedCustomRange, setAppliedCustomRange] = useState(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState("TODAS");

  // Dados reais
  const [stats, setStats] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Configuração & Instalação
  const [installCampaignId, setInstallCampaignId] = useState("");
  const [referenceSeconds, setReferenceSeconds] = useState(60);
  const [savingRef, setSavingRef] = useState(false);
  const [ctaSelector, setCtaSelector] = useState("");
  const [consentRequired, setConsentRequired] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const fetchStats = useCallback(
    async ({ showSuccessToast = false } = {}) => {
      if (
        period === DASHBOARD_PERIODS.CUSTOM &&
        (!appliedCustomRange?.start || !appliedCustomRange?.end)
      ) {
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          campaign_id: selectedCampaignId,
          period,
        });
        if (period === DASHBOARD_PERIODS.CUSTOM && appliedCustomRange) {
          params.set("startDate", appliedCustomRange.start);
          params.set("endDate", appliedCustomRange.end);
        }

        const res = await fetch(`/api/presell/stats?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(
            data?.error || "Erro ao carregar estatísticas de presell."
          );
        }

        setStats(data.stats);
        const camps = data.campaigns || [];
        setCampaigns(camps);

        if (!installCampaignId && camps.length > 0) {
          setInstallCampaignId(camps[0].id);
          setReferenceSeconds(camps[0].presell_reference_seconds || 60);
        }

        if (showSuccessToast) {
          showToast({
            title: "Dados atualizados",
            message: "Métricas de presell sincronizadas com o banco.",
            type: "success",
          });
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [
      selectedCampaignId,
      period,
      appliedCustomRange,
      installCampaignId,
      showToast,
    ]
  );

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleInstallCampaignChange = (id) => {
    setInstallCampaignId(id);
    const camp = campaigns.find((c) => c.id === id);
    if (camp) {
      setReferenceSeconds(camp.presell_reference_seconds || 60);
    }
  };

  const handleSaveReferenceTime = async (e) => {
    e.preventDefault();
    if (!installCampaignId) return;

    setSavingRef(true);
    try {
      const res = await fetch("/api/presell/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaign_id: installCampaignId,
          presell_reference_seconds: Number(referenceSeconds),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao salvar tempo de referência.");
      }
      showToast({
        title: "Configuração salva",
        message: `Tempo de referência definido para ${data.campaign.presell_reference_seconds}s.`,
        type: "success",
      });
      fetchStats();
    } catch (err) {
      showToast({
        title: "Erro ao salvar",
        message: err.message,
        type: "error",
      });
    } finally {
      setSavingRef(false);
    }
  };

  const appOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://pandoratracking.vercel.app";

  const generatedScriptTag = useMemo(() => {
    const campId = installCampaignId || "ID_DA_CAMPANHA";
    const attrs = [
      `async`,
      `src="${appOrigin}/tracking.js"`,
      `data-campaign="${campId}"`,
      `data-ref-time="${referenceSeconds || 60}"`,
    ];
    if (ctaSelector.trim()) {
      attrs.push(`data-cta-selector="${ctaSelector.trim()}"`);
    }
    if (consentRequired) {
      attrs.push(`data-consent-required="true"`);
    }
    return `<script ${attrs.join(" ")}></script>`;
  }, [appOrigin, installCampaignId, referenceSeconds, ctaSelector, consentRequired]);

  const handleCopyScript = () => {
    navigator.clipboard.writeText(generatedScriptTag);
    setCopiedScript(true);
    showToast({
      title: "Script copiado",
      message: "Tag de rastreamento copiada para a área de transferência.",
      type: "success",
    });
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const metrics = stats?.metrics;
  const lastActivity = stats?.lastActivity;
  const campaignStatusMap = useMemo(() => {
    const map = new Map();
    for (const item of stats?.campaignStatuses || []) {
      map.set(item.campaignId, item);
    }
    return map;
  }, [stats?.campaignStatuses]);

  const selectedInstallStatus = installCampaignId
    ? campaignStatusMap.get(installCampaignId) || null
    : lastActivity;
  const selectedInstallCampaignName =
    campaigns.find((c) => c.id === installCampaignId)?.name || "Campanha selecionada";

  return (
    <AppLayout title="Presell Tracking">
      <div className="space-y-6 sm:space-y-8">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#162846] tracking-tight">
              Presell Tracking
            </h1>
            <p className="text-xs sm:text-sm text-[#8EA4C7] mt-1 font-medium">
              Monitore permanência, profundidade de rolagem e cliques em CTA nas suas páginas de presell externas.
            </p>
          </div>

          <Button
            variant="outline"
            size="md"
            icon={RefreshCw}
            onClick={() => fetchStats({ showSuccessToast: true })}
            disabled={loading}
          >
            Atualizar
          </Button>
        </div>

        {/* Abas */}
        <div className="inline-flex items-center p-1.5 bg-white border border-[#E4ECF6] rounded-2xl shadow-card gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("panel")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "panel"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <Activity className="w-4 h-4" />
            Painel de Presell
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("install")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "install"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <Code2 className="w-4 h-4" />
            Configuração e Instalação
          </button>
        </div>

        {/* Alerta de erro */}
        {error && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 text-xs text-rose-800">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => fetchStats()}>
              Tentar novamente
            </Button>
          </div>
        )}

        {activeTab === "panel" ? (
          <div className="space-y-6">
            {/* Filtros: Campanha e Período */}
            <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
              <div className="w-full xl:w-72">
                <select
                  aria-label="Filtrar por campanha"
                  value={selectedCampaignId}
                  onChange={(e) => setSelectedCampaignId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-2xl border border-[#E4ECF6] bg-white shadow-card focus:outline-none focus:ring-2 focus:ring-[#3A76F0] text-[#162846] font-semibold"
                >
                  <option value="TODAS">Todas as campanhas</option>
                  {campaigns.map((camp) => (
                    <option key={camp.id} value={camp.id}>
                      {camp.name}
                    </option>
                  ))}
                </select>
              </div>

              <PeriodFilter
                currentPeriod={period}
                onSelectPeriod={(next) => {
                  setPeriod(next);
                  if (next !== DASHBOARD_PERIODS.CUSTOM) {
                    setAppliedCustomRange(null);
                  }
                }}
                customStart={customStart}
                customEnd={customEnd}
                onCustomDateChange={(field, val) => {
                  if (field === "start") setCustomStart(val);
                  if (field === "end") setCustomEnd(val);
                }}
                onApplyCustomRange={() => {
                  if (customStart && customEnd) {
                    setAppliedCustomRange({
                      start: customStart,
                      end: customEnd,
                    });
                  }
                }}
              />
            </div>

            {/* 7 Indicadores Principais */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                loading={loading}
                title="Total de visitantes"
                value={formatNumber(metrics?.totalVisitors ?? 0)}
                icon={Users}
                description="Visitas registradas na presell"
              />
              <MetricCard
                loading={loading}
                title="Visitantes únicos"
                value={formatNumber(metrics?.uniqueVisitors ?? 0)}
                icon={UserCheck}
                description="Identificados via visitor_id"
              />
              <MetricCard
                loading={loading}
                title="Tempo médio de permanência"
                value={`${metrics?.avgTimeSeconds ?? 0}s`}
                icon={Clock}
                description="Tempo ativo médio por visita"
              />
              <MetricCard
                loading={loading}
                title="Percentual médio de permanência"
                value={formatPercent(metrics?.avgStayPercentage ?? 0, 1)}
                icon={Activity}
                description="Relativo ao tempo de referência"
              />
              <MetricCard
                loading={loading}
                title="Profundidade média de rolagem"
                value={formatPercent(metrics?.avgScrollPercentage ?? 0, 1)}
                icon={ArrowDownCircle}
                description="Média de scroll atingido"
              />
              <MetricCard
                loading={loading}
                title="Cliques nos CTAs"
                value={formatNumber(metrics?.totalCtaClicks ?? 0)}
                icon={MousePointer}
                description="Botões e links de checkout"
              />
              <MetricCard
                loading={loading}
                title="Taxa de clique nos CTAs"
                value={formatPercent(metrics?.ctaCtr ?? 0, 2)}
                icon={Percent}
                description="(Cliques CTA / Visitantes) × 100"
              />
            </div>

            {/* Gráficos de Distribuição */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <DistributionChart
                title="Distribuição por faixa de permanência"
                subtitle="Quantidade de visitantes agrupados pelo tempo ativo na presell."
                data={stats?.stayDistribution || []}
                color="#3A76F0"
                loading={loading}
              />
              <DistributionChart
                title="Distribuição por profundidade de rolagem"
                subtitle="Quantidade de visitantes agrupados pela profundidade máxima de scroll."
                data={stats?.scrollDistribution || []}
                color="#1E355B"
                loading={loading}
              />
            </div>

            {/* Cliques Recentes em CTA */}
            <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
              <div className="p-6 border-b border-[#E4ECF6] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-[#162846]">
                    Cliques recentes nos CTAs
                  </h3>
                  <p className="text-xs text-[#8EA4C7] mt-0.5 font-medium">
                    Eventos de clique capturados via data-pandora-cta, seletores CSS ou links de checkout.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#8EA4C7]">
                  {(stats?.recentCtaClicks || []).length} registro(s)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm min-w-[700px]">
                  <thead className="bg-[#F8FAFD] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
                    <tr>
                      <th className="py-3.5 px-5">Texto do botão</th>
                      <th className="py-3.5 px-4">Elemento / ID</th>
                      <th className="py-3.5 px-4">Campanha</th>
                      <th className="py-3.5 px-4">Click ID</th>
                      <th className="py-3.5 px-5">Data e hora</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
                    {(stats?.recentCtaClicks || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 px-6 text-center text-xs text-[#8EA4C7]">
                          Nenhum clique em CTA registrado no período selecionado.
                        </td>
                      </tr>
                    ) : (
                      stats.recentCtaClicks.map((item) => (
                        <tr key={item.id} className="hover:bg-[#F4F7FC]/70">
                          <td className="py-3.5 px-5 font-bold text-[#162846]">
                            {item.buttonText}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#3A76F0]">
                            {item.elementId}
                          </td>
                          <td className="py-3.5 px-4">{item.campaignName}</td>
                          <td className="py-3.5 px-4 font-mono text-xs">
                            {item.clickId || "—"}
                          </td>
                          <td className="py-3.5 px-5 text-xs text-[#8EA4C7] font-semibold">
                            {formatDateTime(item.createdAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* Aba Configuração e Instalação */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Configurações e Tag */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-5">
                <div className="border-b border-[#E4ECF6] pb-3">
                  <h2 className="text-base font-extrabold text-[#162846]">
                    Configurar script da campanha
                  </h2>
                  <p className="text-xs text-[#8EA4C7] mt-0.5 font-medium">
                    Defina o tempo de referência para o cálculo de permanência e gere a tag única.
                  </p>
                </div>

                <form onSubmit={handleSaveReferenceTime} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#162846] mb-1.5">
                        Campanha
                      </label>
                      <select
                        value={installCampaignId}
                        onChange={(e) =>
                          handleInstallCampaignChange(e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
                      >
                        {campaigns.length === 0 ? (
                          <option value="">Nenhuma campanha cadastrada</option>
                        ) : (
                          campaigns.map((camp) => (
                            <option key={camp.id} value={camp.id}>
                              {camp.name}
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#162846] mb-1.5">
                        Tempo de referência (segundos)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={5}
                          max={3600}
                          required
                          value={referenceSeconds}
                          onChange={(e) => setReferenceSeconds(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
                        />
                        <Button
                          type="submit"
                          variant="primary"
                          size="md"
                          icon={Save}
                          disabled={savingRef || !installCampaignId}
                        >
                          {savingRef ? "..." : "Salvar"}
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-[#162846] mb-1.5">
                        Seletor CSS de CTA (opcional)
                      </label>
                      <input
                        type="text"
                        value={ctaSelector}
                        onChange={(e) => setCtaSelector(e.target.value)}
                        placeholder="Ex: .btn-comprar, #cta-principal"
                        className="w-full px-3.5 py-2 text-xs text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
                      />
                    </div>

                    <div className="flex items-end pb-1.5">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-[#162846] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={consentRequired}
                          onChange={(e) => setConsentRequired(e.target.checked)}
                          className="w-4 h-4 rounded border-[#E4ECF6] text-[#3A76F0] focus:ring-[#3A76F0]"
                        />
                        Exigir consentimento (GDPR) antes de coletar
                      </label>
                    </div>
                  </div>
                </form>

                {/* Código Gerado */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#162846]">
                      Tag de instalação única
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={copiedScript ? Check : Copy}
                      onClick={handleCopyScript}
                    >
                      {copiedScript ? "Copiado!" : "Copiar script"}
                    </Button>
                  </div>
                  <pre className="p-4 rounded-2xl bg-[#162846] text-[#E4ECF6] text-xs font-mono overflow-x-auto leading-relaxed">
                    {generatedScriptTag}
                  </pre>
                </div>
              </div>

              {/* Instruções HTML e WordPress */}
              <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-4">
                <div className="flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-[#3A76F0]" />
                  <h3 className="text-base font-extrabold text-[#162846]">
                    Instruções de instalação
                  </h3>
                </div>

                <div className="space-y-3 text-xs text-[#4A5D78] leading-relaxed">
                  <div className="p-3.5 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6]">
                    <p className="font-bold text-[#162846] mb-1">
                      1. Páginas HTML estáticas (ex: GitHub Pages, S3, VPS)
                    </p>
                    <p>
                      Cole a tag <code>&lt;script&gt;</code> acima antes do fechamento da tag{" "}
                      <code>&lt;/head&gt;</code> ou <code>&lt;/body&gt;</code> da sua presell. Para marcar botões de CTA, adicione o atributo{" "}
                      <code>data-pandora-cta=&quot;cta_principal&quot;</code> no botão ou link.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6]">
                    <p className="font-bold text-[#162846] mb-1">
                      2. WordPress (Elementor / WPCode / Tema)
                    </p>
                    <p>
                      No WordPress, instale o plugin gratuito <strong>WPCode</strong> (ou use o widget HTML do Elementor) e cole a tag no bloco <strong>Footer</strong> ou <strong>Header</strong> da página de presell.
                    </p>
                  </div>

                  {consentRequired && (
                    <div className="p-3.5 rounded-xl bg-[#EDF4FE] border border-[#3A76F0]/20 text-[#1E355B]">
                      <p className="font-bold mb-1 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#3A76F0]" />
                        Modo GDPR ativado
                      </p>
                      <p>
                        O script aguardará consentimento antes de armazenar <code>visitor_id</code> e enviar eventos. Quando o visitante aceitar o banner de cookies, execute{" "}
                        <code>window.PandoraTracking.grantConsent()</code>.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Verificação de Atividade */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-4">
                <div className="flex items-center justify-between border-b border-[#E4ECF6] pb-3">
                  <div>
                    <h3 className="text-base font-extrabold text-[#162846]">
                      Status do script
                    </h3>
                    <p className="text-xs text-[#8EA4C7] mt-0.5">
                      Status da campanha selecionada ao lado.
                    </p>
                  </div>
                  <Badge
                    variant={selectedInstallStatus ? "success" : "warning"}
                    dot
                    size="sm"
                  >
                    {selectedInstallStatus ? "Recebendo eventos" : "Aguardando eventos"}
                  </Badge>
                </div>

                {selectedInstallStatus ? (
                  <div className="space-y-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6]">
                      <span className="text-[#8EA4C7] block">
                        Último evento registrado
                      </span>
                      <strong className="text-sm text-[#162846] font-mono">
                        {selectedInstallStatus.eventType}
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6]">
                      <span className="text-[#8EA4C7] block">Campanha</span>
                      <strong className="text-[#162846]">
                        {selectedInstallStatus.campaignName || selectedInstallCampaignName}
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6]">
                      <span className="text-[#8EA4C7] block">Data e horário</span>
                      <strong className="text-[#162846]">
                        {formatDateTime(selectedInstallStatus.createdAt)}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-xl bg-[#F8FAFD] border border-dashed border-[#E4ECF6] text-center text-xs text-[#8EA4C7]">
                    Nenhum evento recebido para <strong>{selectedInstallCampaignName}</strong> ainda. Instale o script na presell dessa campanha, acesse a página e clique em <strong>Verificar agora</strong>.
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  icon={RefreshCw}
                  onClick={() => fetchStats({ showSuccessToast: true })}
                  className="w-full justify-center"
                >
                  Verificar agora
                </Button>

                {campaigns.length > 0 && (
                  <div className="pt-3 border-t border-[#E4ECF6] space-y-2">
                    <p className="text-xs font-bold text-[#162846]">
                      Status em todas as campanhas ({campaigns.length})
                    </p>
                    <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                      {campaigns.map((camp) => {
                        const statusItem = campaignStatusMap.get(camp.id);
                        const isSelected = camp.id === installCampaignId;
                        return (
                          <button
                            key={camp.id}
                            type="button"
                            onClick={() => handleInstallCampaignChange(camp.id)}
                            className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                              isSelected
                                ? "bg-[#EDF4FE] border-[#3A76F0]/40"
                                : "bg-[#F8FAFD] border-[#E4ECF6] hover:bg-[#F4F7FC]"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#162846] truncate">
                                {camp.name}
                              </p>
                              <p className="text-[11px] text-[#8EA4C7] truncate">
                                {statusItem
                                  ? `${statusItem.eventType} • ${formatDateTime(statusItem.createdAt)}`
                                  : "Sem eventos registrados"}
                              </p>
                            </div>
                            <Badge
                              variant={statusItem ? "success" : "warning"}
                              dot
                              size="sm"
                            >
                              {statusItem ? "Ativo" : "Aguardando"}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
