"use client";

import React from "react";
import { ArrowUpRight, ArrowDownRight, Info } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Card de Indicador do Dashboard TrackFlow.
 * Suporta estado de carregamento (skeleton), valor indisponível e comparação com período anterior.
 */
export default function MetricCard({
  title,
  value,
  variation = null,
  isPositive = true,
  icon: Icon,
  badgeText = null,
  source = null,
  description,
  loading = false,
  unavailable = false,
  className = "",
}) {
  if (loading) {
    return (
      <div
        className={cn(
          "bg-white rounded-2xl border border-[#E4ECF6] p-5 shadow-card animate-pulse flex flex-col justify-between min-h-[148px]",
          className
        )}
        aria-busy="true"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="h-3.5 w-24 bg-[#EDF2F8] rounded-md" />
          <div className="h-4 w-4 bg-[#EDF2F8] rounded-full" />
        </div>
        <div className="my-3 flex items-center justify-between">
          <div className="h-8 w-28 bg-[#E4ECF6] rounded-lg" />
          <div className="h-9 w-9 bg-[#EDF2F8] rounded-xl" />
        </div>
        <div className="pt-2 border-t border-[#F0F4FA]">
          <div className="h-3 w-32 bg-[#EDF2F8] rounded-md" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative bg-white rounded-2xl border border-[#E4ECF6] p-5 shadow-card hover:shadow-cardHover transition-all duration-200 group flex flex-col justify-between",
        className
      )}
    >
      {/* Topo do Card */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[12.5px] font-semibold text-[#8EA4C7] truncate tracking-normal">
            {title}
          </span>
          <span
            className="text-[#8EA4C7] hover:text-[#3A76F0] cursor-help transition-colors flex-shrink-0"
            title={description || `Indicador: ${title}`}
          >
            <Info className="w-3.5 h-3.5 opacity-70" />
          </span>
        </div>

        {badgeText && (
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EDF4FE] text-[#3A76F0] border border-[#3A76F0]/20 flex-shrink-0">
            {badgeText}
          </span>
        )}
      </div>

      {/* Valor Principal */}
      <div className="my-2 flex items-baseline justify-between gap-2">
        <div
          className={cn(
            "font-extrabold tracking-tight truncate",
            unavailable
              ? "text-lg sm:text-xl text-[#8EA4C7]"
              : "text-2xl sm:text-3xl text-[#162846]"
          )}
        >
          {value}
        </div>

        {Icon && (
          <div className="w-9 h-9 rounded-xl bg-[#F4F7FC] text-[#3A76F0] flex items-center justify-center flex-shrink-0 group-hover:bg-[#3A76F0] group-hover:text-white transition-all duration-200">
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      {/* Rodapé: Variação Percentual quando houver dados suficientes */}
      <div className="flex items-center gap-1.5 text-xs pt-2 mt-1 border-t border-[#F0F4FA] min-h-[28px]">
        {variation ? (
          <>
            <span
              className={cn(
                "inline-flex items-center text-xs font-bold px-1.5 py-0.5 rounded-md flex-shrink-0",
                isPositive
                  ? "text-emerald-700 bg-emerald-50"
                  : "text-rose-700 bg-rose-50"
              )}
            >
              {isPositive ? (
                <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />
              )}
              {variation}
            </span>
            <span className="text-[#8EA4C7] text-[11px] truncate">
              vs. período anterior
            </span>
          </>
        ) : (
          <span className="text-[#8EA4C7] text-[11px] truncate">
            {description || "Sem dados anteriores para comparação"}
          </span>
        )}
      </div>

      {source && (
        <div className="mt-1.5 text-[10px] font-medium text-[#8EA4C7]/90 truncate">
          Origem: {source}
        </div>
      )}
    </div>
  );
}
