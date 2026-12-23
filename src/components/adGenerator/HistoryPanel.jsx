"use client";

import React from "react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { getLanguageInfo } from "@/lib/adGenerator/languages";
import {
  Clock,
  ExternalLink,
  Trash2,
  FolderOpen,
  Copy,
  History,
} from "lucide-react";

export default function HistoryPanel({
  items,
  loading,
  onLoad,
  onCopyAll,
  onDelete,
}) {
  if (loading) {
    return (
      <div className="bg-white border border-[#E4ECF6] rounded-2xl p-8 text-center text-sm text-[#8EA4C7]">
        Carregando histórico de gerações...
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div className="bg-white border border-[#E4ECF6] rounded-2xl p-10 text-center space-y-2">
        <History className="w-8 h-8 text-[#8EA4C7] mx-auto" />
        <h3 className="text-sm font-bold text-[#123B70]">
          Nenhuma geração salva ainda
        </h3>
        <p className="text-xs text-[#4A5D78]">
          Analise uma página de vendas, gere os anúncios e clique em &ldquo;Salvar
          geração&rdquo; para consultá-los ou editá-los depois.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const langInfo = getLanguageInfo(item.language);
        const formattedDate = item.created_at
          ? new Date(item.created_at).toLocaleString("pt-BR", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "—";

        return (
          <div
            key={item.id}
            className="bg-white border border-[#E4ECF6] rounded-2xl p-4 sm:p-5 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-[#123B70] truncate">
                  {item.product_name || "Produto sem nome"}
                </h3>
                <Badge variant="primary" size="sm">
                  {langInfo?.label || item.language}
                </Badge>
                {item.target_country && (
                  <Badge variant="default" size="sm">
                    {item.target_country}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[#4A5D78]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#8EA4C7]" />
                  {formattedDate}
                </span>
                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1769C2] hover:underline truncate max-w-md"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  {item.source_url}
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                icon={FolderOpen}
                onClick={() => onLoad(item)}
              >
                Abrir e editar
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={Copy}
                onClick={() => onCopyAll(item)}
              >
                Copiar tudo
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                icon={Trash2}
                onClick={() => onDelete(item.id)}
              >
                Excluir
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
