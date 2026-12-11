"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import PeriodFilter from "@/components/ui/PeriodFilter";
import Button from "@/components/ui/Button";
import { DASHBOARD_PERIODS } from "@/lib/dashboard/dateRange";
import {
  FileSpreadsheet,
  Download,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const REPORT_TYPES = [
  { id: "campaigns", label: "Relatório de Campanhas" },
  { id: "clicks", label: "Relatório de Cliques" },
  { id: "sales", label: "Relatório de Vendas" },
  { id: "commissions", label: "Relatório de Comissões" },
  { id: "investments", label: "Relatório de Investimentos" },
  { id: "postbacks", label: "Relatório de Postbacks" },
  { id: "google_ads_conversions", label: "Relatório de Conversões do Google Ads" },
  { id: "presells", label: "Relatório de Desempenho das Presells" },
];

export default function RelatoriosPage() {
  const [reportType, setReportType] = useState("campaigns");
  const [period, setPeriod] = useState(DASHBOARD_PERIODS.LAST_30_DAYS);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [appliedCustomRange, setAppliedCustomRange] = useState(null);

  const [campaignId, setCampaignId] = useState("");
  const [currency, setCurrency] = useState("");
  const [saleStatus, setSaleStatus] = useState("");
  const [page, setPage] = useState(1);

  const [campaigns, setCampaigns] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/campaigns", { cache: "no-store" })
      .then((r) => r.json())
      .then((p) => {
        if (p?.ok) setCampaigns(p.data?.campaigns || p.data || []);
      })
      .catch(() => {});
  }, []);

  const buildQueryParams = useCallback(
    (extra = {}) => {
      const params = new URLSearchParams({
        type: reportType,
        period,
        page: String(page),
        pageSize: "20",
        ...extra,
      });
      if (campaignId) params.set("campaignId", campaignId);
      if (currency) params.set("currency", currency);
      if (saleStatus) params.set("saleStatus", saleStatus);
      if (period === DASHBOARD_PERIODS.CUSTOM && appliedCustomRange) {
        params.set("startDate", appliedCustomRange.start);
        params.set("endDate", appliedCustomRange.end);
      }
      return params;
    },
    [reportType, period, page, campaignId, currency, saleStatus, appliedCustomRange]
  );

  const loadReport = useCallback(async () => {
    if (
      period === DASHBOARD_PERIODS.CUSTOM &&
      (!appliedCustomRange?.start || !appliedCustomRange?.end)
    ) {
      return;
    }

    setLoading(true);
    try {
      const params = buildQueryParams({ format: "json" });
      const res = await fetch(`/api/reports?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = await res.json();
      if (res.ok && payload.ok) {
        setHeaders(payload.data.headers || []);
        setRows(payload.data.rows || []);
        setPagination(
          payload.data.pagination || { page: 1, totalPages: 1, total: 0 }
        );
      }
    } finally {
      setLoading(false);
    }
  }, [period, appliedCustomRange, buildQueryParams]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = () => {
    const params = buildQueryParams({ format: "csv" });
    window.location.href = `/api/reports?${params.toString()}`;
  };

  return (
    <AppLayout title="Relatórios e Exportação">
      <div className="space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70]">
              Relatórios e Exportação CSV
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 font-medium">
              Gere relatórios detalhados respeitando os filtros selecionados e exporte arquivos CSV com cabeçalhos em português brasileiro.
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
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadReport}>
              Atualizar
            </Button>
            <Button size="sm" icon={Download} onClick={handleExportCsv}>
              Exportar CSV
            </Button>
          </div>
        </div>

        {/* Seleção de Tipo e Filtros */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] p-4 shadow-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#8EA4C7] mb-1">
              Tipo de Relatório
            </label>
            <select
              value={reportType}
              onChange={(e) => {
                setPage(1);
                setReportType(e.target.value);
              }}
              className="w-full h-9 px-3 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#123B70]"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#8EA4C7] mb-1">
              Campanha
            </label>
            <select
              value={campaignId}
              onChange={(e) => {
                setPage(1);
                setCampaignId(e.target.value);
              }}
              className="w-full h-9 px-3 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#162846]"
            >
              <option value="">Todas as campanhas</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#8EA4C7] mb-1">
              Status da Venda
            </label>
            <select
              value={saleStatus}
              onChange={(e) => {
                setPage(1);
                setSaleStatus(e.target.value);
              }}
              className="w-full h-9 px-3 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#162846]"
            >
              <option value="">Todos</option>
              <option value="APPROVED">Aprovada</option>
              <option value="PENDING">Pendente</option>
              <option value="REFUNDED">Reembolsada</option>
              <option value="CHARGEBACK">Chargeback</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#8EA4C7] mb-1">
              Moeda
            </label>
            <select
              value={currency}
              onChange={(e) => {
                setPage(1);
                setCurrency(e.target.value);
              }}
              className="w-full h-9 px-3 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#162846]"
            >
              <option value="">Todas</option>
              <option value="USD">USD</option>
              <option value="BRL">BRL</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
        </div>

        {/* Pré-visualização em Tabela */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E4ECF6] flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#123B70]">
              <FileSpreadsheet className="w-4 h-4 text-[#1769C2]" />
              <span>
                {REPORT_TYPES.find((r) => r.id === reportType)?.label || "Relatório"}
              </span>
            </div>
            <span className="text-xs font-semibold text-[#8EA4C7]">
              {pagination.total} registro(s)
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-[#8EA4C7]">
              Gerando pré-visualização...
            </div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#8EA4C7]">
              Nenhum registro encontrado para os filtros selecionados.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4ECF6] bg-[#F7F9FC] text-[11px] font-bold uppercase text-[#8EA4C7]">
                      {headers.map((h) => (
                        <th key={h} className="py-3 px-4 whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4FA] text-xs">
                    {rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#F7F9FC]/60">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="py-2.5 px-4 whitespace-nowrap text-[#162846]">
                            {String(cell ?? "")}
                          </td>
                        ))}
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
