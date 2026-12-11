"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { formatNumber } from "@/lib/utils";
import { Info, TrendingUp } from "lucide-react";

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-white border border-[#E4ECF6] p-3.5 rounded-2xl shadow-dropdown text-xs">
      <p className="font-bold text-[#162846] mb-2 pb-1.5 border-b border-[#F0F4FA]">
        {label}
      </p>
      <div className="space-y-1.5">
        {payload.map((item) => (
          <div
            key={item.dataKey}
            className="flex items-center justify-between gap-5"
          >
            <span className="flex items-center gap-1.5 text-[#8EA4C7] font-medium">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              {item.name}:
            </span>
            <span className="font-extrabold text-[#162846]">
              {formatNumber(item.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Gráfico 1 — Evolução de desempenho (Cliques e Vendas com legenda interativa).
 */
export default function PerformanceChart({ data = [], loading = false }) {
  const [visibleSeries, setVisibleSeries] = useState({
    clicks: true,
    sales: true,
  });

  const toggleSeries = (key) => {
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Mantém ao menos uma série visível
      if (!next.clicks && !next.sales) return prev;
      return next;
    });
  };

  const hasActivity = data.some((item) => item.clicks > 0 || item.sales > 0);

  return (
    <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card hover:shadow-cardHover transition-all flex flex-col justify-between">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base sm:text-lg font-extrabold text-[#162846]">
              Evolução de desempenho
            </h3>
            <span
              className="text-[#8EA4C7] hover:text-[#3A76F0] cursor-help"
              title="Evolução diária de cliques e vendas aprovadas no período selecionado"
            >
              <Info className="w-4 h-4 opacity-70" />
            </span>
          </div>
          <p className="text-xs text-[#8EA4C7] mt-1 font-medium">
            Acompanhamento diário de cliques e vendas realizadas.
          </p>
        </div>

        {/* Legenda Interativa */}
        <div className="inline-flex items-center gap-2 bg-[#F4F7FC] p-1 rounded-xl border border-[#E4ECF6]">
          <button
            type="button"
            onClick={() => toggleSeries("clicks")}
            aria-pressed={visibleSeries.clicks}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              visibleSeries.clicks
                ? "bg-white text-[#162846] shadow-card"
                : "text-[#8EA4C7] opacity-60 hover:opacity-100"
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#3A76F0]" />
            Cliques
          </button>

          <button
            type="button"
            onClick={() => toggleSeries("sales")}
            aria-pressed={visibleSeries.sales}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              visibleSeries.sales
                ? "bg-white text-[#162846] shadow-card"
                : "text-[#8EA4C7] opacity-60 hover:opacity-100"
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#1E355B]" />
            Vendas
          </button>
        </div>
      </div>

      {/* Corpo do Gráfico */}
      {loading ? (
        <div className="w-full h-72 sm:h-80 rounded-2xl bg-[#F4F7FC] animate-pulse flex items-center justify-center">
          <span className="text-xs font-semibold text-[#8EA4C7]">
            Carregando evolução diária...
          </span>
        </div>
      ) : !hasActivity ? (
        <div className="w-full h-72 sm:h-80 rounded-2xl bg-[#F8FAFD] border border-dashed border-[#E4ECF6] flex flex-col items-center justify-center text-center p-6">
          <div className="w-11 h-11 rounded-2xl bg-[#EDF4FE] text-[#3A76F0] flex items-center justify-center mb-3">
            <TrendingUp className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#162846]">
            Sem dados de evolução neste período
          </p>
          <p className="text-xs text-[#8EA4C7] mt-1 max-w-sm">
            Ainda não há cliques ou vendas registradas no intervalo selecionado.
          </p>
        </div>
      ) : (
        <div className="w-full h-72 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="corCliquesTrackFlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3A76F0" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#3A76F0" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="corVendasTrackFlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1E355B" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#1E355B" stopOpacity={0.0} />
                </linearGradient>
              </defs>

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
                tickFormatter={(val) =>
                  val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val
                }
              />
              <Tooltip content={<CustomTooltip />} />

              {visibleSeries.clicks && (
                <Area
                  type="monotone"
                  dataKey="clicks"
                  name="Cliques"
                  stroke="#3A76F0"
                  strokeWidth={2.5}
                  fill="url(#corCliquesTrackFlow)"
                  activeDot={{ r: 5, fill: "#3A76F0", stroke: "#fff", strokeWidth: 2 }}
                />
              )}

              {visibleSeries.sales && (
                <Area
                  type="monotone"
                  dataKey="sales"
                  name="Vendas"
                  stroke="#1E355B"
                  strokeWidth={2.5}
                  fill="url(#corVendasTrackFlow)"
                  activeDot={{ r: 5, fill: "#1E355B", stroke: "#fff", strokeWidth: 2 }}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
