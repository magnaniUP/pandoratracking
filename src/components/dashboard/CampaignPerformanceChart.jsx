"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { BarChart3, Info } from "lucide-react";

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;

  return (
    <div className="bg-white border border-[#E4ECF6] p-3.5 rounded-2xl shadow-dropdown text-xs space-y-1">
      <p className="font-bold text-[#162846] pb-1 border-b border-[#F0F4FA]">
        {item.name}
      </p>
      <p className="text-[#4A5D78]">
        Cliques: <strong className="text-[#162846]">{formatNumber(item.clicks)}</strong>
      </p>
      <p className="text-[#4A5D78]">
        Vendas: <strong className="text-[#162846]">{formatNumber(item.sales)}</strong>
      </p>
      <p className="text-[#4A5D78]">
        Faturamento:{" "}
        <strong className="text-[#3A76F0]">
          {formatCurrency(item.revenue, "USD")}
        </strong>
      </p>
    </div>
  );
}

/**
 * Gráfico 3 — Desempenho das campanhas (Cliques, Vendas e Faturamento).
 */
export default function CampaignPerformanceChart({ data = [], loading = false }) {
  const [viewMode, setViewMode] = useState("volume");
  const hasData = data.length > 0;

  return (
    <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card hover:shadow-cardHover transition-all flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-extrabold text-[#162846]">
              Desempenho das campanhas
            </h3>
            <span
              className="text-[#8EA4C7] hover:text-[#3A76F0] cursor-help"
              title="Comparação entre campanhas por cliques, vendas e faturamento"
            >
              <Info className="w-4 h-4 opacity-70" />
            </span>
          </div>
          <p className="text-xs text-[#8EA4C7] mt-1 font-medium">
            Comparativo de cliques, vendas e faturamento por campanha.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#F4F7FC] rounded-xl border border-[#E4ECF6] text-xs self-start">
          <button
            type="button"
            onClick={() => setViewMode("volume")}
            className={`px-3 py-1 rounded-lg font-bold transition-all ${
              viewMode === "volume"
                ? "bg-white text-[#3A76F0] shadow-card"
                : "text-[#8EA4C7] hover:text-[#162846]"
            }`}
          >
            Cliques & Vendas
          </button>
          <button
            type="button"
            onClick={() => setViewMode("revenue")}
            className={`px-3 py-1 rounded-lg font-bold transition-all ${
              viewMode === "revenue"
                ? "bg-white text-[#3A76F0] shadow-card"
                : "text-[#8EA4C7] hover:text-[#162846]"
            }`}
          >
            Faturamento
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-[#F4F7FC] animate-pulse flex items-center justify-center">
          <span className="text-xs font-semibold text-[#8EA4C7]">
            Carregando campanhas...
          </span>
        </div>
      ) : !hasData ? (
        <div className="h-64 rounded-2xl bg-[#F8FAFD] border border-dashed border-[#E4ECF6] flex flex-col items-center justify-center text-center p-6">
          <div className="w-10 h-10 rounded-2xl bg-[#EDF4FE] text-[#3A76F0] flex items-center justify-center mb-2.5">
            <BarChart3 className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#162846]">
            Nenhuma campanha com movimento
          </p>
          <p className="text-xs text-[#8EA4C7] mt-1 max-w-xs">
            Não há cliques ou vendas associadas a campanhas neste período.
          </p>
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#F0F4FA"
                vertical={false}
              />
              <XAxis
                dataKey="name"
                stroke="#8EA4C7"
                fontSize={11}
                fontWeight={600}
                tickLine={false}
                axisLine={{ stroke: "#E4ECF6" }}
                tickFormatter={(val) =>
                  val.length > 14 ? `${val.slice(0, 14)}…` : val
                }
              />
              <YAxis
                stroke="#8EA4C7"
                fontSize={11}
                fontWeight={600}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<CustomTooltip />} />

              {viewMode === "volume" ? (
                <>
                  <Bar
                    dataKey="clicks"
                    name="Cliques"
                    fill="#3A76F0"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="sales"
                    name="Vendas"
                    fill="#1E355B"
                    radius={[6, 6, 0, 0]}
                  />
                </>
              ) : (
                <Bar
                  dataKey="revenue"
                  name="Faturamento"
                  fill="#5E9BFF"
                  radius={[6, 6, 0, 0]}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
