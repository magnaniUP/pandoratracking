"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AppLayout from "@/components/layout/AppLayout";
import PeriodFilter from "@/components/ui/PeriodFilter";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { DASHBOARD_PERIODS } from "@/lib/dashboard/dateRange";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import {
  BarChart3,
  RefreshCw,
  ArrowUpDown,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";

const SORT_OPTIONS = [
  { id: "sales", label: "Maior número de vendas", defaultOrder: "desc" },
  { id: "commissions", label: "Maior comissão", defaultOrder: "desc" },
  { id: "profit", label: "Maior lucro", defaultOrder: "desc" },
  { id: "roi", label: "Melhor ROI", defaultOrder: "desc" },
  { id: "conversion_rate", label: "Melhor taxa de conversão", defaultOrder: "desc" },
  { id: "cpa", label: "Menor custo por aquisição (CPA)", defaultOrder: "asc" },
];

export default function DesempenhoCampanhasPage() {
  const [period, setPeriod] = useState(DASHBOARD_PERIODS.LAST_30_DAYS);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedCustomRange, setAppliedCustomRange] = useState(null);

  const [sortBy, setSortBy] = useState("sales");
  const [sortOrder, setSortOrder] = useState("desc");
  const [currency, setCurrency] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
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
      const params = new URLSearchParams({
        period,
        sortBy,
        sortOrder,
        page: String(page),
        pageSize: "20",
      });
      if (currency) params.set("currency", currency);
      if (period === DASHBOARD_PERIODS.CUSTOM && appliedCustomRange) {
        params.set("startDate", appliedCustomRange.start);
        params.set("endDate", appliedCustomRange.end);
      }

      const res = await fetch(`/api/analytics/campaigns?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = await res.json();
      if (res.ok && payload.ok) {
        setItems(payload.data.items || []);
        setPagination(
          payload.data.pagination || { page: 1, totalPages: 1, total: 0 }
        );
      }
    } finally {
      setLoading(false);
    }
  }, [period, appliedCustomRange, sortBy, sortOrder, currency, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSortOptionChange = (nextId) => {
    const found = SORT_OPTIONS.find((o) => o.id === nextId);
    setPage(1);
    setSortBy(nextId);
    setSortOrder(found?.defaultOrder || "desc");
  };

  return (
    <AppLayout title="Desempenho de Campanhas">
      <div className="space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70]">
              Desempenho por Campanha
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 font-medium">
              Compare cliques, visitantes, vendas aprovadas, comissões, investimento, lucro, ROI e ROAS. Clique em uma campanha para abrir o histórico detalhado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PeriodFilter
              currentPeriod={period}
              onSelectPeriod={(p) => {
                setPage(1);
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
                  setPage(1);
                  setAppliedCustomRange({ start: customStart, end: customEnd });
                }
              }}
            />
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadData}>
              Atualizar
            </Button>
          </div>
        </div>

        {/* Barra de Ordenação e Moeda */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] p-4 shadow-card flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <ArrowUpDown className="w-4 h-4 text-[#1769C2]" />
            <span className="text-xs font-bold text-[#123B70]">Ordenar por:</span>
            <select
              value={sortBy}
              onChange={(e) => handleSortOptionChange(e.target.value)}
              className="h-9 px-3 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#162846]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#123B70]">Moeda:</span>
            <select
              value={currency}
              onChange={(e) => {
                setPage(1);
                setCurrency(e.target.value);
              }}
              className="h-9 px-3 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#162846]"
            >
              <option value="">Todas</option>
              <option value="USD">USD</option>
              <option value="BRL">BRL</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
        </div>

        {/* Tabela de Campanhas */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#8EA4C7] font-medium">
              Calculando desempenho das campanhas...
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="Nenhuma campanha encontrada"
              description="Cadastre campanhas em Rastreamento → Campanhas para acompanhar o desempenho."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4ECF6] bg-[#F7F9FC] text-[11px] font-bold uppercase text-[#8EA4C7]">
                      <th className="py-3.5 px-4">Campanha</th>
                      <th className="py-3.5 px-3">Origem</th>
                      <th className="py-3.5 px-3 text-right">Cliques</th>
                      <th className="py-3.5 px-3 text-right">Visit. Únicos</th>
                      <th className="py-3.5 px-3 text-right">Vendas Aprov.</th>
                      <th className="py-3.5 px-3 text-right">Comissões</th>
                      <th className="py-3.5 px-3 text-right">Investimento</th>
                      <th className="py-3.5 px-3 text-right">Lucro Est.</th>
                      <th className="py-3.5 px-3 text-right">Conv.</th>
                      <th className="py-3.5 px-3 text-right">ROI</th>
                      <th className="py-3.5 px-3 text-right">ROAS</th>
                      <th className="py-3.5 px-3 text-right">Detalhes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4FA] text-xs">
                    {items.map((c) => (
                      <tr key={c.id} className="hover:bg-[#EAF2FC]/40 transition-colors">
                        <td className="py-3 px-4">
                          <Link
                            href={`/desempenho-campanhas/${c.id}`}
                            className="font-bold text-[#1769C2] hover:text-[#123B70] hover:underline"
                          >
                            {c.name}
                          </Link>
                          <div className="text-[11px] text-[#8EA4C7]">{c.product_name}</div>
                        </td>
                        <td className="py-3 px-3 text-[#64748B]">{c.traffic_source}</td>
                        <td className="py-3 px-3 text-right font-semibold text-[#123B70]">
                          {formatNumber(c.clicks)}
                        </td>
                        <td className="py-3 px-3 text-right text-[#64748B]">
                          {formatNumber(c.unique_visitors)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-emerald-700">
                          {formatNumber(c.approved_sales)}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-[#123B70]">
                          {c.commissions !== null
                            ? formatCurrency(c.commissions, c.currency)
                            : "Múlt. moedas"}
                        </td>
                        <td className="py-3 px-3 text-right text-[#64748B]">
                          {c.investment !== null
                            ? formatCurrency(c.investment, c.currency)
                            : "Indisponível"}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-bold ${
                            c.net_profit === null
                              ? "text-[#8EA4C7]"
                              : c.net_profit >= 0
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }`}
                        >
                          {c.net_profit !== null
                            ? formatCurrency(c.net_profit, c.currency)
                            : "Indisponível"}
                        </td>
                        <td className="py-3 px-3 text-right text-[#123B70]">
                          {c.conversion_rate !== null
                            ? formatPercent(c.conversion_rate, 2)
                            : "—"}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-[#123B70]">
                          {c.roi !== null ? formatPercent(c.roi, 1) : "—"}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-[#123B70]">
                          {c.roas !== null ? `${c.roas.toFixed(2)}x` : "—"}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <Link
                            href={`/desempenho-campanhas/${c.id}`}
                            className="inline-flex items-center gap-1 text-[#1769C2] font-bold hover:text-[#123B70]"
                          >
                            Ver <ChevronRight className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-[#E4ECF6] text-xs text-[#64748B]">
                  <span>
                    Página {pagination.page} de {pagination.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      icon={ChevronLeft}
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      icon={ChevronRight}
                    >
                      Próxima
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
