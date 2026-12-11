"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import MetricCard from "@/components/ui/MetricCard";
import PeriodFilter from "@/components/ui/PeriodFilter";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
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
  Clock,
  Activity,
  ArrowDownCircle,
  MousePointer,
  Percent,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

export default function AnalisePresellsPage() {
  const [period, setPeriod] = useState(DASHBOARD_PERIODS.LAST_30_DAYS);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedCustomRange, setAppliedCustomRange] = useState(null);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (
      period === DASHBOARD_PERIODS.CUSTOM &&
      (!appliedCustomRange?.start || !appliedCustomRange?.end)
    ) {
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({ period });
      if (period === DASHBOARD_PERIODS.CUSTOM && appliedCustomRange) {
        params.set("startDate", appliedCustomRange.start);
        params.set("endDate", appliedCustomRange.end);
      }

      const res = await fetch(`/api/analytics/presells?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = await res.json();
      if (res.ok && payload.ok) {
        setData(payload.data);
      }
    } finally {
      setLoading(false);
    }
  }, [period, appliedCustomRange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = data?.summary;
  const stayBuckets = data?.stayBuckets || [];
  const comparison = data?.campaignComparison || [];
  const lowEngagementCampaigns = comparison.filter((c) => c.lowEngagementAlert);

  return (
    <AppLayout title="Análise das Presells">
      <div className="space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70]">
              Análise de Comportamento nas Presells
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 font-medium">
              Avalie tempo médio, percentual de permanência (em relação ao tempo de referência), profundidade de rolagem (scroll) e cliques em CTAs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PeriodFilter
              currentPeriod={period}
              onSelectPeriod={(p) => {
                setPeriod(p);
                if (p !== DASHBOARD_PERIODS.CUSTOM) setAppliedCustomRange(null);
              }}
              customStart={customStart}
              customEnd={customEnd}
              onCustomDateChange={(f, v) =>
                f === "start" ? setCustomStart(v) : setCustomEnd(v)
              }
              onApplyCustomRange={() => {
                if (customStart && customEnd) {
                  setAppliedCustomRange({ start: customStart, end: customEnd });
                }
              }}
            />
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadData}>
              Atualizar
            </Button>
          </div>
        </div>

        {/* Alerta de baixo engajamento */}
        {lowEngagementCampaigns.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900">
              <p className="font-bold">
                Campanhas com alto volume de cliques e baixo engajamento na presell:
              </p>
              <p className="mt-1">
                {lowEngagementCampaigns.map((c) => c.name).join(", ")}. Verifique velocidade da página, headline ou posicionamento do CTA.
              </p>
            </div>
          </div>
        )}

        {/* 6 KPIs de Presell */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <MetricCard
            title="Visitantes Únicos na Presell"
            value={loading ? "—" : formatNumber(summary?.unique_visitors ?? 0)}
            icon={Users}
            source="Tabela presell_events"
            loading={loading}
          />
          <MetricCard
            title="Tempo Médio de Permanência"
            value={
              loading
                ? "—"
                : summary?.avg_time_on_page !== null &&
                  summary?.avg_time_on_page !== undefined
                ? `${summary.avg_time_on_page.toFixed(1)}s`
                : "Indisponível"
            }
            unavailable={!loading && summary?.avg_time_on_page === null}
            icon={Clock}
            source="Soma dos tempos válidos ÷ visitas"
            loading={loading}
          />
          <MetricCard
            title="Percentual Médio de Permanência"
            value={
              loading
                ? "—"
                : summary?.avg_stay_percentage !== null &&
                  summary?.avg_stay_percentage !== undefined
                ? formatPercent(summary.avg_stay_percentage, 1)
                : "Indisponível"
            }
            unavailable={!loading && summary?.avg_stay_percentage === null}
            description="Calculado sobre o tempo de referência (≠ rolagem)"
            icon={Activity}
            source="Campo stay_percentage"
            loading={loading}
          />
          <MetricCard
            title="Profundidade Média de Rolagem"
            value={
              loading
                ? "—"
                : summary?.avg_scroll_percentage !== null &&
                  summary?.avg_scroll_percentage !== undefined
                ? formatPercent(summary.avg_scroll_percentage, 1)
                : "Indisponível"
            }
            unavailable={!loading && summary?.avg_scroll_percentage === null}
            description="Profundidade vertical da página (≠ permanência)"
            icon={ArrowDownCircle}
            source="Campo scroll_percentage"
            loading={loading}
          />
          <MetricCard
            title="Cliques em CTA"
            value={loading ? "—" : formatNumber(summary?.cta_clicks ?? 0)}
            icon={MousePointer}
            source="Eventos cta_click"
            loading={loading}
          />
          <MetricCard
            title="Taxa de Clique no CTA"
            value={
              loading
                ? "—"
                : summary?.cta_click_rate !== null &&
                  summary?.cta_click_rate !== undefined
                ? formatPercent(summary.cta_click_rate, 2)
                : "Indisponível"
            }
            unavailable={!loading && summary?.cta_click_rate === null}
            icon={Percent}
            source="Visitas com CTA ÷ visitantes únicos"
            loading={loading}
          />
        </div>

        {/* Gráfico: Visitantes por faixa de permanência */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card">
          <h3 className="text-base font-extrabold text-[#123B70]">
            Visitantes por Faixa de Permanência
          </h3>
          <p className="text-xs text-[#8EA4C7] mt-0.5 mb-4">
            Distribuição das visitas conforme o tempo ativo medido na presell.
          </p>
          {loading ? (
            <div className="h-56 bg-[#F4F7FC] rounded-2xl animate-pulse" />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stayBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAF2FC" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#123B70" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip formatter={(v) => [formatNumber(v), "Visitas"]} />
                  <Bar dataKey="count" fill="#1769C2" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Comparação entre campanhas */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
          <div className="p-5 border-b border-[#E4ECF6]">
            <h3 className="text-base font-extrabold text-[#123B70]">
              Comparação de Presell por Campanha
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4ECF6] bg-[#F7F9FC] text-[11px] font-bold uppercase text-[#8EA4C7]">
                  <th className="py-3 px-4">Campanha</th>
                  <th className="py-3 px-3 text-right">Cliques</th>
                  <th className="py-3 px-3 text-right">Visitantes Presell</th>
                  <th className="py-3 px-3 text-right">Tempo Médio</th>
                  <th className="py-3 px-3 text-right">Permanência (%)</th>
                  <th className="py-3 px-3 text-right">Rolagem (%)</th>
                  <th className="py-3 px-3 text-right">Cliques CTA</th>
                  <th className="py-3 px-3 text-right">Taxa CTA</th>
                  <th className="py-3 px-4">Diagnóstico</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4FA] text-xs">
                {comparison.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-[#8EA4C7]">
                      Sem dados de presell registrados no período.
                    </td>
                  </tr>
                ) : (
                  comparison.map((c) => (
                    <tr key={c.campaignId} className="hover:bg-[#F7F9FC]/60">
                      <td className="py-3 px-4 font-bold text-[#123B70]">{c.name}</td>
                      <td className="py-3 px-3 text-right">{formatNumber(c.clicks)}</td>
                      <td className="py-3 px-3 text-right">
                        {formatNumber(c.uniqueVisitors)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {c.avgTimeOnPage !== null ? `${c.avgTimeOnPage.toFixed(1)}s` : "—"}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {c.avgStayPercentage !== null
                          ? formatPercent(c.avgStayPercentage, 1)
                          : "—"}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {c.avgScrollPercentage !== null
                          ? formatPercent(c.avgScrollPercentage, 1)
                          : "—"}
                      </td>
                      <td className="py-3 px-3 text-right">{formatNumber(c.ctaClicks)}</td>
                      <td className="py-3 px-3 text-right font-bold text-[#1769C2]">
                        {c.ctaClickRate !== null ? formatPercent(c.ctaClickRate, 2) : "—"}
                      </td>
                      <td className="py-3 px-4">
                        {c.lowEngagementAlert ? (
                          <Badge variant="warning">Baixo engajamento</Badge>
                        ) : (
                          <Badge variant="success">Normal</Badge>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
