"use client";

import React from "react";
import { FolderSearch } from "lucide-react";
import Button from "./Button";
import { cn } from "@/lib/utils";

/**
 * Estado vazio moderno e acessível.
 */
export default function EmptyState({
  icon: Icon = FolderSearch,
  title = "Nenhum registro encontrado",
  description = "Ainda não existem dados cadastrados para visualização.",
  actionLabel,
  onAction,
  className = "",
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center p-8 sm:p-14 bg-white rounded-2xl border border-dashed border-[#CBD8EB] shadow-card",
        className
      )}
    >
      <div className="w-16 h-16 rounded-2xl bg-[#EDF4FE] text-[#3A76F0] flex items-center justify-center mb-4 shadow-sm border border-[#3A76F0]/20">
        <Icon className="w-8 h-8" />
      </div>

      <h3 className="text-base sm:text-lg font-extrabold text-[#162846] mb-1.5 tracking-tight">
        {title}
      </h3>

      <p className="text-xs sm:text-sm text-[#8EA4C7] max-w-md mb-6 leading-relaxed font-medium">
        {description}
      </p>

      {actionLabel && onAction && (
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
