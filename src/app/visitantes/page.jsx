"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import MetricCard from "@/components/ui/MetricCard";
import PeriodFilter from "@/components/ui/PeriodFilter";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import { DASHBOARD_PERIODS } from "@/lib/dashboard/dateRange";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  Users,
  ShieldCheck,
  Bot,
  DollarSign,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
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

export default function VisitantesPage() {
  const [period, setPeriod] = useState(DASHBOARD_PERIODS.LAST_7_DAYS);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedCustomRange, setAppliedCustomRange] = useState(null);
  const [botFilter, setBotFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    humans: 0,
    bots: 0,
    totalCommission: 0,
    currency: "BRL",
  });
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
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
        botFilter,
        page: String(page),
        pageSize: "25",
      });
      if (period === DASHBOARD_PERIODS.CUSTOM && appliedCustomRange) {
        params.set("startDate", appliedCustomRange.start);
        params.set("endDate", appliedCustomRange.end);
      }

      const res = await fetch(`/api/analytics/visitors?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = await res.json();
      if (res.ok && payload.ok) {
        setItems(payload.data?.items || []);
        setSummary(
          payload.data?.summary || {
            total: 0,
            humans: 0,
            bots: 0,
            totalCommission: 0,
            currency: "BRL",
          }
        );
        setPagination(
          payload.data?.pagination || { page: 1, totalPages: 1, total: 0 }
        );
      }
    } finally {
      setLoading(false);
    }
  }, [period, appliedCustomRange, botFilter, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppLayout title="Visitantes">
      <div className="space-y-6">
        {/* Cabeçalho e Filtros */}
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70]">
              Visitantes
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 font-medium">
              Acompanhe IP, país, plataforma, clique, comissão, porcentagem da página visitada e detecção automática de bots (rolagem &gt; 0% na página).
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

            <select
              aria-label="Filtrar por bot"
              value={botFilter}
              onChange={(e) => {
                setPage(1);
                setBotFilter(e.target.value);
              }}
              className="h-9 px-3 rounded-xl border border-[#DCE6F5] bg-white text-xs font-semibold text-[#162846]"
            >
              <option value="all">Todos os visitantes</option>
              <option value="human">Apenas Humanos (Bot: Não)</option>
              <option value="bot">Apenas Bots (Bot: Sim)</option>
            </select>

            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={loadData}
              disabled={loading}
            >
              Atualizar
            </Button>
          </div>
        </div>

        {/* Resumo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Total de Visitantes"
            value={loading ? "—" : formatNumber(summary.total)}
            icon={Users}
          />
          <MetricCard
            title="Visitantes Reais (> 0% scroll)"
            value={loading ? "—" : formatNumber(summary.humans)}
            icon={ShieldCheck}
          />
          <MetricCard
            title="Bots Detectados"
            value={loading ? "—" : formatNumber(summary.bots)}
            icon={Bot}
          />
          <MetricCard
            title="Comissão Total"
            value={
              loading
                ? "—"
                : formatCurrency(summary.totalCommission, summary.currency)
            }
            icon={DollarSign}
          />
        </div>

        {/* Tabela de Visitantes */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#8EA4C7] font-medium">
              Carregando visitantes...
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Nenhum visitante encontrado"
              description="Não há cliques ou visitantes registrados para o período e filtro selecionados."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4ECF6] bg-[#F7F9FC] text-[11px] font-bold uppercase text-[#8EA4C7]">
                    <th className="py-3.5 px-4">IP</th>
                    <th className="py-3.5 px-3">País</th>
                    <th className="py-3.5 px-3">Plataforma</th>
                    <th className="py-3.5 px-3">Clique</th>
                    <th className="py-3.5 px-3 text-right">Comissão</th>
                    <th className="py-3.5 px-3 text-center">Página Visitada</th>
                    <th className="py-3.5 px-4 text-center">Bot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3FA] text-xs">
                  {items.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#F9FBFF] transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-[#162846]">
                        {row.ip_address || "—"}
                      </td>
                      <td className="py-3.5 px-3 text-[#4A5D78] font-medium">
                        {row.country || "—"}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-[#162846]">
                        {row.platform}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-[#162846]">
                          {formatDateTime(row.clicked_at)}
                        </div>
                        <div className="text-[11px] text-[#8EA4C7]">
                          {row.campaign_name} •{" "}
                          <span className="font-mono">{row.click_id}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-[#162846]">
                        {row.commission > 0
                          ? formatCurrency(row.commission, row.currency)
                          : "—"}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <div className="inline-flex flex-col items-center gap-1 min-w-[68px]">
                          <span
                            className={`text-xs font-bold ${
                              (row.scroll_percentage ?? 0) > 0
                                ? "text-[#123B70]"
                                : "text-[#94A3B8]"
                            }`}
                          >
                            {row.scroll_percentage ?? 0}%
                          </span>
                          <div className="w-14 h-1.5 rounded-full bg-[#EEF3FA] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                (row.scroll_percentage ?? 0) > 0
                                  ? "bg-[#2563EB]"
                                  : "bg-[#CBD5E1]"
                              }`}
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(0, row.scroll_percentage ?? 0)
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <Badge
                            variant={row.is_bot ? "danger" : "success"}
                            dot
                            size="sm"
                          >
                            {row.bot_label}
                          </Badge>
                          <span className="text-[10px] text-[#8EA4C7]">
                            {row.bot_reason}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-[#EEF3FA] flex items-center justify-between text-xs text-[#64748B]">
              <span>
                Página {pagination.page} de {pagination.totalPages} (
                {formatNumber(pagination.total)} registros)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ChevronRight}
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                >
                  Próxima
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
