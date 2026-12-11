"use client";

import React from "react";
import { Calendar } from "lucide-react";
import {
  DASHBOARD_PERIODS,
  PERIOD_OPTIONS,
} from "@/lib/dashboard/dateRange";
import { cn } from "@/lib/utils";

/**
 * Filtro de períodos do Dashboard TrackFlow.
 * Suporta: Hoje, Ontem, Últimos 7 dias, Últimos 30 dias,
 * Este mês, Mês anterior e Período personalizado.
 */
export default function PeriodFilter({
  currentPeriod,
  onSelectPeriod,
  customStart = "",
  customEnd = "",
  onCustomDateChange,
  onApplyCustomRange,
  className = "",
}) {
  const isCustom = currentPeriod === DASHBOARD_PERIODS.CUSTOM;

  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-[#E4ECF6] rounded-2xl shadow-card">
        <div className="hidden sm:flex items-center pl-2.5 pr-1.5 text-[#8EA4C7] text-xs font-semibold">
          <Calendar className="w-3.5 h-3.5 mr-1.5 text-[#3A76F0]" />
          <span>Período:</span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {PERIOD_OPTIONS.map((option) => {
            const isActive = currentPeriod === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onSelectPeriod && onSelectPeriod(option.id)}
                aria-pressed={isActive}
                className={cn(
                  "px-3 py-1.5 text-xs font-bold rounded-xl transition-all duration-200 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3A76F0]",
                  isActive
                    ? "bg-[#3A76F0] text-white shadow-button"
                    : "text-[#4A5D78] hover:bg-[#F4F7FC] hover:text-[#162846]"
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inputs de Período Personalizado */}
      {isCustom && (
        <div className="flex flex-wrap items-end gap-3 p-3.5 bg-white border border-[#E4ECF6] rounded-2xl shadow-card">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="dashboard-custom-start"
              className="text-[11px] font-semibold text-[#8EA4C7]"
            >
              Data inicial
            </label>
            <input
              id="dashboard-custom-start"
              type="date"
              value={customStart}
              onChange={(e) =>
                onCustomDateChange && onCustomDateChange("start", e.target.value)
              }
              className="px-3 py-1.5 text-xs font-semibold text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="dashboard-custom-end"
              className="text-[11px] font-semibold text-[#8EA4C7]"
            >
              Data final
            </label>
            <input
              id="dashboard-custom-end"
              type="date"
              value={customEnd}
              onChange={(e) =>
                onCustomDateChange && onCustomDateChange("end", e.target.value)
              }
              className="px-3 py-1.5 text-xs font-semibold text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
            />
          </div>

          <button
            type="button"
            onClick={() => onApplyCustomRange && onApplyCustomRange()}
            disabled={!customStart || !customEnd}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3A76F0] text-white hover:bg-[#2A63D8] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-button"
          >
            Aplicar período
          </button>
        </div>
      )}
    </div>
  );
}
