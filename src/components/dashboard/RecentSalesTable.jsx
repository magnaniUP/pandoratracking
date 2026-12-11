"use client";

import React from "react";
import Badge from "@/components/ui/Badge";
import { formatCurrency } from "@/lib/utils";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Info,
  ShoppingBag,
} from "lucide-react";

const SALE_STATUS_MAP = {
  APPROVED: { label: "Aprovada", variant: "success" },
  PENDING: { label: "Pendente", variant: "warning" },
  REFUNDED: { label: "Reembolsada", variant: "danger" },
  CHARGEBACK: { label: "Chargeback", variant: "danger" },
};

const GOOGLE_ADS_STATUS_MAP = {
  SENT: { label: "Enviada", variant: "success" },
  PENDING: { label: "Pendente", variant: "warning" },
  RETRYING: { label: "Reenviando", variant: "info" },
  FAILED: { label: "Falhou", variant: "danger" },
  NOT_SENT: { label: "Não enviada", variant: "default" },
};

function formatDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SortableHeader({ label, field, sortBy, onSort, align = "left" }) {
  const isActive = sortBy === field;
  return (
    <th className={`py-3.5 px-4 ${align === "right" ? "text-right" : "text-left"}`}>
      <button
        type="button"
        onClick={() => onSort && onSort(field)}
        className={`inline-flex items-center gap-1 uppercase font-bold text-[11px] tracking-wider transition-colors focus:outline-none focus-visible:underline ${
          isActive ? "text-[#3A76F0]" : "text-[#8EA4C7] hover:text-[#162846]"
        }`}
      >
        <span>{label}</span>
        <ArrowUpDown className="w-3 h-3" />
      </button>
    </th>
  );
}

/**
 * Tabela de Vendas Recentes com paginação, ordenação, skeleton e estado vazio.
 */
export default function RecentSalesTable({
  sales = [],
  total = 0,
  page = 1,
  totalPages = 1,
  sortBy = "sale_date",
  onSort,
  onPageChange,
  loading = false,
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card hover:shadow-cardHover transition-all overflow-hidden flex flex-col justify-between">
      {/* Cabeçalho */}
      <div className="p-6 border-b border-[#E4ECF6] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base sm:text-lg font-extrabold text-[#162846]">
              Vendas recentes
            </h3>
            <span
              className="text-[#8EA4C7] hover:text-[#3A76F0] cursor-help"
              title="Conversões registradas no período selecionado"
            >
              <Info className="w-3.5 h-3.5 opacity-70" />
            </span>
          </div>
          <p className="text-xs text-[#8EA4C7] mt-1 font-medium">
            Histórico de vendas com status de envio de conversão ao Google Ads.
          </p>
        </div>

        <div className="text-xs font-semibold text-[#8EA4C7]">
          {loading ? "Carregando..." : `${total} registro(s)`}
        </div>
      </div>

      {/* Tabela Responsiva */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm min-w-[820px]">
          <thead className="bg-[#F8FAFD] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
            <tr>
              <SortableHeader
                label="Produto"
                field="product_name"
                sortBy={sortBy}
                onSort={onSort}
              />
              <th className="py-3.5 px-4">Campanha</th>
              <th className="py-3.5 px-4">Plataforma</th>
              <SortableHeader
                label="Valor da venda"
                field="sale_amount"
                sortBy={sortBy}
                onSort={onSort}
                align="right"
              />
              <th className="py-3.5 px-4">Origem</th>
              <SortableHeader
                label="Status"
                field="sale_status"
                sortBy={sortBy}
                onSort={onSort}
              />
              <SortableHeader
                label="Data e horário"
                field="sale_date"
                sortBy={sortBy}
                onSort={onSort}
              />
              <th className="py-3.5 px-4 text-center">Google Ads</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="py-4 px-4"><div className="h-4 w-32 bg-[#EDF2F8] rounded" /></td>
                  <td className="py-4 px-4"><div className="h-4 w-28 bg-[#EDF2F8] rounded" /></td>
                  <td className="py-4 px-4"><div className="h-5 w-20 bg-[#EDF2F8] rounded-lg" /></td>
                  <td className="py-4 px-4"><div className="h-4 w-16 bg-[#EDF2F8] rounded ml-auto" /></td>
                  <td className="py-4 px-4"><div className="h-4 w-20 bg-[#EDF2F8] rounded" /></td>
                  <td className="py-4 px-4"><div className="h-5 w-20 bg-[#EDF2F8] rounded-full" /></td>
                  <td className="py-4 px-4"><div className="h-4 w-28 bg-[#EDF2F8] rounded" /></td>
                  <td className="py-4 px-4"><div className="h-5 w-20 bg-[#EDF2F8] rounded-full mx-auto" /></td>
                </tr>
              ))
            ) : sales.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 px-6 text-center">
                  <div className="flex flex-col items-center justify-center">
                    <div className="w-11 h-11 rounded-2xl bg-[#EDF4FE] text-[#3A76F0] flex items-center justify-center mb-3">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-[#162846]">
                      Nenhuma venda encontrada neste período
                    </p>
                    <p className="text-xs text-[#8EA4C7] mt-1 max-w-md">
                      Assim que novas vendas forem registradas via postback no período selecionado, elas aparecerão aqui.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              sales.map((sale) => {
                const statusInfo = SALE_STATUS_MAP[sale.status] || {
                  label: sale.status,
                  variant: "default",
                };
                const gadsInfo = GOOGLE_ADS_STATUS_MAP[sale.googleAdsStatus] || {
                  label: sale.googleAdsStatus || "Não enviada",
                  variant: "default",
                };

                return (
                  <tr
                    key={sale.id}
                    className="hover:bg-[#F4F7FC]/80 transition-colors font-medium"
                  >
                    <td className="py-3.5 px-4 font-bold text-[#162846]">
                      {sale.productName}
                    </td>

                    <td
                      className="py-3.5 px-4 text-[#4A5D78] max-w-[180px] truncate"
                      title={sale.campaignName}
                    >
                      {sale.campaignName}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#F4F7FC] font-semibold text-[#162846] text-xs border border-[#E4ECF6]">
                        {sale.platformName}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-extrabold text-[#162846] whitespace-nowrap">
                      {formatCurrency(sale.amount, sale.currency || "USD")}
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-[#3A76F0] whitespace-nowrap">
                      {sale.trafficSource}
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant={statusInfo.variant} dot size="sm">
                        {statusInfo.label}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-[#8EA4C7] whitespace-nowrap text-xs font-semibold">
                      {formatDateTime(sale.saleDate)}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Badge variant={gadsInfo.variant} dot size="sm">
                        {gadsInfo.label}
                      </Badge>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Paginação */}
      <div className="px-6 py-4 border-t border-[#E4ECF6] bg-[#F8FAFD] flex flex-col sm:flex-row items-center justify-between gap-3">
        <span className="text-xs font-semibold text-[#8EA4C7]">
          Página <strong className="text-[#162846]">{page}</strong> de{" "}
          <strong className="text-[#162846]">{totalPages}</strong>
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPageChange && onPageChange(page - 1)}
            disabled={loading || page <= 1}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E4ECF6] bg-white text-xs font-bold text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Anterior
          </button>

          <button
            type="button"
            onClick={() => onPageChange && onPageChange(page + 1)}
            disabled={loading || page >= totalPages}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E4ECF6] bg-white text-xs font-bold text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Próxima
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
