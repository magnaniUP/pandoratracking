"use client";

import React, { useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { ToastProvider } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

export default function AppLayout({ children, title }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <ToastProvider>
      <div className="min-h-screen bg-[#F4F7FC] text-[#4A5D78] flex flex-col font-sans overflow-x-clip">
        {/* Link de acessibilidade para navegação por teclado */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#3A76F0] focus:text-white focus:text-xs focus:font-semibold focus:shadow-button"
        >
          Pular para o conteúdo principal
        </a>

        {/* Menu Lateral Estilizado */}
        <Sidebar
          collapsed={collapsed}
          setCollapsed={setCollapsed}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
        />

        {/* Área Principal de Conteúdo */}
        <div
          className={cn(
            "flex-1 flex flex-col transition-all duration-300 ease-in-out min-w-0",
            collapsed ? "lg:pl-[84px]" : "lg:pl-64"
          )}
        >
          {/* Barra Superior */}
          <Header
            collapsed={collapsed}
            setCollapsed={setCollapsed}
            mobileOpen={mobileOpen}
            setMobileOpen={setMobileOpen}
            title={title}
          />

          {/* Conteúdo Central da Página */}
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto focus:outline-none"
          >
            {children}
          </main>

          {/* Rodapé da Aplicação */}
          <footer className="py-5 px-4 sm:px-8 border-t border-[#E4ECF6] bg-white text-center text-xs text-[#8EA4C7]">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 max-w-7xl mx-auto">
              <span>
                © 2026 <strong>TrackFlow</strong> — Affiliate Tracking Platform.
              </span>
              <span className="text-[11px] font-medium text-[#8EA4C7]">
                Estrutura Global do Painel • Versão 1.0.0
              </span>
            </div>
          </footer>
        </div>
      </div>
    </ToastProvider>
  );
}
