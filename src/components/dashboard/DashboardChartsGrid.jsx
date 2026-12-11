"use client";

import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";

const STATUS_COLORS = {
  APPROVED: "#10B981",
  PENDING: "#F59E0B",
  REFUNDED: "#EF4444",
  CANCELLED: "#94A3B8",
  REJECTED: "#E11D48",
  CHARGEBACK: "#7F1D1D",
};

const PLATFORM_COLORS = [
  "#123B70",
  "#1769C2",
  "#54A3F7",
  "#38BDF8",
  "#0EA5E9",
  "#2563EB",
];

function ChartCard({ title, subtitle, loading, hasData, emptyMessage, children }) {
  return (
    <div className="bg-white rounded-2xl border border-[#E4ECF6] p-5 sm:p-6 shadow-card flex flex-col justify-between">
      <div className="mb-4">
        <h3 className="text-base font-extrabold text-[#123B70]">{title}</h3>
        <p className="text-xs text-[#8EA4C7] mt-0.5 font-medium">{subtitle}</p>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-[#F4F7FC] animate-pulse" />
      ) : !hasData ? (
        <div className="h-64 rounded-2xl bg-[#F7F9FC] border border-dashed border-[#DCE6F5] flex items-center justify-center text-center p-6">
          <p className="text-xs font-semibold text-[#8EA4C7]">
            {emptyMessage || "Sem dados suficientes neste período para exibir o gráfico."}
          </p>
        </div>
      ) : (
        <div className="h-64 w-full">{children}</div>
      )}
    </div>
  );
}

export default function DashboardChartsGrid({
  charts,
  currency = "USD",
  hasMultipleCurrencies = false,
  loading = false,
}) {
  const timeSeries = charts?.timeSeries || [];
  const salesByPlatform = charts?.salesByPlatform || [];
  const campaignPerformance = charts?.campaignPerformance || [];
  const salesByStatus = charts?.salesByStatus || [];
  const trafficDistribution = charts?.trafficDistribution || [];

  const hasClicksOrSales = timeSeries.some((d) => d.clicks > 0 || d.sales > 0);
  const hasRevenueOrCommissions =
    !hasMultipleCurrencies &&
    timeSeries.some((d) => d.grossRevenue > 0 || d.commissions > 0);
  const hasInvestmentOrRevenue =
    !hasMultipleCurrencies &&
    timeSeries.some((d) => d.investment > 0 || d.commissions > 0);
  const hasConversionSeries = timeSeries.some((d) => d.clicks > 0);
  const hasPlatformSales = salesByPlatform.length > 0;
  const hasCampaigns = campaignPerformance.length > 0;
  const hasStatus = salesByStatus.length > 0;
  const hasTraffic = trafficDistribution.length > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 1. Cliques e vendas ao longo do tempo */}
      <ChartCard
        title="1. Cliques e Vendas ao Longo do Tempo"
        subtitle="Evolução de cliques recebidos e vendas aprovadas no período"
        loading={loading}
        hasData={hasClicksOrSales}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={timeSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EAF2FC" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#1769C2" }} />
            <Tooltip
              formatter={(value, name) => [
                formatNumber(value),
                name === "clicks" ? "Cliques" : "Vendas Aprovadas",
              ]}
            />
            <Legend
              formatter={(value) =>
                value === "clicks" ? "Cliques" : "Vendas Aprovadas"
              }
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="clicks"
              stroke="#54A3F7"
              fill="#EAF2FC"
              strokeWidth={2}
            />
            <Area
              yAxisId="right"
              type="monotone"
              dataKey="sales"
              stroke="#123B70"
              fill="#1769C2"
              fillOpacity={0.2}
              strokeWidth={2.5}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 2. Faturamento e comissões por período */}
      <ChartCard
        title="2. Faturamento Bruto e Comissões"
        subtitle="Comparativo entre valor bruto vendido e comissão confirmada"
        loading={loading}
        hasData={hasRevenueOrCommissions}
        emptyMessage={
          hasMultipleCurrencies
            ? "Múltiplas moedas detectadas. Filtre por uma moeda para visualizar este gráfico."
            : undefined
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={timeSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EAF2FC" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
            <Tooltip
              formatter={(value, name) => [
                formatCurrency(value, currency),
                name === "grossRevenue" ? "Faturamento Bruto" : "Comissões Recebidas",
              ]}
            />
            <Legend
              formatter={(value) =>
                value === "grossRevenue" ? "Faturamento Bruto" : "Comissões Recebidas"
              }
            />
            <Bar dataKey="grossRevenue" fill="#54A3F7" radius={[6, 6, 0, 0]} />
            <Bar dataKey="commissions" fill="#1769C2" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 3. Investimento versus receita */}
      <ChartCard
        title="3. Investimento vs. Receita (Comissões)"
        subtitle="Acompanhamento de custos lançados versus comissões aprovadas"
        loading={loading}
        hasData={hasInvestmentOrRevenue}
        emptyMessage={
          hasMultipleCurrencies
            ? "Múltiplas moedas detectadas. Filtre por uma moeda para comparar investimento e receita."
            : undefined
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={timeSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EAF2FC" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
            <Tooltip
              formatter={(value, name) => [
                formatCurrency(value, currency),
                name === "investment" ? "Investimento" : "Comissões",
              ]}
            />
            <Legend
              formatter={(value) =>
                value === "investment" ? "Investimento" : "Comissões"
              }
            />
            <Bar dataKey="investment" fill="#F59E0B" radius={[6, 6, 0, 0]} />
            <Bar dataKey="commissions" fill="#10B981" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 4. Evolução da taxa de conversão */}
      <ChartCard
        title="4. Evolução da Taxa de Conversão"
        subtitle="Percentual de vendas aprovadas sobre cliques por período"
        loading={loading}
        hasData={hasConversionSeries}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={timeSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EAF2FC" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis tick={{ fontSize: 11, fill: "#64748B" }} unit="%" />
            <Tooltip
              formatter={(value) => [formatPercent(value, 2), "Taxa de Conversão"]}
            />
            <Legend formatter={() => "Taxa de Conversão (%)"} />
            <Line
              type="monotone"
              dataKey="conversionRate"
              stroke="#1769C2"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#123B70" }}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 5. Distribuição de vendas por plataforma */}
      <ChartCard
        title="5. Vendas por Plataforma de Afiliados"
        subtitle="Participação das redes com vendas registradas no período"
        loading={loading}
        hasData={hasPlatformSales}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={salesByPlatform}
            layout="vertical"
            margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#EAF2FC" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis
              type="category"
              dataKey="name"
              width={110}
              tick={{ fontSize: 11, fill: "#123B70", fontWeight: 600 }}
            />
            <Tooltip
              formatter={(value, name) => [
                formatNumber(value),
                name === "approvedSales" ? "Vendas Aprovadas" : "Total de Vendas",
              ]}
            />
            <Legend
              formatter={(value) =>
                value === "approvedSales" ? "Vendas Aprovadas" : "Total de Vendas"
              }
            />
            <Bar dataKey="totalSales" fill="#54A3F7" radius={[0, 6, 6, 0]} />
            <Bar dataKey="approvedSales" fill="#123B70" radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 6. Desempenho por campanha */}
      <ChartCard
        title="6. Desempenho por Campanha"
        subtitle="Top campanhas por cliques e vendas aprovadas"
        loading={loading}
        hasData={hasCampaigns}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={campaignPerformance} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EAF2FC" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#64748B" }} />
            <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
            <Tooltip
              formatter={(value, name) => [
                formatNumber(value),
                name === "clicks" ? "Cliques" : "Vendas Aprovadas",
              ]}
            />
            <Legend
              formatter={(value) =>
                value === "clicks" ? "Cliques" : "Vendas Aprovadas"
              }
            />
            <Bar dataKey="clicks" fill="#54A3F7" radius={[6, 6, 0, 0]} />
            <Bar dataKey="approvedSales" fill="#1769C2" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 7. Distribuição de status das vendas */}
      <ChartCard
        title="7. Distribuição de Status das Vendas"
        subtitle="Proporção entre vendas aprovadas, pendentes e reembolsadas"
        loading={loading}
        hasData={hasStatus}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={salesByStatus}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={86}
              paddingAngle={3}
            >
              {salesByStatus.map((entry, idx) => (
                <Cell
                  key={entry.status}
                  fill={
                    STATUS_COLORS[entry.status] ||
                    PLATFORM_COLORS[idx % PLATFORM_COLORS.length]
                  }
                />
              ))}
            </Pie>
            <Tooltip formatter={(value) => [formatNumber(value), "Vendas"]} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 8. Desempenho por origem de tráfego */}
      <ChartCard
        title="8. Desempenho por Origem de Tráfego"
        subtitle="Cliques e vendas aprovadas agrupados por canal de aquisição"
        loading={loading}
        hasData={hasTraffic}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={trafficDistribution} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EAF2FC" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
            <Tooltip
              formatter={(value, name) => [
                formatNumber(value),
                name === "clicks" ? "Cliques" : "Vendas Aprovadas",
              ]}
            />
            <Legend
              formatter={(value) =>
                value === "clicks" ? "Cliques" : "Vendas Aprovadas"
              }
            />
            <Bar dataKey="clicks" fill="#54A3F7" radius={[6, 6, 0, 0]} />
            <Bar dataKey="approvedSales" fill="#123B70" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
