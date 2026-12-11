"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import PeriodFilter from "@/components/ui/PeriodFilter";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { DASHBOARD_PERIODS } from "@/lib/dashboard/dateRange";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import { Award, RefreshCw } from "lucide-react";

export default function AnalisePlataformasPage() {
  const [period, setPeriod] = useState(DASHBOARD_PERIODS.LAST_30_DAYS);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedCustomRange, setAppliedCustomRange] = useState(null);
  const [currency, setCurrency] = useState("");
  const [platforms, setPlatforms] = useState([]);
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
      if (currency) params.set("currency", currency);
      if (period === DASHBOARD_PERIODS.CUSTOM && appliedCustomRange) {
        params.set("startDate", appliedCustomRange.start);
        params.set("endDate", appliedCustomRange.end);
      }

      const res = await fetch(`/api/analytics/platforms?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = await res.json();
      if (res.ok && payload.ok) {
        setPlatforms(payload.data?.platforms || []);
      }
    } finally {
      setLoading(false);
    }
  }, [period, appliedCustomRange, currency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppLayout title="Análise por Plataforma">
      <div className="space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70]">
              Análise por Plataforma de Afiliados
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 font-medium">
              Comparativo real entre as plataformas com vendas registradas no período (ClickBank, Digistore24, BuyGoods, MaxWeb, Terra Leads, Dr.Cash, Netvork, Webvork, CPAGet, KMA.biz).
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
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-9 px-3 rounded-xl border border-[#DCE6F5] bg-white text-xs font-semibold text-[#162846]"
            >
              <option value="">Todas as moedas</option>
              <option value="USD">USD</option>
              <option value="BRL">BRL</option>
              <option value="EUR">EUR</option>
            </select>
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadData}>
              Atualizar
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#8EA4C7] font-medium">
              Analisando plataformas com vendas registradas...
            </div>
          ) : platforms.length === 0 ? (
            <EmptyState
              icon={Award}
              title="Nenhuma plataforma com vendas no período"
              description="Apenas plataformas com vendas reais registradas via postback são exibidas neste comparativo."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4ECF6] bg-[#F7F9FC] text-[11px] font-bold uppercase text-[#8EA4C7]">
                    <th className="py-3.5 px-4">Plataforma</th>
                    <th className="py-3.5 px-3 text-right">Vendas Recebidas</th>
                    <th className="py-3.5 px-3 text-right">Aprovadas</th>
                    <th className="py-3.5 px-3 text-right">Reembolsadas</th>
                    <th className="py-3.5 px-3 text-right">Taxa de Aprovação</th>
                    <th className="py-3.5 px-3 text-right">Comissões</th>
                    <th className="py-3.5 px-3 text-right">Ticket Médio</th>
                    <th className="py-3.5 px-4">Produtos com Melhor Desempenho</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F4FA] text-xs">
                  {platforms.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F7F9FC]/70">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#123B70]">{p.name}</div>
                        <div className="text-[11px] text-[#8EA4C7] font-mono">{p.slug}</div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-[#123B70]">
                        {formatNumber(p.total_sales)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-emerald-700">
                        {formatNumber(p.approved_sales)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-rose-600">
                        {formatNumber(p.refunded_sales)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-[#1769C2]">
                        {p.approval_rate !== null
                          ? formatPercent(p.approval_rate, 1)
                          : "—"}
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-[#123B70]">
                        {p.hasMultipleCurrencies ? (
                          <span className="text-amber-700">
                            Múltiplas ({p.currencies.join(", ")})
                          </span>
                        ) : p.commissions !== null ? (
                          formatCurrency(p.commissions, p.currency)
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#64748B]">
                        {p.average_ticket !== null
                          ? formatCurrency(p.average_ticket, p.currency)
                          : "Indisponível"}
                      </td>
                      <td className="py-3.5 px-4">
                        {p.top_products?.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {p.top_products.map((prod) => (
                              <span
                                key={prod.name}
                                className="px-2 py-0.5 rounded-lg bg-[#EAF2FC] text-[#123B70] text-[11px] font-semibold"
                              >
                                {prod.name} ({prod.approvedSales})
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[#8EA4C7]">Sem aprovadas</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
