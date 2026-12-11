"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  Bell,
  ChevronRight,
  ChevronDown,
  Settings,
  LogOut,
  CheckCheck,
  ShieldCheck,
  User,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { getRouteMeta } from "@/config/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const INITIAL_NOTIFICATIONS = [
  {
    id: "notif-1",
    title: "Painel TrackFlow ativo",
    message: "Estrutura global do painel carregada com sucesso.",
    time: "Agora",
    unread: true,
  },
  {
    id: "notif-2",
    title: "Banco de dados configurado",
    message: "Prisma ORM e Supabase prontos para os próximos módulos.",
    time: "Hoje",
    unread: false,
  },
];

export default function Header({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
  title,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);

  const notificationsRef = useRef(null);
  const profileRef = useRef(null);

  const routeMeta = getRouteMeta(pathname, title);
  const unreadCount = notifications.filter((n) => n.unread).length;

  // Fecha menus suspensos ao clicar fora ou pressionar Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(e.target)
      ) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Fecha menus ao trocar de rota
  useEffect(() => {
    setNotificationsOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    showToast({
      title: "Notificações lidas",
      message: "Todas as notificações foram marcadas como lidas.",
      type: "success",
    });
  };

  const handleSignOut = async () => {
    setProfileOpen(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      if (typeof window !== "undefined") {
        localStorage.removeItem("trackflow_session");
      }
      showToast({
        title: "Sessão encerrada",
        message: "Você saiu do painel TrackFlow com segurança.",
        type: "info",
      });
      router.push("/login");
      router.refresh();
    } catch {
      showToast({
        title: "Aviso",
        message: "Não foi possível concluir o logout no momento.",
        type: "warning",
      });
    }
  };

  return (
    <header className="sticky top-0 z-30 h-20 bg-white/95 backdrop-blur-md border-b border-[#E4ECF6] px-4 sm:px-8 flex items-center justify-between gap-4">
      {/* Lado Esquerdo: Botão Mobile + Breadcrumb Dinâmico e Título da Página */}
      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
        {/* Botão Hambúrguer Mobile */}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="lg:hidden p-2.5 rounded-xl text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3A76F0] transition-colors flex-shrink-0"
          aria-label="Abrir menu de navegação"
          aria-expanded={mobileOpen}
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Breadcrumb Dinâmico + Título Atual */}
        <div className="min-w-0 flex flex-col justify-center">
          <nav
            aria-label="Breadcrumb"
            className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-[#8EA4C7]"
          >
            {routeMeta.breadcrumb.map((crumb, index) => {
              const isLast = index === routeMeta.breadcrumb.length - 1;
              return (
                <React.Fragment key={`${crumb}-${index}`}>
                  {index > 0 && (
                    <ChevronRight
                      className="w-3.5 h-3.5 text-[#8EA4C7]/70 flex-shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  {index === 0 ? (
                    <Link
                      href="/"
                      className="hover:text-[#3A76F0] transition-colors focus:outline-none focus-visible:underline"
                    >
                      {crumb}
                    </Link>
                  ) : isLast ? (
                    <span className="text-[#3A76F0] font-semibold truncate">
                      {crumb}
                    </span>
                  ) : (
                    <span className="truncate">{crumb}</span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          <h2 className="text-base sm:text-lg font-bold text-[#162846] tracking-tight truncate leading-snug">
            {routeMeta.title}
          </h2>
        </div>
      </div>

      {/* Lado Direito: Notificações + Menu do Usuário */}
      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        {/* Área de Notificações */}
        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            onClick={() => {
              setNotificationsOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            className={cn(
              "relative p-2.5 rounded-xl text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3A76F0] transition-colors",
              notificationsOpen && "bg-[#EDF4FE] text-[#3A76F0]"
            )}
            title="Notificações"
            aria-label="Notificações"
            aria-haspopup="true"
            aria-expanded={notificationsOpen}
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span
                className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#3A76F0] ring-2 ring-white"
                aria-hidden="true"
              />
            )}
          </button>

          {/* Dropdown de Notificações */}
          {notificationsOpen && (
            <div
              role="region"
              aria-label="Central de notificações"
              className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-2xl border border-[#E4ECF6] shadow-dropdown overflow-hidden z-50"
            >
              <div className="px-4 py-3 border-b border-[#EDF2F8] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#162846]">
                    Notificações
                  </span>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#EDF4FE] text-[#3A76F0]">
                      {unreadCount} nova{unreadCount > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3A76F0] hover:text-[#2A63D8] focus:outline-none focus-visible:underline"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Marcar lidas
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#EDF2F8] max-h-72 overflow-y-auto">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "px-4 py-3 text-left transition-colors",
                      item.unread ? "bg-[#EDF4FE]/40" : "bg-white"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-[#162846]">
                        {item.title}
                      </p>
                      <span className="text-[10px] text-[#8EA4C7] flex-shrink-0">
                        {item.time}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A5D78] mt-1 leading-relaxed">
                      {item.message}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Menu de Perfil do Usuário */}
        <div
          className="relative pl-2 sm:pl-3 border-l border-[#E4ECF6]"
          ref={profileRef}
        >
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotificationsOpen(false);
            }}
            className="flex items-center gap-2.5 sm:gap-3 p-1 rounded-xl hover:bg-[#F4F7FC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3A76F0] transition-colors"
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            aria-label="Menu do perfil do usuário"
          >
            <div className="text-right hidden md:block">
              <span className="text-[11px] text-[#8EA4C7] font-medium block leading-tight">
                Administrador
              </span>
              <span className="text-sm font-bold text-[#162846] leading-tight block">
                TrackFlow Admin
              </span>
            </div>

            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#1E355B] to-[#3A76F0] text-white flex items-center justify-center font-bold text-xs shadow-card ring-2 ring-white flex-shrink-0">
              AD
            </div>

            <ChevronDown
              className={cn(
                "w-4 h-4 text-[#8EA4C7] hidden sm:block transition-transform duration-200",
                profileOpen && "rotate-180 text-[#162846]"
              )}
              aria-hidden="true"
            />
          </button>

          {/* Dropdown do Perfil */}
          {profileOpen && (
            <div
              role="menu"
              aria-label="Opções da conta"
              className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-[#E4ECF6] shadow-dropdown overflow-hidden z-50"
            >
              <div className="px-4 py-3 border-b border-[#EDF2F8] bg-[#F4F7FC]/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#EDF4FE] text-[#3A76F0] flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#162846] truncate">
                      Administrador
                    </p>
                    <p className="text-[11px] text-[#8EA4C7] truncate flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                      Acesso Total
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-1.5 space-y-0.5">
                <Link
                  href="/configuracoes"
                  role="menuitem"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC] focus:outline-none focus-visible:bg-[#EDF4FE] transition-colors"
                >
                  <Settings className="w-4 h-4 text-[#8EA4C7]" />
                  Configurações
                </Link>

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 focus:outline-none focus-visible:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Sair
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
