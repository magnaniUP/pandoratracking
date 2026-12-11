"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import MetricCard from "@/components/ui/MetricCard";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import {
  TrendingUp,
  Save,
  CheckCircle2,
  FlaskConical,
  Unplug,
  RefreshCw,
  ExternalLink,
  Eye,
  RotateCw,
  AlertTriangle,
  HelpCircle,
  ShoppingBag,
  Clock,
  XCircle,
  DollarSign,
  Percent,
  Layers,
  Copy,
  Check,
  FileSpreadsheet,
} from "lucide-react";

const CONN_STATUS_MAP = {
  DISCONNECTED: { label: "Não configurado", variant: "default" },
  INCOMPLETE: { label: "Configuração incompleta", variant: "warning" },
  AWAITING_AUTH: { label: "Aguardando autorização", variant: "warning" },
  CONNECTED: { label: "Conectado", variant: "success" },
  INVALID_CREDENTIALS: { label: "Credenciais inválidas", variant: "danger" },
  INSUFFICIENT_ACCESS: { label: "Acesso insuficiente", variant: "danger" },
  API_ERROR: { label: "Erro na API", variant: "danger" },
};

const CONV_STATUS_MAP = {
  PENDING: { label: "Aguardando envio", variant: "warning" },
  SENDING: { label: "Enviando", variant: "info" },
  SENT: { label: "Enviada", variant: "success" },
  FAILED: { label: "Falhou", variant: "danger" },
  UNATTRIBUTED: { label: "Não atribuída", variant: "default" },
  AWAITING_CONFIG: { label: "Aguardando config.", variant: "warning" },
  ADJUSTMENT_PENDING: { label: "Ajuste pendente", variant: "warning" },
  RETRACTED: { label: "Retraída", variant: "info" },
};

function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function GoogleAdsPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState("panel");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningAction, setRunningAction] = useState(null);
  const [error, setError] = useState(null);

  const [connection, setConnection] = useState(null);
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [availableActions, setAvailableActions] = useState([]);

  // Filtros do painel
  const [filterPeriod, setFilterPeriod] = useState("last30days");
  const [filterCampaign, setFilterCampaign] = useState("TODAS");
  const [filterPlatform, setFilterPlatform] = useState("TODAS");
  const [filterStatus, setFilterStatus] = useState("TODOS");
  const [filterActionId, setFilterActionId] = useState("TODAS");

  // Formulário de credenciais e preferências
  const [form, setForm] = useState({
    customer_id: "",
    login_customer_id: "",
    conversion_action_id: "",
    developer_token: "",
    client_id: "",
    client_secret: "",
    refresh_token: "",
    default_currency: "USD",
    timezone: "America/Sao_Paulo",
    event_type: "PURCHASE",
    send_statuses: "APPROVED",
    use_commission_value: true,
  });

  const [detailsLog, setDetailsLog] = useState(null);
  const [feedConversionName, setFeedConversionName] = useState("");
  const [generatedFeedUrl, setGeneratedFeedUrl] = useState(null);
  const [copiedFeed, setCopiedFeed] = useState(false);

  const loadData = useCallback(
    async ({ showSuccessToast = false } = {}) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          period: filterPeriod,
          campaign_id: filterCampaign,
          platform_id: filterPlatform,
          status: filterStatus,
          conversion_action_id: filterActionId,
        });

        const res = await fetch(`/api/google-ads?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data?.error || "Erro ao carregar Google Ads.");
        }

        const c = data.connection;
        setConnection(c);
        setStats(data.stats);
        setLogs(data.logs || []);
        setCampaigns(data.campaigns || []);
        setPlatforms(data.platforms || []);

        setForm((prev) => ({
          ...prev,
          customer_id: c?.customer_id || "",
          login_customer_id: c?.login_customer_id || "",
          conversion_action_id: c?.conversion_action_id || "",
          default_currency: c?.default_currency || "USD",
          timezone: c?.timezone || "America/Sao_Paulo",
          event_type: c?.event_type || "PURCHASE",
          send_statuses: c?.send_statuses || "APPROVED",
          use_commission_value: c?.use_commission_value ?? true,
        }));
        setFeedConversionName((prev) => prev || c?.feed_conversion_name || "Compra Afiliado");

        if (showSuccessToast) {
          showToast({
            title: "Dados atualizados",
            message: "Painel Google Ads sincronizado.",
            type: "success",
          });
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [
      filterPeriod,
      filterCampaign,
      filterPlatform,
      filterStatus,
      filterActionId,
      showToast,
    ]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Exibe feedback caso retorne do callback OAuth 2.0
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("oauth_success")) {
      showToast({
        title: "OAuth 2.0 autorizado",
        message: "Refresh Token salvo! Clique em Validar conta e ações.",
        type: "success",
      });
      setActiveTab("config");
    } else if (params.get("oauth_error")) {
      showToast({
        title: "Erro no OAuth 2.0",
        message: params.get("oauth_error"),
        type: "error",
      });
      setActiveTab("config");
    }
  }, [showToast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/google-ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao salvar configuração.");
      }

      setForm((prev) => ({
        ...prev,
        developer_token: "",
        client_id: "",
        client_secret: "",
        refresh_token: "",
      }));

      showToast({
        title: "Configuração salva",
        message: "Credenciais criptografadas e preferências salvas.",
        type: "success",
      });
      loadData();
    } catch (err) {
      showToast({
        title: "Erro ao salvar",
        message: err.message,
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (action, extra = {}) => {
    setRunningAction(action);
    try {
      const res = await fetch("/api/google-ads/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        showToast({
          title: "Aviso Google Ads",
          message: data?.message || data?.error || "Falha na operação.",
          type: "error",
        });
      } else {
        if (action === "oauth_url" && data.url) {
          window.location.assign(data.url);
          return;
        }
        if (action === "generate_feed_url" && data.feedUrl) {
          setGeneratedFeedUrl(data.feedUrl);
          showToast({
            title: "URL de importação gerada",
            message: "Copie a URL e cole nas Programações de Upload do Google Ads.",
            type: "success",
          });
          loadData();
          return;
        }
        if (action === "verify") {
          setAvailableActions(data.conversionActions || []);
          showToast({
            title: "Conta validada",
            message: `Conectado à conta ${data.account?.name || ""} (${
              (data.conversionActions || []).length
            } ações encontradas).`,
            type: "success",
          });
        } else {
          showToast({
            title: "Sucesso",
            message: data.message,
            type: "success",
          });
        }
      }
      loadData();
    } catch (err) {
      showToast({
        title: "Erro",
        message: err.message,
        type: "error",
      });
    } finally {
      setRunningAction(null);
    }
  };

  const handleCampaignActionChange = async (campaignId, actionId) => {
    try {
      const res = await fetch("/api/google-ads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaign_id: campaignId,
          google_conversion_action_id: actionId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao vincular ação.");
      }
      showToast({
        title: "Campanha atualizada",
        message: `Ação de conversão vinculada à campanha "${data.campaign.name}".`,
        type: "success",
      });
      loadData();
    } catch (err) {
      showToast({ title: "Erro", message: err.message, type: "error" });
    }
  };

  const connStatus =
    CONN_STATUS_MAP[connection?.connection_status] ||
    CONN_STATUS_MAP.DISCONNECTED;

  const callbackUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/google-ads/oauth/callback`
      : `${
          process.env.NEXT_PUBLIC_APP_URL || "https://pandoratracking.vercel.app"
        }/api/google-ads/oauth/callback`;

  return (
    <AppLayout title="Integração com Google Ads">
      <div className="space-y-6 sm:space-y-8">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#162846] tracking-tight">
                Integração com Google Ads
              </h1>
              <Badge variant={connStatus.variant} dot size="sm">
                {connStatus.label}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-[#8EA4C7] mt-1 font-medium">
              Envio oficial de conversões offline (UploadClickConversions) e ajustes de reembolso via GCLID, GBRAID e WBRAID.
            </p>
          </div>

          <Button
            variant="outline"
            size="md"
            icon={RefreshCw}
            onClick={() => loadData({ showSuccessToast: true })}
            disabled={loading}
          >
            Atualizar
          </Button>
        </div>

        {/* Abas */}
        <div className="inline-flex items-center p-1.5 bg-white border border-[#E4ECF6] rounded-2xl shadow-card gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("panel")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "panel"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            Painel de Conversões
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("config")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "config"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <Layers className="w-4 h-4" />
            Configuração e OAuth 2.0
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("feed")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "feed"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Importação Agendada (URL CSV)
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 text-xs text-rose-800">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => loadData()}>
              Tentar novamente
            </Button>
          </div>
        )}

        {/* ABA 1: PAINEL DE CONVERSÕES */}
        {activeTab === "panel" && (
          <div className="space-y-6">
            {/* 7 Indicadores */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                loading={loading}
                title="Total de vendas recebidas"
                value={formatNumber(stats?.totalSalesReceived ?? 0)}
                icon={ShoppingBag}
                description="No período selecionado"
              />
              <MetricCard
                loading={loading}
                title="Conversões enviadas"
                value={formatNumber(stats?.sentCount ?? 0)}
                icon={CheckCircle2}
                description="Aceitas pelo Google Ads"
              />
              <MetricCard
                loading={loading}
                title="Conversões pendentes"
                value={formatNumber(stats?.pendingCount ?? 0)}
                icon={Clock}
                description="Na fila ou aguardando config."
              />
              <MetricCard
                loading={loading}
                title="Conversões com erro"
                value={formatNumber(stats?.failedCount ?? 0)}
                icon={XCircle}
                description="Falhas registradas na API"
              />
              <MetricCard
                loading={loading}
                title="Não atribuídas"
                value={formatNumber(stats?.unattributedCount ?? 0)}
                icon={AlertTriangle}
                description="Sem GCLID / GBRAID / WBRAID"
              />
              <MetricCard
                loading={loading}
                title="Valor total enviado"
                value={formatCurrency(stats?.totalSentValue ?? 0, "USD")}
                icon={DollarSign}
                description="Soma das conversões enviadas"
              />
              <MetricCard
                loading={loading}
                title="Taxa de sucesso"
                value={formatPercent(stats?.successRate ?? 0, 1)}
                icon={Percent}
                description="Enviadas / Tentativas finais"
              />
            </div>

            {/* Filtros e Tabela */}
            <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
              <div className="p-6 border-b border-[#E4ECF6] space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#162846]">
                    Fila e histórico de conversões offline
                  </h2>
                  <p className="text-xs text-[#8EA4C7] mt-0.5">
                    Consulte o status de cada conversão, reprocessamento e resposta oficial da Google Ads API.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <select
                    value={filterPeriod}
                    onChange={(e) => setFilterPeriod(e.target.value)}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] font-semibold text-[#162846]"
                  >
                    <option value="today">Hoje</option>
                    <option value="last7days">Últimos 7 dias</option>
                    <option value="last30days">Últimos 30 dias</option>
                    <option value="thisMonth">Este mês</option>
                  </select>

                  <select
                    value={filterCampaign}
                    onChange={(e) => setFilterCampaign(e.target.value)}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] font-semibold text-[#162846]"
                  >
                    <option value="TODAS">Campanha: Todas</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterPlatform}
                    onChange={(e) => setFilterPlatform(e.target.value)}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] font-semibold text-[#162846]"
                  >
                    <option value="TODAS">Plataforma: Todas</option>
                    {platforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] font-semibold text-[#162846]"
                  >
                    <option value="TODOS">Status: Todos</option>
                    <option value="SENT">Enviada</option>
                    <option value="PENDING">Aguardando envio</option>
                    <option value="AWAITING_CONFIG">Aguardando config.</option>
                    <option value="UNATTRIBUTED">Não atribuída</option>
                    <option value="FAILED">Falhou</option>
                    <option value="ADJUSTMENT_PENDING">Ajuste pendente</option>
                    <option value="RETRACTED">Retraída</option>
                  </select>

                  <input
                    type="text"
                    value={filterActionId === "TODAS" ? "" : filterActionId}
                    onChange={(e) =>
                      setFilterActionId(e.target.value.trim() || "TODAS")
                    }
                    placeholder="Filtrar Conversion Action ID"
                    className="px-3 py-2 text-xs rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] text-[#162846]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm min-w-[960px]">
                  <thead className="bg-[#F8FAFD] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
                    <tr>
                      <th className="py-3.5 px-5">Data da venda</th>
                      <th className="py-3.5 px-4">Produto</th>
                      <th className="py-3.5 px-4">Plataforma</th>
                      <th className="py-3.5 px-4">Campanha</th>
                      <th className="py-3.5 px-4 text-right">Valor</th>
                      <th className="py-3.5 px-4">Identificador</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Última tentativa</th>
                      <th className="py-3.5 px-5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
                    {logs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="py-12 px-6 text-center text-xs text-[#8EA4C7]"
                        >
                          Nenhuma conversão registrada para os filtros selecionados.
                        </td>
                      </tr>
                    ) : (
                      logs.map((log) => {
                        const st = CONV_STATUS_MAP[log.conversion_status] || {
                          label: log.conversion_status,
                          variant: "default",
                        };
                        const canRetry = [
                          "PENDING",
                          "FAILED",
                          "AWAITING_CONFIG",
                          "ADJUSTMENT_PENDING",
                        ].includes(log.conversion_status);

                        return (
                          <tr key={log.id} className="hover:bg-[#F4F7FC]/70">
                            <td className="py-3.5 px-5 text-xs font-semibold text-[#8EA4C7] whitespace-nowrap">
                              {formatDateTime(log.sale?.sale_date || log.created_at)}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#162846]">
                              {log.sale?.product_name || "—"}
                            </td>
                            <td className="py-3.5 px-4">
                              {log.sale?.affiliate_platform?.name || "—"}
                            </td>
                            <td className="py-3.5 px-4">
                              {log.sale?.campaign?.name || "—"}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-[#162846] whitespace-nowrap">
                              {log.conversion_value !== null
                                ? formatCurrency(
                                    Number(log.conversion_value),
                                    log.currency_code || "USD"
                                  )
                                : "—"}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[11px] max-w-[170px] truncate">
                              {log.identifier_type ? (
                                <span title={log.identifier_value || ""}>
                                  <strong>{log.identifier_type}:</strong>{" "}
                                  {log.identifier_value}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <Badge variant={st.variant} dot size="sm">
                                {st.label}
                              </Badge>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#8EA4C7] whitespace-nowrap">
                              {formatDateTime(log.last_attempt_at)}
                            </td>
                            <td className="py-3.5 px-5">
                              <div className="flex items-center justify-end gap-1">
                                {canRetry && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAction("retry", { log_id: log.id })
                                    }
                                    title="Reprocessar envio"
                                    className="p-1.5 rounded-lg text-[#3A76F0] hover:bg-[#EDF4FE]"
                                  >
                                    <RotateCw className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setDetailsLog(log)}
                                  title="Ver resposta da API"
                                  className="p-1.5 rounded-lg text-[#4A5D78] hover:text-[#3A76F0] hover:bg-[#EDF4FE]"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ABA 2: CONFIGURAÇÃO E OAUTH 2.0 */}
        {activeTab === "config" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              <form
                onSubmit={handleSave}
                className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-5"
              >
                <div className="flex items-center justify-between border-b border-[#E4ECF6] pb-3">
                  <div>
                    <h2 className="text-base font-extrabold text-[#162846]">
                      Credenciais Google Ads & OAuth 2.0
                    </h2>
                    <p className="text-xs text-[#8EA4C7] mt-0.5">
                      Segredos são criptografados com AES-256-GCM e nunca retornam ao navegador.
                    </p>
                  </div>
                  <Badge variant={connStatus.variant} dot size="sm">
                    {connStatus.label}
                  </Badge>
                </div>

                {connection?.account_name && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    <strong>Conta vinculada:</strong> {connection.account_name} (ID:{" "}
                    {connection.customer_id}) • Verificada em{" "}
                    {formatDateTime(connection.last_verified_at)}
                  </div>
                )}

                {connection?.last_error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    <strong>Último erro:</strong> {connection.last_error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      Customer ID (sem ou com hífens) *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.customer_id}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, customer_id: e.target.value }))
                      }
                      placeholder="123-456-7890"
                      className="w-full px-3.5 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      Login Customer ID (MCC, opcional)
                    </label>
                    <input
                      type="text"
                      value={form.login_customer_id}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          login_customer_id: e.target.value,
                        }))
                      }
                      placeholder="987-654-3210"
                      className="w-full px-3.5 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      Developer Token{" "}
                      {connection?.has_developer_token ? "(salvo)" : "*"}
                    </label>
                    <input
                      type="password"
                      value={form.developer_token}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          developer_token: e.target.value,
                        }))
                      }
                      placeholder={
                        connection?.has_developer_token
                          ? "••••••••••••••••"
                          : "Developer Token do Google Ads"
                      }
                      className="w-full px-3.5 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      OAuth Client ID{" "}
                      {connection?.has_client_id
                        ? `(${connection.client_id_preview})`
                        : "*"}
                    </label>
                    <input
                      type="text"
                      value={form.client_id}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, client_id: e.target.value }))
                      }
                      placeholder="xxxx.apps.googleusercontent.com"
                      className="w-full px-3.5 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      OAuth Client Secret{" "}
                      {connection?.has_client_secret ? "(salvo)" : "*"}
                    </label>
                    <input
                      type="password"
                      value={form.client_secret}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          client_secret: e.target.value,
                        }))
                      }
                      placeholder={
                        connection?.has_client_secret
                          ? "••••••••••••••••"
                          : "GOCSPX-..."
                      }
                      className="w-full px-3.5 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      Refresh Token{" "}
                      {connection?.has_refresh_token
                        ? "(salvo)"
                        : "(ou autorize via OAuth)"}
                    </label>
                    <input
                      type="password"
                      value={form.refresh_token}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          refresh_token: e.target.value,
                        }))
                      }
                      placeholder={
                        connection?.has_refresh_token
                          ? "••••••••••••••••"
                          : "1//0g..."
                      }
                      className="w-full px-3.5 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                    />
                  </div>
                </div>

                {/* Ação de Conversão & Preferências */}
                <div className="pt-3 border-t border-[#E4ECF6] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      Conversion Action ID padrão
                    </label>
                    {availableActions.length > 0 ? (
                      <select
                        value={form.conversion_action_id}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            conversion_action_id: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                      >
                        <option value="">Selecione...</option>
                        {availableActions.map((act) => (
                          <option key={act.id} value={act.id}>
                            {act.name} ({act.id})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={form.conversion_action_id}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            conversion_action_id: e.target.value,
                          }))
                        }
                        placeholder="987654321"
                        className="w-full px-3.5 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      Fuso horário de envio
                    </label>
                    <select
                      value={form.timezone}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, timezone: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                    >
                      <option value="America/Sao_Paulo">
                        America/Sao_Paulo (-03:00)
                      </option>
                      <option value="UTC">UTC (+00:00)</option>
                      <option value="America/New_York">
                        America/New_York
                      </option>
                      <option value="Europe/Rome">Europe/Rome</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      Moeda padrão
                    </label>
                    <select
                      value={form.default_currency}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          default_currency: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="BRL">BRL</option>
                      <option value="GBP">GBP</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#162846] mb-1">
                      Status elegíveis para envio
                    </label>
                    <select
                      value={form.send_statuses}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          send_statuses: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                    >
                      <option value="APPROVED">Somente Aprovadas (Recomendado)</option>
                      <option value="APPROVED,PENDING">
                        Aprovadas e Pendentes
                      </option>
                    </select>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#162846] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.use_commission_value}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        use_commission_value: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 rounded text-[#3A76F0]"
                  />
                  Enviar valor real da comissão recebida na venda
                </label>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    icon={Save}
                    disabled={saving}
                  >
                    {saving ? "Salvando..." : "Salvar configuração"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    icon={ExternalLink}
                    disabled={runningAction !== null}
                    onClick={() => handleAction("oauth_url")}
                  >
                    Autorizar Google OAuth 2.0
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    icon={CheckCircle2}
                    disabled={runningAction !== null}
                    onClick={() => handleAction("verify")}
                  >
                    {runningAction === "verify"
                      ? "Validando..."
                      : "Validar e buscar ações"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    icon={FlaskConical}
                    disabled={runningAction !== null}
                    onClick={() => handleAction("validate_only")}
                  >
                    {runningAction === "validate_only"
                      ? "Testando..."
                      : "Testar (validateOnly)"}
                  </Button>

                  {connection?.has_client_id && (
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      icon={Unplug}
                      disabled={runningAction !== null}
                      onClick={() => handleAction("disconnect")}
                      className="text-rose-600 border-rose-200 hover:bg-rose-50"
                    >
                      Desconectar
                    </Button>
                  )}
                </div>
              </form>

              {/* Ação de Conversão por Campanha */}
              <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-4">
                <div>
                  <h3 className="text-base font-extrabold text-[#162846]">
                    Ação de conversão por campanha
                  </h3>
                  <p className="text-xs text-[#8EA4C7] mt-0.5">
                    Opcional: defina um Conversion Action ID específico para cada campanha (se vazio, usa o padrão da conta).
                  </p>
                </div>

                {campaigns.length === 0 ? (
                  <p className="text-xs text-[#8EA4C7]">
                    Nenhuma campanha cadastrada.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {campaigns.map((camp) => (
                      <div
                        key={camp.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6]"
                      >
                        <span className="text-xs font-bold text-[#162846]">
                          {camp.name}
                        </span>
                        <input
                          type="text"
                          defaultValue={camp.google_conversion_action_id || ""}
                          onBlur={(e) => {
                            const val = e.target.value.trim();
                            if (
                              val !==
                              (camp.google_conversion_action_id || "")
                            ) {
                              handleCampaignActionChange(camp.id, val);
                            }
                          }}
                          placeholder="Usar padrão da conta"
                          className="px-3 py-1.5 text-xs bg-white border border-[#E4ECF6] rounded-lg text-[#162846] sm:w-52"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Coluna Direita: Instruções Google Cloud & Google Ads */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-4">
              <div className="flex items-center gap-2 border-b border-[#E4ECF6] pb-3">
                <HelpCircle className="w-5 h-5 text-[#3A76F0]" />
                <h2 className="text-base font-extrabold text-[#162846]">
                  Como obter as credenciais
                </h2>
              </div>

              <ol className="space-y-2.5 text-xs text-[#4A5D78] list-decimal pl-4 leading-relaxed">
                <li>
                  No <strong>Google Cloud Console</strong>, crie um projeto e ative a{" "}
                  <strong>Google Ads API</strong>.
                </li>
                <li>
                  Em <strong>Credenciais → OAuth Client ID</strong> (Aplicativo da Web), adicione como URI de redirecionamento autorizada:
                  <code className="block mt-1 p-2 rounded-lg bg-[#F4F7FC] text-[#3A76F0] break-all">
                    {callbackUrl}
                  </code>
                </li>
                <li>
                  No <strong>Google Ads (MCC) → Central de APIs</strong>, solicite/obtenha seu <strong>Developer Token</strong> (tokens de teste só acessam contas de teste).
                </li>
                <li>
                  Em <strong>Metas → Conversões</strong>, crie uma ação do tipo <strong>Importação (Cliques)</strong> e copie o <strong>Conversion Action ID</strong>.
                </li>
                <li>
                  Preencha os campos ao lado, clique em <strong>Salvar configuração</strong>, autorize via <strong>OAuth 2.0</strong> e clique em <strong>Validar e buscar ações</strong>.
                </li>
              </ol>
            </div>
          </div>
        )}

        {/* ABA 3: IMPORTAÇÃO AGENDADA VIA URL (CSV) */}
        {activeTab === "feed" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-5">
              <div className="border-b border-[#E4ECF6] pb-3">
                <h2 className="text-base font-extrabold text-[#162846]">
                  Envio Diário Agendado via URL HTTPS (Sem OAuth / Sem API)
                </h2>
                <p className="text-xs text-[#8EA4C7] mt-0.5">
                  O próprio Google Ads acessa esta URL diariamente no horário escolhido e importa as conversões (GCLID/GBRAID/WBRAID) com deduplicação automática por Order ID.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#162846] mb-1">
                    Nome exato da Ação de Conversão no Google Ads *
                  </label>
                  <input
                    type="text"
                    value={feedConversionName}
                    onChange={(e) => setFeedConversionName(e.target.value)}
                    placeholder="Ex: Compra Afiliado"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
                  />
                </div>

                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    icon={FileSpreadsheet}
                    disabled={runningAction !== null || !feedConversionName.trim()}
                    onClick={() =>
                      handleAction("generate_feed_url", {
                        feed_conversion_name: feedConversionName.trim(),
                        timezone: form.timezone,
                        default_currency: form.default_currency,
                        use_commission_value: form.use_commission_value,
                      })
                    }
                    className="w-full justify-center"
                  >
                    {connection?.has_feed_token
                      ? "Gerar nova URL (rotacionar token)"
                      : "Gerar URL de Importação Diária"}
                  </Button>
                </div>
              </div>

              {connection?.has_feed_token && !generatedFeedUrl && (
                <div className="p-3.5 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6] text-xs text-[#4A5D78]">
                  <strong>URL ativa configurada</strong> (Token:{" "}
                  <code>{connection.feed_token_preview}</code> • Ação:{" "}
                  <strong>{connection.feed_conversion_name}</strong>). Por segurança, o token completo é exibido apenas na geração — clique em <em>Gerar nova URL</em> se precisar copiá-la novamente.
                </div>
              )}

              {generatedFeedUrl && (
                <div className="p-4 rounded-2xl bg-[#162846] text-white space-y-3">
                  <span className="text-[11px] font-bold text-[#5E9BFF] block">
                    Copie esta URL HTTPS e cole nas Programações do Google Ads:
                  </span>
                  <code className="text-xs font-mono break-all block">
                    {generatedFeedUrl}
                  </code>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={copiedFeed ? Check : Copy}
                    onClick={() => {
                      navigator.clipboard.writeText(generatedFeedUrl);
                      setCopiedFeed(true);
                      setTimeout(() => setCopiedFeed(false), 2000);
                    }}
                  >
                    {copiedFeed ? "URL Copiada!" : "Copiar URL HTTPS"}
                  </Button>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6] space-y-1.5">
                <span className="text-[11px] font-bold text-[#162846] block">
                  Formato CSV gerado automaticamente pela URL:
                </span>
                <pre className="text-[11px] font-mono text-[#4A5D78] overflow-x-auto">
{`Parameters:TimeZone=${form.timezone}
Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency,Order ID`}
                </pre>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-4">
              <div className="flex items-center gap-2 border-b border-[#E4ECF6] pb-3">
                <HelpCircle className="w-5 h-5 text-[#3A76F0]" />
                <h2 className="text-base font-extrabold text-[#162846]">
                  Como agendar no Google Ads
                </h2>
              </div>

              <ol className="space-y-2.5 text-xs text-[#4A5D78] list-decimal pl-4 leading-relaxed">
                <li>
                  No Google Ads, acesse <strong>Metas → Conversões → Uploads</strong>.
                </li>
                <li>
                  Clique na aba <strong>Programações (Schedules)</strong> e em <strong>+</strong>.
                </li>
                <li>
                  Em <strong>Origem</strong>, selecione <strong>HTTPS</strong> e cole a URL gerada ao lado (sem usuário/senha extras — a autenticação já vai no token <code>t=</code>).
                </li>
                <li>
                  Escolha a frequência <strong>Diariamente</strong> e o horário exato desejado (ex: <strong>03:00</strong>) e salve.
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* Modal Detalhes da Conversão / Resposta da API */}
      <Modal
        isOpen={Boolean(detailsLog)}
        onClose={() => setDetailsLog(null)}
        title="Detalhes da conversão Google Ads"
        subtitle="Parâmetros enviados e resposta oficial da Google Ads API"
      >
        {detailsLog && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-[#F4F7FC]">
                <span className="text-[#8EA4C7] block">Order ID / Tentativas</span>
                <strong className="text-[#162846]">
                  {detailsLog.order_id || "—"} • {detailsLog.attempts}x
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F4F7FC]">
                <span className="text-[#8EA4C7] block">Conversion DateTime</span>
                <strong className="text-[#162846] font-mono">
                  {detailsLog.conversion_date_time || "—"}
                </strong>
              </div>
            </div>

            {detailsLog.response_message && (
              <div className="p-3 rounded-xl bg-[#EDF4FE] text-[#1E355B]">
                <strong>Mensagem:</strong> {detailsLog.response_message}
              </div>
            )}

            <div>
              <span className="font-bold text-[#162846] block mb-1">
                Resposta bruta da API
              </span>
              <pre className="p-3 rounded-xl bg-[#162846] text-[#E4ECF6] font-mono text-[11px] overflow-x-auto max-h-56">
                {detailsLog.api_response_raw || "{}"}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
