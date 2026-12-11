"use client";

import React from "react";
import Badge from "@/components/ui/Badge";
import { formatNumber } from "@/lib/utils";
import { Layers, Info } from "lucide-react";

/**
 * Tabela de Campanhas Recentes com estética clean e tipografia moderna.
 */
export default function RecentCampaignsTable({ campaigns = [] }) {
  return (
    <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card hover:shadow-cardHover transition-all overflow-hidden flex flex-col justify-between">
      {/* Cabeçalho */}
      <div className="p-6 border-b border-[#E4ECF6] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-extrabold text-[#162846]">
              Campanhas recentes
            </h3>
            <span
              className="text-[#8EA4C7] hover:text-[#3A76F0] cursor-help"
              title="Resumo das campanhas principais monitoradas"
            >
              <Info className="w-3.5 h-3.5 opacity-70" />
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EDF4FE] text-[#3A76F0] border border-[#3A76F0]/20">
              Demonstrativo
            </span>
          </div>
          <p className="text-xs text-[#8EA4C7] mt-1 font-medium">
            Desempenho consolidado das principais campanhas ativas.
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#8EA4C7] font-semibold">
          <Layers className="w-4 h-4 text-[#3A76F0]" />
          <span>{campaigns.length} ativas</span>
        </div>
      </div>

      {/* Tabela Responsiva */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-[#F8FAFD] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
            <tr>
              <th className="py-4 px-5">Nome da campanha</th>
              <th className="py-4 px-4">Produto</th>
              <th className="py-4 px-4">Origem</th>
              <th className="py-4 px-4 text-right">Cliques</th>
              <th className="py-4 px-4 text-right">Vendas</th>
              <th className="py-4 px-5 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
            {campaigns.map((camp) => (
              <tr
                key={camp.id}
                className="hover:bg-[#F4F7FC]/80 transition-colors group font-medium"
              >
                {/* Nome da Campanha */}
                <td className="py-4 px-5 font-bold text-[#162846]">
                  {camp.nome}
                </td>

                {/* Produto */}
                <td className="py-4 px-4 text-[#162846]">
                  {camp.produto}
                </td>

                {/* Origem do tráfego */}
                <td className="py-4 px-4 font-semibold text-[#3A76F0]">
                  {camp.origem}
                </td>

                {/* Cliques */}
                <td className="py-4 px-4 text-right font-semibold text-[#4A5D78]">
                  {formatNumber(camp.cliques)}
                </td>

                {/* Vendas */}
                <td className="py-4 px-4 text-right font-extrabold text-[#162846]">
                  {formatNumber(camp.vendas)}
                </td>

                {/* Status */}
                <td className="py-4 px-5 text-center">
                  <Badge dot size="sm">
                    {camp.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
