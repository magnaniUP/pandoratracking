"use client";

import React from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import { formatNumber } from "@/lib/utils";
import { Globe, Info } from "lucide-react";

const SOURCE_COLORS = {
  "Google Ads": "#3A76F0",
  "Meta Ads": "#5E9BFF",
  "Outras origens": "#1E355B",
};

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;

  return (
    <div className="bg-white border border-[#E4ECF6] p-3 rounded-2xl shadow-dropdown text-xs">
      <p className="font-bold text-[#162846] mb-1">{item.name}</p>
      <p className="text-[#4A5D78]">
        Cliques:{" "}
        <strong className="text-[#162846]">{formatNumber(item.clicks)}</strong>{" "}
        ({item.percentage}%)
      </p>
    </div>
  );
}

/**
 * Gráfico 2 — Origem do tráfego (Google Ads, Meta Ads e Outras origens).
 */
export default function TrafficSourceChart({ data = [], loading = false }) {
  const hasData = data.length > 0 && data.some((d) => d.clicks > 0);

  return (
    <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card hover:shadow-cardHover transition-all flex flex-col justify-between">
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-extrabold text-[#162846]">
            Origem do tráfego
          </h3>
          <span
            className="text-[#8EA4C7] hover:text-[#3A76F0] cursor-help"
            title="Distribuição dos cliques por canal de aquisição"
          >
            <Info className="w-4 h-4 opacity-70" />
          </span>
        </div>
        <p className="text-xs text-[#8EA4C7] mt-1 font-medium">
          Google Ads, Meta Ads e outras origens identificadas.
        </p>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-[#F4F7FC] animate-pulse flex items-center justify-center">
          <span className="text-xs font-semibold text-[#8EA4C7]">
            Carregando origens...
          </span>
        </div>
      ) : !hasData ? (
        <div className="h-64 rounded-2xl bg-[#F8FAFD] border border-dashed border-[#E4ECF6] flex flex-col items-center justify-center text-center p-6">
          <div className="w-10 h-10 rounded-2xl bg-[#EDF4FE] text-[#3A76F0] flex items-center justify-center mb-2.5">
            <Globe className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#162846]">
            Sem origens registradas
          </p>
          <p className="text-xs text-[#8EA4C7] mt-1 max-w-xs">
            Nenhum clique foi capturado no período selecionado.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="clicks"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {data.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={SOURCE_COLORS[entry.name] || "#8EA4C7"}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-3">
            {data.map((entry) => (
              <div
                key={entry.name}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[#F4F7FC]/70 border border-[#EDF2F8]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{
                      backgroundColor: SOURCE_COLORS[entry.name] || "#8EA4C7",
                    }}
                  />
                  <span className="text-xs font-bold text-[#162846] truncate">
                    {entry.name}
                  </span>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-xs font-extrabold text-[#162846] block">
                    {formatNumber(entry.clicks)}
                  </span>
                  <span className="text-[10px] font-semibold text-[#8EA4C7]">
                    {entry.percentage}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
