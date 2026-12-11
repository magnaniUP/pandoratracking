"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import {
  Settings,
  Sliders,
  Radio,
  Bell,
  Plug,
  Shield,
  FileText,
  Download,
  Trash2,
  Save,
  RefreshCw,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const TABS = [
  { id: "geral", label: "Geral", icon: Sliders },
  { id: "rastreamento", label: "Rastreamento", icon: Radio },
  { id: "notificacoes", label: "Notificações", icon: Bell },
  { id: "integracoes", label: "Integrações", icon: Plug },
  { id: "privacidade", label: "Privacidade", icon: Shield },
  { id: "auditoria", label: "Auditoria & Backup", icon: FileText },
];

export default function ConfiguracoesPage() {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState("geral");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cleaning, setCleaning] = useState(false);

  const [settings, setSettings] = useState({
    system_name: "Pandoratracking",
    admin_name: "Administrador",
    language: "pt-BR",
    timezone: "America/Sao_Paulo",
    default_currency: "USD",
    date_format: "DD/MM/YYYY",
    compact_tables: false,
    auto_refresh_seconds: 60,
    default_utm_source: "",
    default_utm_medium: "",
    default_click_id_param: "click_id",
    default_subid_param: "subid",
    default_presell_reference_seconds: 60,
    capture_scroll_events: true,
    capture_time_events: true,
    capture_cta_events: true,
    visitor_id_cookie_days: 30,
    require_consent_banner: false,
    anonymize_ip: true,
    anonymize_user_agent: false,
    clicks_retention_days: 180,
    presell_retention_days: 90,
    logs_retention_days: 90,
    last_cleanup_at: null,
  });

  const [integrations, setIntegrations] = useState(null);
  const [recentNotifications, setRecentNotifications] = useState([]);

  // Auditoria
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPagination, setAuditPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      const payload = await res.json();
      if (res.ok && payload.ok) {
        setSettings((prev) => ({ ...prev, ...(payload.data.settings || {}) }));
        setIntegrations(payload.data.integrations || null);
        setRecentNotifications(payload.data.recentNotifications || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAuditLogs = useCallback(async () => {
    try {
      const res = await fetch(`/api/audit?page=${auditPage}&pageSize=12`, {
        cache: "no-store",
      });
      const payload = await res.json();
      if (res.ok && payload.ok) {
        setAuditLogs(payload.data.items || []);
        setAuditPagination(
          payload.data.pagination || { page: 1, totalPages: 1, total: 0 }
        );
      }
    } catch {
      // ignore
    }
  }, [auditPage]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (activeTab === "auditoria") {
      loadAuditLogs();
    }
  }, [activeTab, loadAuditLogs]);

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload?.error || "Erro ao salvar configurações.");
      }
      setSettings((prev) => ({ ...prev, ...payload.data }));
      showToast({
        title: "Configurações salvas",
        message: "Todas as preferências foram gravadas no banco de dados.",
        type: "success",
      });
    } catch (err) {
      showToast({
        title: "Falha ao salvar",
        message: err?.message || "Verifique os valores informados.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRunCleanup = async () => {
    if (
      !window.confirm(
        "Deseja remover agora os registros expirados conforme os prazos de retenção configurados?"
      )
    ) {
      return;
    }
    setCleaning(true);
    try {
      const res = await fetch("/api/retention/cleanup", { method: "POST" });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload?.error || "Erro na limpeza.");
      }
      const r = payload.data;
      showToast({
        title: "Limpeza concluída",
        message: `Removidos: ${r.deletedClicks} cliques, ${r.deletedPresellEvents} presells, ${r.deletedPostbackLogs} logs postback, ${r.deletedAuditLogs} auditorias.`,
        type: "success",
      });
      loadSettings();
    } catch (err) {
      showToast({
        title: "Erro na limpeza",
        message: err?.message || "Não foi possível executar.",
        type: "error",
      });
    } finally {
      setCleaning(false);
    }
  };

  const inputClass =
    "w-full h-10 px-3.5 rounded-xl border border-[#DCE6F5] bg-[#F7F9FC] focus:bg-white text-sm text-[#162846] focus:outline-none focus:ring-2 focus:ring-[#1769C2]/30";

  return (
    <AppLayout title="Configurações">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70] flex items-center gap-2.5">
              <Settings className="w-7 h-7 text-[#1769C2]" />
              Configurações do Sistema
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 font-medium">
              Configurações centralizadas, privacidade LGPD/GDPR, auditoria de segurança e backup.
            </p>
          </div>

          <Button
            icon={Save}
            onClick={handleSave}
            loading={saving}
            disabled={loading}
          >
            Salvar Configurações
          </Button>
        </div>

        {/* Navegação por Abas */}
        <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-[#E4ECF6] shadow-card">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  active
                    ? "bg-[#1769C2] text-white"
                    : "text-[#64748B] hover:bg-[#EAF2FC] hover:text-[#123B70]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E4ECF6] p-8 text-center text-sm text-[#8EA4C7]">
            Carregando configurações...
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* ABA GERAL */}
            {activeTab === "geral" && (
              <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-5">
                <h2 className="text-base font-extrabold text-[#123B70]">
                  Configurações Gerais
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Nome do Sistema
                    </label>
                    <input
                      type="text"
                      value={settings.system_name}
                      onChange={(e) =>
                        setSettings({ ...settings, system_name: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Nome do Administrador
                    </label>
                    <input
                      type="text"
                      value={settings.admin_name}
                      onChange={(e) =>
                        setSettings({ ...settings, admin_name: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Idioma
                    </label>
                    <select
                      value={settings.language}
                      onChange={(e) =>
                        setSettings({ ...settings, language: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="pt-BR">Português (Brasil)</option>
                      <option value="en-US">English (US)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Fuso Horário
                    </label>
                    <select
                      value={settings.timezone}
                      onChange={(e) =>
                        setSettings({ ...settings, timezone: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="America/Sao_Paulo">America/Sao_Paulo (UTC-3)</option>
                      <option value="America/New_York">America/New_York (UTC-5)</option>
                      <option value="America/Los_Angeles">America/Los_Angeles (UTC-8)</option>
                      <option value="UTC">UTC</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Moeda Padrão
                    </label>
                    <select
                      value={settings.default_currency}
                      onChange={(e) =>
                        setSettings({ ...settings, default_currency: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="USD">USD (Dólar Americano)</option>
                      <option value="BRL">BRL (Real Brasileiro)</option>
                      <option value="EUR">EUR (Euro)</option>
                      <option value="GBP">GBP (Libra Esterlina)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Formato de Data
                    </label>
                    <select
                      value={settings.date_format}
                      onChange={(e) =>
                        setSettings({ ...settings, date_format: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="DD/MM/YYYY">DD/MM/AAAA</option>
                      <option value="YYYY-MM-DD">AAAA-MM-DD</option>
                      <option value="MM/DD/YYYY">MM/DD/AAAA</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs font-semibold text-[#123B70]">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.compact_tables)}
                    onChange={(e) =>
                      setSettings({ ...settings, compact_tables: e.target.checked })
                    }
                    className="rounded border-[#DCE6F5]"
                  />
                  Preferência de exibição: modo compacto nas tabelas de análise
                </label>
              </div>
            )}

            {/* ABA RASTREAMENTO */}
            {activeTab === "rastreamento" && (
              <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-5">
                <h2 className="text-base font-extrabold text-[#123B70]">
                  Configurações de Rastreamento
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      UTM Source Padrão
                    </label>
                    <input
                      type="text"
                      value={settings.default_utm_source || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, default_utm_source: e.target.value })
                      }
                      placeholder="Ex.: google"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      UTM Medium Padrão
                    </label>
                    <input
                      type="text"
                      value={settings.default_utm_medium || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, default_utm_medium: e.target.value })
                      }
                      placeholder="Ex.: cpc"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Parâmetro Padrão de click_id
                    </label>
                    <input
                      type="text"
                      value={settings.default_click_id_param}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          default_click_id_param: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Parâmetro Padrão de subid / aff_sub
                    </label>
                    <input
                      type="text"
                      value={settings.default_subid_param}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          default_subid_param: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Tempo de Referência Padrão das Presells (segundos)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={3600}
                      value={settings.default_presell_reference_seconds}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          default_presell_reference_seconds: Number(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Validade do Identificador do Visitante (dias)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={settings.visitor_id_cookie_days}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          visitor_id_cookie_days: Number(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="text-xs font-bold text-[#123B70]">
                    Captura de Eventos de Presell
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#162846]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.capture_time_events)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          capture_time_events: e.target.checked,
                        })
                      }
                    />
                    Capturar marcos de tempo de permanência (10s, 30s, 60s, 120s)
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#162846]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.capture_scroll_events)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          capture_scroll_events: e.target.checked,
                        })
                      }
                    />
                    Capturar profundidade de rolagem (25%, 50%, 75%, 90%)
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#162846]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.capture_cta_events)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          capture_cta_events: e.target.checked,
                        })
                      }
                    />
                    Capturar cliques em botões e links de CTA
                  </label>
                </div>
              </div>
            )}

            {/* ABA NOTIFICAÇÕES */}
            {activeTab === "notificacoes" && (
              <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-[#123B70]">
                    Notificações e Histórico do Telegram
                  </h2>
                  <Link href="/telegram">
                    <Button variant="secondary" size="sm">
                      Gerenciar Telegram
                    </Button>
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                    <div className="text-[#8EA4C7] font-semibold">Status</div>
                    <div className="mt-1 font-bold text-[#123B70]">
                      {integrations?.telegram?.connection_status || "DISCONNECTED"}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                    <div className="text-[#8EA4C7] font-semibold">Bot</div>
                    <div className="mt-1 font-bold text-[#123B70]">
                      {integrations?.telegram?.bot_username
                        ? `@${integrations.telegram.bot_username}`
                        : "Não configurado"}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                    <div className="text-[#8EA4C7] font-semibold">Alertas Ativos</div>
                    <div className="mt-1 font-bold text-[#123B70]">
                      {integrations?.telegram?.notifications_enabled
                        ? "Habilitado"
                        : "Desabilitado"}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase text-[#8EA4C7] mb-2">
                    Últimas Notificações Registradas
                  </h3>
                  {recentNotifications.length === 0 ? (
                    <p className="text-xs text-[#8EA4C7]">
                      Nenhuma notificação enviada até o momento.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {recentNotifications.map((n) => (
                        <div
                          key={n.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FC] text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#123B70]">
                              {n.event_type || "EVENTO"}
                            </span>
                            <span className="text-[#8EA4C7] ml-2">
                              {new Date(n.created_at).toLocaleString("pt-BR")}
                            </span>
                          </div>
                          <Badge
                            variant={
                              n.notification_status === "SENT" ? "success" : "danger"
                            }
                          >
                            {n.notification_status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ABA INTEGRAÇÕES */}
            {activeTab === "integracoes" && (
              <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-4">
                <h2 className="text-base font-extrabold text-[#123B70]">
                  Status das Integrações
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl border border-[#E4ECF6] bg-[#F7F9FC] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#123B70]">Google Ads</span>
                      <Badge
                        variant={
                          integrations?.googleAds?.connection_status === "CONNECTED"
                            ? "success"
                            : "warning"
                        }
                      >
                        {integrations?.googleAds?.connection_status || "DISCONNECTED"}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      Última verificação:{" "}
                      {integrations?.googleAds?.last_verified_at
                        ? new Date(
                            integrations.googleAds.last_verified_at
                          ).toLocaleString("pt-BR")
                        : "Nunca verificado"}
                    </p>
                    <Link href="/google-ads" className="inline-block text-xs font-bold text-[#1769C2]">
                      Abrir configuração →
                    </Link>
                  </div>

                  <div className="p-5 rounded-2xl border border-[#E4ECF6] bg-[#F7F9FC] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#123B70]">Telegram</span>
                      <Badge
                        variant={
                          integrations?.telegram?.connection_status === "CONNECTED"
                            ? "success"
                            : "warning"
                        }
                      >
                        {integrations?.telegram?.connection_status || "DISCONNECTED"}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      Última verificação:{" "}
                      {integrations?.telegram?.last_verified_at
                        ? new Date(
                            integrations.telegram.last_verified_at
                          ).toLocaleString("pt-BR")
                        : "Nunca verificado"}
                    </p>
                    <Link href="/telegram" className="inline-block text-xs font-bold text-[#1769C2]">
                      Abrir configuração →
                    </Link>
                  </div>

                  <div className="p-5 rounded-2xl border border-[#E4ECF6] bg-[#F7F9FC] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#123B70]">
                        Plataformas de Afiliados
                      </span>
                      <Badge variant="info">
                        {integrations?.activePostbacksCount ?? 0} ativos
                      </Badge>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      Postbacks S2S configurados e protegidos por token secreto.
                    </p>
                    <Link href="/postbacks" className="inline-block text-xs font-bold text-[#1769C2]">
                      Gerenciar postbacks →
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* ABA PRIVACIDADE */}
            {activeTab === "privacidade" && (
              <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-5">
                <h2 className="text-base font-extrabold text-[#123B70]">
                  Privacidade, Consentimento e Retenção de Dados (LGPD/GDPR)
                </h2>

                <div className="space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#123B70]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.anonymize_ip)}
                      onChange={(e) =>
                        setSettings({ ...settings, anonymize_ip: e.target.checked })
                      }
                    />
                    Anonimizar endereços IP com HMAC-SHA256 + IP_SALT antes de persistir
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#123B70]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.anonymize_user_agent)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          anonymize_user_agent: e.target.checked,
                        })
                      }
                    />
                    Omitir User-Agent completo dos registros de cliques
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#123B70]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.require_consent_banner)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          require_consent_banner: e.target.checked,
                        })
                      }
                    />
                    Exigir sinalização de consentimento nas páginas de presell monitoradas
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Retenção de Cliques (dias)
                    </label>
                    <input
                      type="number"
                      min={7}
                      max={3650}
                      value={settings.clicks_retention_days}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          clicks_retention_days: Number(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Retenção de Presells (dias)
                    </label>
                    <input
                      type="number"
                      min={7}
                      max={3650}
                      value={settings.presell_retention_days}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          presell_retention_days: Number(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#123B70] mb-1">
                      Retenção de Logs (dias)
                    </label>
                    <input
                      type="number"
                      min={7}
                      max={3650}
                      value={settings.logs_retention_days}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          logs_retention_days: Number(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#EAF2FC]/70 border border-[#DCE6F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#123B70]">
                    <p className="font-bold">Limpeza Serverless de Dados Expirados</p>
                    <p className="mt-0.5 text-[#64748B]">
                      Remove cliques antigos sem vendas vinculadas, eventos de presell e logs expirados. Última execução:{" "}
                      {settings.last_cleanup_at
                        ? new Date(settings.last_cleanup_at).toLocaleString("pt-BR")
                        : "Nunca executada"}
                      .
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={Trash2}
                    loading={cleaning}
                    onClick={handleRunCleanup}
                  >
                    Executar Limpeza Agora
                  </Button>
                </div>
              </div>
            )}

            {/* ABA AUDITORIA & BACKUP */}
            {activeTab === "auditoria" && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-4">
                  <h2 className="text-base font-extrabold text-[#123B70]">
                    Backup e Exportação de Dados
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Exporte suas configurações (sem segredos/tokens), campanhas, links e vendas. Para restauração completa do banco em desastres, utilize os snapshots automáticos ou PITR nativos do painel do Supabase.
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <Button
                      type="button"
                      size="sm"
                      icon={Download}
                      onClick={() => {
                        window.location.href = "/api/backup";
                      }}
                    >
                      Backup JSON (Configurações e Campanhas)
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon={Download}
                      onClick={() => {
                        window.location.href = "/api/reports?type=campaigns&format=csv";
                      }}
                    >
                      Exportar Campanhas (CSV)
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon={Download}
                      onClick={() => {
                        window.location.href = "/api/reports?type=sales&format=csv";
                      }}
                    >
                      Exportar Vendas (CSV)
                    </Button>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#E4ECF6] flex items-center justify-between">
                    <h3 className="text-base font-extrabold text-[#123B70]">
                      Logs de Auditoria de Segurança
                    </h3>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon={RefreshCw}
                      onClick={loadAuditLogs}
                    >
                      Atualizar
                    </Button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E4ECF6] bg-[#F7F9FC] text-[11px] font-bold uppercase text-[#8EA4C7]">
                          <th className="py-3 px-4">Data/Hora</th>
                          <th className="py-3 px-4">Evento</th>
                          <th className="py-3 px-4">Descrição</th>
                          <th className="py-3 px-4">Entidade</th>
                          <th className="py-3 px-4">Resultado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0F4FA] text-xs">
                        {auditLogs.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-[#8EA4C7]">
                              Nenhum evento de auditoria registrado ainda.
                            </td>
                          </tr>
                        ) : (
                          auditLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-[#F7F9FC]/60">
                              <td className="py-2.5 px-4 whitespace-nowrap text-[#64748B]">
                                {new Date(log.created_at).toLocaleString("pt-BR")}
                              </td>
                              <td className="py-2.5 px-4 font-mono font-bold text-[#123B70]">
                                {log.event_type}
                              </td>
                              <td className="py-2.5 px-4 text-[#162846]">
                                {log.description}
                              </td>
                              <td className="py-2.5 px-4 text-[#64748B]">
                                {log.entity_type || "—"}
                              </td>
                              <td className="py-2.5 px-4">
                                <Badge
                                  variant={
                                    log.result === "SUCCESS"
                                      ? "success"
                                      : log.result === "BLOCKED"
                                      ? "warning"
                                      : "danger"
                                  }
                                >
                                  {log.result}
                                </Badge>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  {auditPagination.totalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-[#E4ECF6] text-xs text-[#64748B]">
                      <span>
                        Página {auditPagination.page} de {auditPagination.totalPages}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={auditPagination.page <= 1}
                          onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                          icon={ChevronLeft}
                        >
                          Anterior
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={auditPagination.page >= auditPagination.totalPages}
                          onClick={() => setAuditPage((p) => p + 1)}
                          icon={ChevronRight}
                        >
                          Próxima
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </form>
        )}
      </div>
    </AppLayout>
  );
}
