"use client";

import React, { useEffect } from "react";
import { X, Sparkles } from "lucide-react";
import Button from "./Button";
import { cn } from "@/lib/utils";

/**
 * Modal refinado com tipografia moderna Plus Jakarta Sans e sombras suaves.
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  badge = "Etapa 1 — Estrutura Inicial",
  primaryAction,
  secondaryAction,
}) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    }
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop elegante */}
      <div
        className="fixed inset-0 bg-[#162846]/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Conteúdo do Modal */}
      <div className="relative bg-white rounded-2xl shadow-dropdown border border-[#E4ECF6] w-full max-w-lg p-6 sm:p-7 z-10 animate-in fade-in zoom-in-95 duration-200">
        {/* Botão de Fechar */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-[#8EA4C7] hover:text-[#162846] p-2 rounded-xl hover:bg-[#F4F7FC] transition-colors"
          aria-label="Fechar janela"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Cabeçalho */}
        <div className="mb-5 pr-8">
          {badge && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#3A76F0] bg-[#EDF4FE] px-3 py-1 rounded-full mb-2 border border-[#3A76F0]/20">
              <Sparkles className="w-3.5 h-3.5" />
              {badge}
            </span>
          )}
          <h3 className="text-xl font-extrabold text-[#162846] tracking-tight">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#8EA4C7] mt-1 font-medium leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {/* Corpo */}
        <div className="text-xs sm:text-sm text-[#4A5D78] space-y-4 font-medium">{children}</div>

        {/* Rodapé de Ações */}
        <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-[#F0F4FA]">
          {secondaryAction ? (
            <Button
              variant="outline"
              size="md"
              onClick={secondaryAction.onClick || onClose}
            >
              {secondaryAction.label || "Fechar"}
            </Button>
          ) : (
            <Button variant="outline" size="md" onClick={onClose}>
              Entendido
            </Button>
          )}

          {primaryAction && (
            <Button
              variant="primary"
              size="md"
              onClick={primaryAction.onClick}
              disabled={primaryAction.disabled}
            >
              {primaryAction.label}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
