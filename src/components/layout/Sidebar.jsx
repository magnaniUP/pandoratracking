"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, UserCheck, X } from "lucide-react";
import Logo from "./Logo";
import { SIDEBAR_GROUPS, MENU_ITEMS } from "@/config/navigation";
import { cn } from "@/lib/utils";

export { MENU_ITEMS };

export default function Sidebar({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) {
  const pathname = usePathname();

  // Fecha o menu mobile ao pressionar Escape
  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, setMobileOpen]);

  return (
    <>
      {/* Backdrop sobreposto para mobile e tablet */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#162846]/60 backdrop-blur-sm lg:hidden transition-opacity duration-300"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar fixa no desktop e sobreposta no mobile */}
      <aside
        aria-label="Menu lateral de navegação"
        className={cn(
          "fixed top-0 bottom-0 left-0 z-50 lg:z-40 flex flex-col bg-[#1E355B] text-white shadow-2xl transition-all duration-300 ease-in-out",
          "lg:rounded-tr-[28px] lg:rounded-br-[28px]",
          collapsed ? "lg:w-[84px]" : "lg:w-64",
          mobileOpen
            ? "translate-x-0 w-72"
            : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Topo da Sidebar: Identidade TrackFlow + Botão Recolher/Fechar */}
        <div
          className={cn(
            "h-20 flex items-center flex-shrink-0 border-b border-white/10 transition-all duration-300",
            collapsed
              ? "lg:flex-col lg:justify-center lg:gap-1 lg:px-2 lg:py-2 justify-between px-5"
              : "justify-between px-5"
          )}
        >
          <Logo collapsed={collapsed} />

          {/* Botão de Toggle no Desktop */}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className={cn(
              "hidden lg:flex items-center justify-center rounded-lg text-[#8EA4C7] hover:text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5E9BFF] transition-colors",
              collapsed ? "w-6 h-6 mt-0.5" : "w-7 h-7"
            )}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>

          {/* Botão Fechar no Mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-2 rounded-lg text-[#8EA4C7] hover:text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5E9BFF] transition-colors"
            aria-label="Fechar menu de navegação"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Grupos Organizados de Navegação */}
        <nav
          className="flex-1 py-5 px-3.5 space-y-5 overflow-y-auto overflow-x-hidden"
          aria-label="Módulos do painel"
        >
          {SIDEBAR_GROUPS.map((group, groupIndex) => (
            <div key={group.id} className="space-y-1.5">
              {/* Cabeçalho do Grupo */}
              {!collapsed ? (
                <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#8EA4C7]/75 select-none">
                  {group.label}
                </div>
              ) : (
                groupIndex > 0 && (
                  <div
                    className="mx-3 my-2 border-t border-white/10"
                    aria-hidden="true"
                  />
                )
              )}

              {/* Itens do Grupo */}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/" && pathname.startsWith(item.href));

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-[13.5px] transition-all duration-200 group relative select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5E9BFF]",
                        isActive
                          ? "bg-[#2C4B7E] text-white font-semibold shadow-inner shadow-black/15"
                          : "text-[#8EA4C7] hover:text-white hover:bg-white/5",
                        collapsed && "lg:justify-center lg:px-0"
                      )}
                    >
                      {/* Ícone com destaque quando ativo */}
                      <div
                        className={cn(
                          "flex items-center justify-center rounded-lg transition-colors flex-shrink-0",
                          collapsed &&
                            isActive &&
                            "lg:bg-[#3A76F0] lg:p-2 lg:text-white lg:shadow-button"
                        )}
                      >
                        <Icon
                          className={cn(
                            "w-[18px] h-[18px] transition-colors",
                            isActive
                              ? "text-white"
                              : "text-[#8EA4C7] group-hover:text-white"
                          )}
                          aria-hidden="true"
                        />
                      </div>

                      {!collapsed && (
                        <span className="truncate tracking-wide">
                          {item.label}
                        </span>
                      )}

                      {/* Marcador lateral ativo */}
                      {!collapsed && isActive && (
                        <span
                          className="ml-auto w-1.5 h-1.5 rounded-full bg-[#5E9BFF] shadow-sm shadow-[#5E9BFF] flex-shrink-0"
                          aria-hidden="true"
                        />
                      )}

                      {/* Tooltip flutuante no modo recolhido (desktop) */}
                      {collapsed && (
                        <span
                          role="tooltip"
                          className="hidden lg:block absolute left-full ml-4 px-3 py-1.5 bg-[#162846] text-white text-xs font-semibold rounded-lg shadow-dropdown opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity z-50 border border-white/10"
                        >
                          {item.label}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Rodapé da Sidebar */}
        <div className="p-3.5 border-t border-white/10 bg-[#162846]/60 lg:rounded-br-[28px] flex-shrink-0 space-y-2.5">
          {/* Identificação do Usuário */}
          <div
            className={cn(
              "flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/5 transition-colors",
              collapsed && "lg:justify-center lg:p-2"
            )}
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#3A76F0] to-[#5E9BFF] text-white flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-sm">
              <UserCheck className="w-4 h-4" aria-hidden="true" />
            </div>

            {!collapsed && (
              <div className="flex-1 min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold text-white truncate">
                    Administrador
                  </p>
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0"
                    title="Online"
                  />
                </div>
                <p className="text-[11px] text-[#8EA4C7] truncate mt-0.5">
                  Acesso Total
                </p>
              </div>
            )}
          </div>

          {/* Versão do Sistema */}
          {!collapsed ? (
            <div className="px-2 pt-0.5 flex items-center justify-between text-[11px] text-[#8EA4C7]">
              <span className="font-semibold text-white/90">
                Track<span className="text-[#5E9BFF]">Flow</span>
              </span>
              <span className="font-mono bg-white/10 text-[#8EA4C7] px-2 py-0.5 rounded text-[10px] font-bold">
                v1.0.0
              </span>
            </div>
          ) : (
            <div className="text-center font-mono text-[10px] font-bold text-[#8EA4C7]">
              1.0.0
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
