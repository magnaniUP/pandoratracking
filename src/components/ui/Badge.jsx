"use client";

import React from "react";
import { cn } from "@/lib/utils";

/**
 * Componente Badge com estilo refinado de pílulas da imagem de referência.
 */
export default function Badge({
  children,
  variant = "default",
  size = "md",
  className = "",
  dot = false,
}) {
  const variants = {
    default: "bg-[#F4F7FC] text-[#4A5D78] border-[#E4ECF6]",
    primary: "bg-[#EDF4FE] text-[#3A76F0] border-[#3A76F0]/25 font-bold",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200/80 font-bold",
    warning: "bg-amber-50 text-amber-700 border-amber-200/80 font-bold",
    danger: "bg-rose-50 text-rose-700 border-rose-200/80 font-bold",
    info: "bg-sky-50 text-sky-700 border-sky-200 font-bold",
    demo: "bg-[#EDF4FE] text-[#3A76F0] border-[#3A76F0]/20 font-bold",
    inactive: "bg-[#F4F7FC] text-[#8EA4C7] border-[#E4ECF6]",
  };

  // Mapeamento automático de status comuns em pt-BR
  let resolvedVariant = variant;
  const normalized = typeof children === "string" ? children.toLowerCase().trim() : "";

  if (["ativa", "aprovada", "conectado", "processado", "sucesso", "new"].includes(normalized)) {
    resolvedVariant = "success";
  } else if (["pendente", "aguardando", "em análise", "trial"].includes(normalized)) {
    resolvedVariant = "warning";
  } else if (["reembolsada", "chargeback", "cancelada", "erro", "não conectado", "lost"].includes(normalized)) {
    resolvedVariant = "danger";
  } else if (["pausada", "inativa", "arquivada"].includes(normalized)) {
    resolvedVariant = "inactive";
  } else if (["demonstrativo", "fictício", "dados fictícios", "etapa 1"].includes(normalized)) {
    resolvedVariant = "demo";
  }

  const sizes = {
    sm: "text-[11px] px-2.5 py-0.5 font-bold",
    md: "text-xs px-3 py-1 font-bold",
    lg: "text-sm px-3.5 py-1.5 font-extrabold",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border leading-none transition-colors select-none",
        variants[resolvedVariant] || variants.default,
        sizes[size],
        className
      )}
    >
      {dot && (
        <span
          className={cn(
            "w-1.5 h-1.5 rounded-full",
            resolvedVariant === "success" && "bg-emerald-500",
            resolvedVariant === "warning" && "bg-amber-500 animate-pulse",
            resolvedVariant === "danger" && "bg-rose-500",
            resolvedVariant === "primary" && "bg-[#3A76F0]",
            resolvedVariant === "demo" && "bg-[#3A76F0]",
            resolvedVariant === "inactive" && "bg-[#8EA4C7]"
          )}
        />
      )}
      {children}
    </span>
  );
}
