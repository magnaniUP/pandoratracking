"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AppLayout from "@/components/layout/AppLayout";
import MetricCard from "@/components/ui/MetricCard";
import PeriodFilter from "@/components/ui/PeriodFilter";
import Button from "@/components/ui/Button";
import GlobalFiltersBar from "@/components/dashboard/GlobalFiltersBar";
import DashboardChartsGrid from "@/components/dashboard/DashboardChartsGrid";
import RecentSalesTable from "@/components/dashboard/RecentSalesTable";
import { useToast } from "@/components/ui/Toast";
import { DASHBOARD_PERIODS, CHART_GRANULARITIES } from "@/lib/dashboard/dateRange";
import { formatNumber, formatCurrency, formatPercent } from "@/lib/utils";
import {
  MousePointerClick,
  Users,
  Eye,
  Pointer,
  ShoppingBag,
  CheckCircle2,
  Clock,
  RotateCcw,
  DollarSign,
  Coins,
  Wallet,
  TrendingUp,
  Percent,
  Target,
  BarChart2,
  Zap,
  RefreshCw,
  AlertTriangle,
  PlusCircle,
} from "lucide-react";

const INITIAL_FILTERS = {
  campaignId: "",
  productName: "",
  platformId: "",
  trafficSource: "",
  saleStatus: "",
  currency: "",
};

export default function DashboardPage() {
  const { showToast } = useToast();

  const [period, setPeriod] = useState(DASHBOARD_PERIODS.LAST_7_DAYS);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedCustomRange, setAppliedCustomRange] = useState(null);
  const [granularity, setGranularity] = useState(CHART_GRANULARITIES.DAILY);
  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("sale_date");
  const [sortOrder, setSortOrder] = useState("desc");

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboard = useCallback(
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
          period,
          granularity,
          page: String(page),
          pageSize: "8",
          sortBy,
          sortOrder,
        });

        if (period === DASHBOARD_PERIODS.CUSTOM && appliedCustomRange) {
          params.set("startDate", appliedCustomRange.start);
          params.set("endDate", appliedCustomRange.end);
        }

        Object.entries(filters).forEach(([key, value]) => {
          if (value) params.set(key, value);
        });

        const response = await fetch(`/api/dashboard?${params.toString()}`, {
          cache: "no-store",
        });
        const payload = await response.json();

        if (!response.ok || !payload.ok) {
          throw new Error(
            payload?.error || "Erro ao carregar indicadores do Dashboard."
          );
        }

        setDashboardData(payload.data);

        if (showSuccessToast) {
          showToast({
            title: "Dados atualizados",
            message: "Indicadores sincronizados com o Supabase PostgreSQL.",
            type: "success",
          });
        }
      } catch (err) {
        setError(
          err?.message ||
            "Não foi possível carregar os dados do Dashboard. Tente novamente."
        );
      } finally {
        setLoading(false);
      }
    },
    [period, appliedCustomRange, granularity, filters, page, sortBy, sortOrder, showToast]
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleSelectPeriod = (nextPeriod) => {
    setPage(1);
    setPeriod(nextPeriod);
    if (nextPeriod !== DASHBOARD_PERIODS.CUSTOM) {
      setAppliedCustomRange(null);
    }
  };

  const handleCustomDateChange = (field, value) => {
    if (field === "start") setCustomStart(value);
    if (field === "end") setCustomEnd(value);
  };

  const handleApplyCustomRange = () => {
    if (!customStart || !customEnd) return;
    setPage(1);
    setAppliedCustomRange({ start: customStart, end: customEnd });
  };

  const handleFilterChange = (key, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  const handleSort = (field) => {
    setPage(1);
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
  };

  const kpis = dashboardData?.kpis;
  const currency = dashboardData?.currency || "USD";
  const currencyState = dashboardData?.currencyState;

  const formatMoneyKpi = (kpi) => {
    if (!kpi || !kpi.available || kpi.value === null || kpi.value === undefined) {
      return "Indisponível";
    }
    return formatCurrency(kpi.value, currency);
  };

  return (
    <AppLayout title="Dashboard">
      <div className="space-y-6 sm:space-y-7">
        {/* Cabeçalho do Dashboard */}
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70] tracking-tight">
              Dashboard Avançado
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 font-medium">
              Análise consolidada de cliques, presells, vendas, comissões, investimentos e ROI com dados reais.
            </p>
          </div>

          <div className="flex flex-wrap items-start gap-2.5">
            <PeriodFilter
              currentPeriod={period}
              onSelectPeriod={handleSelectPeriod}
              customStart={customStart}
              customEnd={customEnd}
              onCustomDateChange={handleCustomDateChange}
              onApplyCustomRange={handleApplyCustomRange}
            />
            <Link href="/investimentos">
              <Button variant="secondary" size="sm" icon={PlusCircle}>
                Lançar Investimento
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => fetchDashboard({ showSuccessToast: true })}
              loading={loading}
            >
              Atualizar
            </Button>
          </div>
        </div>

        {/* Filtros Globais */}
        <GlobalFiltersBar
          filters={filters}
          onChange={handleFilterChange}
          onReset={handleResetFilters}
          options={dashboardData?.filterOptions || {}}
        />

        {/* Alerta de Múltiplas Moedas */}
        {currencyState?.hasMultipleCurrencies && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-amber-900">
                  Múltiplas moedas detectadas ({currencyState.currencies.join(", ")})
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  O sistema não soma moedas diferentes sem conversão cambial. Selecione uma moeda no filtro acima para consolidar faturamento, comissões, lucro, ROI e ROAS.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(currencyState.salesTotalsByCurrency || {}).map(([curr, val]) => (
                <span
                  key={`sale-${curr}`}
                  className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-xs font-bold text-amber-900"
                >
                  Comissões {curr}: {formatCurrency(val, curr)}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Erro */}
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-rose-800 text-sm font-semibold">
              <AlertTriangle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => fetchDashboard()}>
              Tentar novamente
            </Button>
          </div>
        )}

        {/* 16 Indicadores Principais */}
        <section aria-label="Indicadores principais">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Total de Cliques */}
            <MetricCard
              title="Total de Cliques"
              value={loading ? "—" : formatNumber(kpis?.clicks?.value ?? 0)}
              variation={kpis?.clicks?.variation?.formatted}
              isPositive={kpis?.clicks?.variation?.isPositive ?? true}
              icon={MousePointerClick}
              source={kpis?.clicks?.source}
              loading={loading}
            />

            {/* 2. Visitantes Únicos */}
            <MetricCard
              title="Visitantes Únicos"
              value={loading ? "—" : formatNumber(kpis?.unique_visitors?.value ?? 0)}
              variation={kpis?.unique_visitors?.variation?.formatted}
              isPositive={kpis?.unique_visitors?.variation?.isPositive ?? true}
              icon={Users}
              source={kpis?.unique_visitors?.source}
              loading={loading}
            />

            {/* 3. Visitantes de Presell */}
            <MetricCard
              title="Visitantes de Presell"
              value={
                loading
                  ? "—"
                  : kpis?.presell_visitors?.available
                  ? formatNumber(kpis.presell_visitors.value)
                  : "Indisponível"
              }
              unavailable={!loading && !kpis?.presell_visitors?.available}
              description={kpis?.presell_visitors?.unavailableReason}
              variation={kpis?.presell_visitors?.variation?.formatted}
              isPositive={kpis?.presell_visitors?.variation?.isPositive ?? true}
              icon={Eye}
              source={kpis?.presell_visitors?.source}
              loading={loading}
            />

            {/* 4. Cliques em CTAs */}
            <MetricCard
              title="Cliques em CTAs"
              value={
                loading
                  ? "—"
                  : kpis?.cta_clicks?.available
                  ? formatNumber(kpis.cta_clicks.value)
                  : "Indisponível"
              }
              unavailable={!loading && !kpis?.cta_clicks?.available}
              description={kpis?.cta_clicks?.unavailableReason}
              variation={kpis?.cta_clicks?.variation?.formatted}
              isPositive={kpis?.cta_clicks?.variation?.isPositive ?? true}
              icon={Pointer}
              source={kpis?.cta_clicks?.source}
              loading={loading}
            />

            {/* 5. Total de Vendas */}
            <MetricCard
              title="Total de Vendas"
              value={loading ? "—" : formatNumber(kpis?.total_sales?.value ?? 0)}
              variation={kpis?.total_sales?.variation?.formatted}
              isPositive={kpis?.total_sales?.variation?.isPositive ?? true}
              icon={ShoppingBag}
              source={kpis?.total_sales?.source}
              loading={loading}
            />

            {/* 6. Vendas Aprovadas */}
            <MetricCard
              title="Vendas Aprovadas"
              value={loading ? "—" : formatNumber(kpis?.approved_sales?.value ?? 0)}
              variation={kpis?.approved_sales?.variation?.formatted}
              isPositive={kpis?.approved_sales?.variation?.isPositive ?? true}
              badgeText="Confirmado"
              icon={CheckCircle2}
              source={kpis?.approved_sales?.source}
              loading={loading}
            />

            {/* 7. Vendas Pendentes */}
            <MetricCard
              title="Vendas Pendentes"
              value={loading ? "—" : formatNumber(kpis?.pending_sales?.value ?? 0)}
              variation={kpis?.pending_sales?.variation?.formatted}
              isPositive={kpis?.pending_sales?.variation?.isPositive ?? true}
              icon={Clock}
              source={kpis?.pending_sales?.source}
              loading={loading}
            />

            {/* 8. Vendas Reembolsadas */}
            <MetricCard
              title="Vendas Reembolsadas"
              value={loading ? "—" : formatNumber(kpis?.refunded_sales?.value ?? 0)}
              variation={kpis?.refunded_sales?.variation?.formatted}
              isPositive={!(kpis?.refunded_sales?.variation?.isPositive ?? false)}
              icon={RotateCcw}
              source={kpis?.refunded_sales?.source}
              loading={loading}
            />

            {/* 9. Faturamento Bruto */}
            <MetricCard
              title="Faturamento Bruto"
              value={loading ? "—" : formatMoneyKpi(kpis?.gross_revenue)}
              unavailable={!loading && !kpis?.gross_revenue?.available}
              description={kpis?.gross_revenue?.unavailableReason}
              variation={kpis?.gross_revenue?.variation?.formatted}
              isPositive={kpis?.gross_revenue?.variation?.isPositive ?? true}
              badgeText="Confirmado"
              icon={DollarSign}
              source={kpis?.gross_revenue?.source}
              loading={loading}
            />

            {/* 10. Comissões Recebidas */}
            <MetricCard
              title="Comissões Recebidas"
              value={loading ? "—" : formatMoneyKpi(kpis?.commissions_received)}
              unavailable={!loading && !kpis?.commissions_received?.available}
              description={kpis?.commissions_received?.unavailableReason}
              variation={kpis?.commissions_received?.variation?.formatted}
              isPositive={kpis?.commissions_received?.variation?.isPositive ?? true}
              badgeText="Confirmado"
              icon={Coins}
              source={kpis?.commissions_received?.source}
              loading={loading}
            />

            {/* 11. Investimento em Anúncios */}
            <MetricCard
              title="Investimento em Anúncios"
              value={loading ? "—" : formatMoneyKpi(kpis?.investment)}
              unavailable={!loading && !kpis?.investment?.available}
              description={kpis?.investment?.unavailableReason}
              variation={kpis?.investment?.variation?.formatted}
              isPositive={!(kpis?.investment?.variation?.isPositive ?? false)}
              icon={Wallet}
              source={kpis?.investment?.source}
              loading={loading}
            />

            {/* 12. Lucro Líquido Estimado */}
            <MetricCard
              title="Lucro Líquido Estimado"
              value={loading ? "—" : formatMoneyKpi(kpis?.estimated_net_profit)}
              unavailable={!loading && !kpis?.estimated_net_profit?.available}
              description={kpis?.estimated_net_profit?.unavailableReason}
              variation={kpis?.estimated_net_profit?.variation?.formatted}
              isPositive={kpis?.estimated_net_profit?.variation?.isPositive ?? true}
              badgeText="Estimado"
              icon={TrendingUp}
              source={kpis?.estimated_net_profit?.source}
              loading={loading}
            />

            {/* 13. Taxa de Conversão */}
            <MetricCard
              title="Taxa de Conversão"
              value={
                loading
                  ? "—"
                  : kpis?.conversion_rate?.available
                  ? formatPercent(kpis.conversion_rate.value, 2)
                  : "Indisponível"
              }
              unavailable={!loading && !kpis?.conversion_rate?.available}
              description={kpis?.conversion_rate?.unavailableReason}
              variation={kpis?.conversion_rate?.variation?.formatted}
              isPositive={kpis?.conversion_rate?.variation?.isPositive ?? true}
              icon={Percent}
              source={kpis?.conversion_rate?.source}
              loading={loading}
            />

            {/* 14. ROI */}
            <MetricCard
              title="ROI"
              value={
                loading
                  ? "—"
                  : kpis?.roi?.available
                  ? formatPercent(kpis.roi.value, 1)
                  : "Indisponível"
              }
              unavailable={!loading && !kpis?.roi?.available}
              description={kpis?.roi?.unavailableReason}
              variation={kpis?.roi?.variation?.formatted}
              isPositive={kpis?.roi?.variation?.isPositive ?? true}
              badgeText="Estimado"
              icon={Target}
              source={kpis?.roi?.source}
              loading={loading}
            />

            {/* 15. ROAS */}
            <MetricCard
              title="ROAS"
              value={
                loading
                  ? "—"
                  : kpis?.roas?.available
                  ? `${Number(kpis.roas.value).toLocaleString("pt-BR", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}x`
                  : "Indisponível"
              }
              unavailable={!loading && !kpis?.roas?.available}
              description={kpis?.roas?.unavailableReason}
              variation={kpis?.roas?.variation?.formatted}
              isPositive={kpis?.roas?.variation?.isPositive ?? true}
              badgeText="Estimado"
              icon={BarChart2}
              source={kpis?.roas?.source}
              loading={loading}
            />

            {/* 16. EPC (Ganho por Clique) */}
            <MetricCard
              title="EPC (Ganho/Clique)"
              value={loading ? "—" : formatMoneyKpi(kpis?.epc)}
              unavailable={!loading && !kpis?.epc?.available}
              description={kpis?.epc?.unavailableReason}
              variation={kpis?.epc?.variation?.formatted}
              isPositive={kpis?.epc?.variation?.isPositive ?? true}
              icon={Zap}
              source={kpis?.epc?.source}
              loading={loading}
            />
          </div>
        </section>

        {/* Seletor de Granularidade + 8 Gráficos Interativos */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#123B70]">
                Análise Gráfica de Desempenho
              </h2>
              <p className="text-xs text-[#8EA4C7] font-medium">
                Alterne a granularidade temporal entre visualizações diárias, semanais ou mensais.
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-white border border-[#DCE6F5] p-1 shadow-sm">
              {[
                { id: CHART_GRANULARITIES.DAILY, label: "Diário" },
                { id: CHART_GRANULARITIES.WEEKLY, label: "Semanal" },
                { id: CHART_GRANULARITIES.MONTHLY, label: "Mensal" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGranularity(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    granularity === opt.id
                      ? "bg-[#1769C2] text-white"
                      : "text-[#64748B] hover:text-[#123B70]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <DashboardChartsGrid
            charts={dashboardData?.charts}
            currency={currency}
            hasMultipleCurrencies={Boolean(currencyState?.hasMultipleCurrencies)}
            loading={loading}
          />
        </section>

        {/* Tabela Paginada de Vendas Recentes */}
        <RecentSalesTable
          sales={dashboardData?.recentSales?.items || []}
          pagination={dashboardData?.recentSales?.pagination}
          loading={loading}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={handleSort}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>
    </AppLayout>
  );
}
