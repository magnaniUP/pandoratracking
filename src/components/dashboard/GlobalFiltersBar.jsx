"use client";

import React from "react";
import { Filter, RotateCcw } from "lucide-react";

export default function GlobalFiltersBar({
  filters,
  onChange,
  onReset,
  options = {},
  showSaleStatus = true,
  showCurrency = true,
}) {
  const {
    campaigns = [],
    products = [],
    platforms = [],
    trafficSources = [],
    saleStatuses = [],
    currencies = [],
  } = options;

  const hasActiveFilters = Boolean(
    filters.campaignId ||
      filters.productName ||
      filters.platformId ||
      filters.trafficSource ||
      filters.saleStatus ||
      filters.currency
  );

  const selectClass =
    "h-9 px-3 rounded-xl border border-[#DCE6F5] bg-white text-xs font-semibold text-[#162846] focus:outline-none focus:ring-2 focus:ring-[#1769C2]/30 focus:border-[#1769C2]";

  return (
    <div className="bg-white rounded-2xl border border-[#E4ECF6] p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#1769C2]" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#123B70]">
            Filtros Globais
          </span>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1769C2] hover:text-[#123B70] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpar filtros
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <select
          aria-label="Filtrar por campanha"
          value={filters.campaignId || ""}
          onChange={(e) => onChange("campaignId", e.target.value)}
          className={selectClass}
        >
          <option value="">Todas as campanhas</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por produto"
          value={filters.productName || ""}
          onChange={(e) => onChange("productName", e.target.value)}
          className={selectClass}
        >
          <option value="">Todos os produtos</option>
          {products.map((prod) => (
            <option key={prod} value={prod}>
              {prod}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por plataforma"
          value={filters.platformId || ""}
          onChange={(e) => onChange("platformId", e.target.value)}
          className={selectClass}
        >
          <option value="">Todas as plataformas</option>
          {platforms.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por origem de tráfego"
          value={filters.trafficSource || ""}
          onChange={(e) => onChange("trafficSource", e.target.value)}
          className={selectClass}
        >
          <option value="">Todas as origens</option>
          {trafficSources.map((src) => (
            <option key={src} value={src}>
              {src}
            </option>
          ))}
        </select>

        {showSaleStatus && (
          <select
            aria-label="Filtrar por status da venda"
            value={filters.saleStatus || ""}
            onChange={(e) => onChange("saleStatus", e.target.value)}
            className={selectClass}
          >
            <option value="">Todos os status</option>
            {saleStatuses.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>
        )}

        {showCurrency && (
          <select
            aria-label="Filtrar por moeda"
            value={filters.currency || ""}
            onChange={(e) => onChange("currency", e.target.value)}
            className={selectClass}
          >
            <option value="">Todas as moedas</option>
            {currencies.map((curr) => (
              <option key={curr} value={curr}>
                {curr}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}
