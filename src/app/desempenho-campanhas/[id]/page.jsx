"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppLayout from "@/components/layout/AppLayout";
import MetricCard from "@/components/ui/MetricCard";
import PeriodFilter from "@/components/ui/PeriodFilter";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { DASHBOARD_PERIODS } from "@/lib/dashboard/dateRange";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  ArrowLeft,
  MousePointerClick,
  Users,
  ShoppingBag,
  Coins,
  Wallet,
  TrendingUp,
  Percent,
  Target,
  RefreshCw,
} from "lucide-react";

export default function CampaignDetailPage() {
  const params = useParams();
  const campaignId = params?.id;

  const [period, setPeriod] = useState(DASHBOARD_PERIODS.LAST_30_DAYS);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedCustomRange, setAppliedCustomRange] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!campaignId) return;
    if (
      period === DASHBOARD_PERIODS.CUSTOM &&
      (!appliedCustomRange?.start || !appliedCustomRange?.end)
    ) {
      return;
    }

    setLoading(true);
    try {
      const qs = new URLSearchParams({ period });
      if (period === DASHBOARD_PERIODS.CUSTOM && appliedCustomRange) {
        qs.set("startDate", appliedCustomRange.start);
        qs.set("endDate", appliedCustomRange.end);
      }

      const res = await fetch(
        `/api/analytics/campaigns/${campaignId}?${qs.toString()}`,
        { cache: "no-store" }
      );
      const payload = await res.json();
      if (res.ok && payload.ok) {
        setData(payload.data);
      }
    } finally {
      setLoading(false);
    }
  }, [campaignId, period, appliedCustomRange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const campaign = data?.campaign;
  const kpis = data?.kpis;
  const currency = data?.currency || "USD";

  return (
    <AppLayout title={campaign?.name || "Detalhes da Campanha"}>
      <div className="space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div>
            <Link
              href="/desempenho-campanhas"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769C2] hover:text-[#123B70] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para Desempenho de Campanhas
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70]">
              {campaign?.name || "Carregando campanha..."}
            </h1>
            {campaign && (
              <p className="text-xs sm:text-sm text-[#64748B] mt-1 font-medium">
                Produto: <strong>{campaign.product_name}</strong> • Origem:{" "}
                <strong>{campaign.traffic_source}</strong> • Plataforma:{" "}
                <strong>{campaign.affiliate_platform?.name || "—"}</strong>
              </p>
            )}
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

        {/* KPIs da Campanha */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Cliques"
            value={loading ? "—" : formatNumber(kpis?.clicks ?? 0)}
            icon={MousePointerClick}
            loading={loading}
          />
          <MetricCard
            title="Visitantes Únicos"
            value={loading ? "—" : formatNumber(kpis?.unique_visitors ?? 0)}
            icon={Users}
            loading={loading}
          />
          <MetricCard
            title="Vendas Aprovadas"
            value={loading ? "—" : formatNumber(kpis?.approved_sales ?? 0)}
            icon={ShoppingBag}
            loading={loading}
          />
          <MetricCard
            title="Taxa de Conversão"
            value={
              loading
                ? "—"
                : kpis?.conversion_rate !== null
                ? formatPercent(kpis.conversion_rate, 2)
                : "Indisponível"
            }
            unavailable={!loading && kpis?.conversion_rate === null}
            icon={Percent}
            loading={loading}
          />
          <MetricCard
            title="Comissões"
            value={
              loading
                ? "—"
                : kpis?.commissions !== null
                ? formatCurrency(kpis.commissions, currency)
                : "Indisponível"
            }
            unavailable={!loading && kpis?.commissions === null}
            icon={Coins}
            loading={loading}
          />
          <MetricCard
            title="Investimento"
            value={
              loading
                ? "—"
                : kpis?.investment !== null
                ? formatCurrency(kpis.investment, currency)
                : "Indisponível"
            }
            unavailable={!loading && kpis?.investment === null}
            icon={Wallet}
            loading={loading}
          />
          <MetricCard
            title="Lucro Líquido Estimado"
            value={
              loading
                ? "—"
                : kpis?.net_profit !== null
                ? formatCurrency(kpis.net_profit, currency)
                : "Indisponível"
            }
            unavailable={!loading && kpis?.net_profit === null}
            badgeText="Estimado"
            icon={TrendingUp}
            loading={loading}
          />
          <MetricCard
            title="ROI / ROAS"
            value={
              loading
                ? "—"
                : kpis?.roi !== null
                ? `${formatPercent(kpis.roi, 1)} (${kpis.roas?.toFixed(2)}x)`
                : "Indisponível"
            }
            unavailable={!loading && kpis?.roi === null}
            badgeText="Estimado"
            icon={Target}
            loading={loading}
          />
        </div>

        {/* Gráfico temporal */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card">
          <h3 className="text-base font-extrabold text-[#123B70] mb-4">
            Evolução de Cliques e Vendas da Campanha
          </h3>
          {loading ? (
            <div className="h-64 bg-[#F4F7FC] rounded-2xl animate-pulse" />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.timeSeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAF2FC" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="clicks"
                    name="Cliques"
                    stroke="#54A3F7"
                    fill="#EAF2FC"
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    name="Vendas Aprovadas"
                    stroke="#123B70"
                    fill="#1769C2"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Presell + Histórico de Vendas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card">
            <h3 className="text-base font-extrabold text-[#123B70] mb-3">
              Métricas de Presell da Campanha
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F7F9FC]">
                <div className="text-[#8EA4C7] font-semibold">Visitantes Presell</div>
                <div className="text-lg font-extrabold text-[#123B70] mt-1">
                  {formatNumber(data?.presell?.unique_visitors ?? 0)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F9FC]">
                <div className="text-[#8EA4C7] font-semibold">Cliques em CTA</div>
                <div className="text-lg font-extrabold text-[#123B70] mt-1">
                  {formatNumber(data?.presell?.cta_clicks ?? 0)} (
                  {data?.presell?.cta_click_rate !== null &&
                  data?.presell?.cta_click_rate !== undefined
                    ? formatPercent(data.presell.cta_click_rate, 1)
                    : "—"}
                  )
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F9FC]">
                <div className="text-[#8EA4C7] font-semibold">Tempo Médio</div>
                <div className="text-lg font-extrabold text-[#123B70] mt-1">
                  {data?.presell?.avg_time_on_page !== null &&
                  data?.presell?.avg_time_on_page !== undefined
                    ? `${data.presell.avg_time_on_page.toFixed(1)}s`
                    : "Indisponível"}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F9FC]">
                <div className="text-[#8EA4C7] font-semibold">Rolagem Média</div>
                <div className="text-lg font-extrabold text-[#123B70] mt-1">
                  {data?.presell?.avg_scroll_percentage !== null &&
                  data?.presell?.avg_scroll_percentage !== undefined
                    ? formatPercent(data.presell.avg_scroll_percentage, 1)
                    : "Indisponível"}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card">
            <h3 className="text-base font-extrabold text-[#123B70] mb-3">
              Últimas Vendas da Campanha
            </h3>
            {!data?.recentSales?.length ? (
              <p className="text-xs text-[#8EA4C7]">
                Nenhuma venda registrada no período selecionado.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {data.recentSales.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FC] text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#123B70]">{s.product_name}</div>
                      <div className="text-[11px] text-[#8EA4C7]">
                        {new Date(s.sale_date).toLocaleString("pt-BR")} •{" "}
                        {s.affiliate_platform?.name || "—"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-extrabold text-[#123B70]">
                        {formatCurrency(s.commission_amount ?? s.sale_amount, s.currency)}
                      </div>
                      <Badge
                        variant={
                          s.sale_status === "APPROVED"
                            ? "success"
                            : s.sale_status === "PENDING"
                            ? "warning"
                            : "danger"
                        }
                      >
                        {s.sale_status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
