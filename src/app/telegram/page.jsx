"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency } from "@/lib/utils";
import {
  Send,
  Save,
  CheckCircle2,
  Unplug,
  RefreshCw,
  Bell,
  HelpCircle,
  AlertTriangle,
  History,
} from "lucide-react";

const CONNECTION_STATUS_MAP = {
  CONNECTED: { label: "Conexão estabelecida", variant: "success" },
  PENDING_VERIFICATION: { label: "Aguardando verificação", variant: "warning" },
  ERROR: { label: "Erro na conexão", variant: "danger" },
  DISCONNECTED: { label: "Desconectado", variant: "default" },
};

const LOG_STATUS_MAP = {
  SENT: { label: "Enviada", variant: "success" },
  PENDING: { label: "Pendente", variant: "warning" },
  FAILED: { label: "Falhou", variant: "danger" },
};

const EVENT_TYPE_LABEL = {
  APPROVED: "Venda aprovada",
  PENDING: "Venda pendente",
  REFUNDED: "Venda reembolsada",
  CANCELLED: "Venda cancelada",
  REJECTED: "Venda recusada",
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

export default function TelegramPage() {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingAction, setTestingAction] = useState(null);
  const [error, setError] = useState(null);

  const [connection, setConnection] = useState(null);
  const [logs, setLogs] = useState([]);

  // Formulário
  const [botToken, setBotToken] = useState("");
  const [chatId, setChatId] = useState("");
  const [prefs, setPrefs] = useState({
    notifications_enabled: true,
    notify_approved: true,
    notify_pending: true,
    notify_refunded: true,
    notify_cancelled: true,
    notify_rejected: true,
  });

  // Filtros do histórico
  const [filterStatus, setFilterStatus] = useState("TODOS");
  const [filterPeriod, setFilterPeriod] = useState("last30days");

  const loadData = useCallback(
    async ({ showSuccessToast = false } = {}) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          status: filterStatus,
          period: filterPeriod,
        });
        const res = await fetch(`/api/telegram?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data?.error || "Erro ao carregar dados do Telegram.");
        }

        const conn = data.connection;
        setConnection(conn);
        setChatId(conn?.chat_id || "");
        setPrefs({
          notifications_enabled: conn?.notifications_enabled ?? true,
          notify_approved: conn?.notify_approved ?? true,
          notify_pending: conn?.notify_pending ?? true,
          notify_refunded: conn?.notify_refunded ?? true,
          notify_cancelled: conn?.notify_cancelled ?? true,
          notify_rejected: conn?.notify_rejected ?? true,
        });
        setLogs(data.logs || []);

        if (showSuccessToast) {
          showToast({
            title: "Dados atualizados",
            message: "Status e histórico do Telegram sincronizados.",
            type: "success",
          });
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [filterStatus, filterPeriod, showToast]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bot_token: botToken.trim() || undefined,
          chat_id: chatId.trim(),
          preferences: prefs,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao salvar configuração.");
      }

      setBotToken("");
      showToast({
        title: "Configuração salva",
        message: "Token criptografado e preferências salvas no banco de dados.",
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

  const handleAction = async (action) => {
    setTestingAction(action);
    try {
      const res = await fetch("/api/telegram/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          bot_token: botToken.trim() || undefined,
          chat_id: chatId.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        showToast({
          title: "Falha na verificação",
          message: data?.message || "Erro na comunicação com o Telegram.",
          type: "error",
        });
      } else {
        if (action === "disconnect") {
          setBotToken("");
          setChatId("");
        }
        showToast({
          title: "Sucesso",
          message: data.message,
          type: "success",
        });
      }

      loadData();
    } catch (err) {
      showToast({
        title: "Erro de comunicação",
        message: err.message,
        type: "error",
      });
    } finally {
      setTestingAction(null);
    }
  };

  const connStatusInfo =
    CONNECTION_STATUS_MAP[connection?.connection_status] ||
    CONNECTION_STATUS_MAP.DISCONNECTED;

  return (
    <AppLayout title="Integração com Telegram">
      <div className="space-y-6 sm:space-y-8">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#162846] tracking-tight">
              Integração com Telegram
            </h1>
            <p className="text-xs sm:text-sm text-[#8EA4C7] mt-1 font-medium">
              Conecte seu bot do Telegram para receber alertas em tempo real sobre suas vendas e atualizações de status.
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

        {/* Grade Principal: Configuração + Instruções */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Coluna Esquerda: Configuração e Preferências */}
          <div className="lg:col-span-7 space-y-6">
            <form
              onSubmit={handleSave}
              className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4ECF6] pb-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#162846]">
                    Configuração do Bot
                  </h2>
                  <p className="text-xs text-[#8EA4C7] mt-0.5">
                    O token é criptografado com AES-256-GCM e nunca é reexibido após salvo.
                  </p>
                </div>
                <Badge variant={connStatusInfo.variant} dot size="sm">
                  {connStatusInfo.label}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6]">
                  <span className="text-[#8EA4C7] block">Bot conectado</span>
                  <strong className="text-[#162846]">
                    {connection?.bot_username
                      ? `@${connection.bot_username}`
                      : "Não verificado"}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6]">
                  <span className="text-[#8EA4C7] block">
                    Data da última verificação
                  </span>
                  <strong className="text-[#162846]">
                    {formatDateTime(connection?.last_verified_at)}
                  </strong>
                </div>
              </div>

              {connection?.last_error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <strong>Último erro:</strong> {connection.last_error}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#162846] mb-1.5">
                    Token do bot {connection?.has_token ? "(Token já salvo — preencha apenas para substituir)" : "*"}
                  </label>
                  <input
                    type="password"
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    placeholder={
                      connection?.has_token
                        ? "••••••••••••••••••••••••••••••"
                        : "123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#162846] mb-1.5">
                    Chat ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={chatId}
                    onChange={(e) => setChatId(e.target.value)}
                    placeholder="Ex: 123456789 ou -1001234567890"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
                  />
                </div>
              </div>

              {/* Preferências de Notificação */}
              <div className="pt-2 border-t border-[#E4ECF6] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#162846] flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-[#3A76F0]" />
                    Preferências de notificação
                  </span>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#162846] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prefs.notifications_enabled}
                      onChange={(e) =>
                        setPrefs((p) => ({
                          ...p,
                          notifications_enabled: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 rounded text-[#3A76F0]"
                    />
                    Ativar todas
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {[
                    ["notify_approved", "Vendas aprovadas"],
                    ["notify_pending", "Vendas pendentes"],
                    ["notify_refunded", "Reembolsos"],
                    ["notify_cancelled", "Cancelamentos"],
                    ["notify_rejected", "Vendas recusadas"],
                  ].map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6] cursor-pointer font-semibold text-[#162846]"
                    >
                      <input
                        type="checkbox"
                        disabled={!prefs.notifications_enabled}
                        checked={Boolean(prefs[key])}
                        onChange={(e) =>
                          setPrefs((p) => ({ ...p, [key]: e.target.checked }))
                        }
                        className="w-4 h-4 rounded text-[#3A76F0]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Botões de Ação */}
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
                  icon={CheckCircle2}
                  disabled={testingAction !== null}
                  onClick={() => handleAction("verify")}
                >
                  {testingAction === "verify"
                    ? "Testando..."
                    : "Testar conexão"}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  icon={Send}
                  disabled={testingAction !== null}
                  onClick={() => handleAction("send_test")}
                >
                  {testingAction === "send_test"
                    ? "Enviando..."
                    : "Enviar mensagem de teste"}
                </Button>

                {connection?.has_token && (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    icon={Unplug}
                    disabled={testingAction !== null}
                    onClick={() => handleAction("disconnect")}
                    className="text-rose-600 border-rose-200 hover:bg-rose-50"
                  >
                    Desconectar Telegram
                  </Button>
                )}
              </div>
            </form>
          </div>

          {/* Coluna Direita: Instruções Passo a Passo */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E4ECF6] pb-3">
              <HelpCircle className="w-5 h-5 text-[#3A76F0]" />
              <h2 className="text-base font-extrabold text-[#162846]">
                Como configurar seu Bot
              </h2>
            </div>

            <ol className="space-y-2.5 text-xs text-[#4A5D78] list-decimal pl-4 leading-relaxed">
              <li>Abrir o aplicativo do <strong>Telegram</strong>.</li>
              <li>
                Procurar o perfil oficial <strong>@BotFather</strong>.
              </li>
              <li>Iniciar uma conversa com o @BotFather.</li>
              <li>
                Utilizar o comando <code>/newbot</code>.
              </li>
              <li>Escolher o nome e o usuário (terminado em <code>bot</code>).</li>
              <li>Copiar o <strong>Token</strong> fornecido pelo BotFather.</li>
              <li>
                Abrir o bot que você criou e enviar uma mensagem inicial (<code>/start</code>).
              </li>
              <li>
                Obter seu <strong>Chat ID</strong> (ex: enviando mensagem para o bot <code>@userinfobot</code>).
              </li>
              <li>Inserir o Token e o Chat ID ao lado e clicar em <strong>Salvar configuração</strong>.</li>
              <li>
                Clicar em <strong>Testar conexão</strong> e depois em{" "}
                <strong>Enviar mensagem de teste</strong>.
              </li>
            </ol>
          </div>
        </div>

        {/* Histórico de Notificações */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
          <div className="p-6 border-b border-[#E4ECF6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-extrabold text-[#162846] flex items-center gap-2">
                <History className="w-4 h-4 text-[#3A76F0]" />
                Histórico de notificações
              </h2>
              <p className="text-xs text-[#8EA4C7] mt-0.5">
                Acompanhe os disparos automáticos, tentativas e eventuais erros.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] font-semibold text-[#162846]"
              >
                <option value="TODOS">Status: Todos</option>
                <option value="SENT">Enviada</option>
                <option value="PENDING">Pendente</option>
                <option value="FAILED">Falhou</option>
              </select>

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
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm min-w-[820px]">
              <thead className="bg-[#F8FAFD] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
                <tr>
                  <th className="py-3.5 px-5">Data e hora</th>
                  <th className="py-3.5 px-4">Evento</th>
                  <th className="py-3.5 px-4">Produto</th>
                  <th className="py-3.5 px-4">Plataforma</th>
                  <th className="py-3.5 px-4 text-right">Valor</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-center">Tentativas</th>
                  <th className="py-3.5 px-5">Mensagem / Erro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
                {logs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-12 px-6 text-center text-xs text-[#8EA4C7]"
                    >
                      Nenhuma notificação registrada no período selecionado.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => {
                    const st = LOG_STATUS_MAP[log.notification_status] || {
                      label: log.notification_status,
                      variant: "default",
                    };
                    return (
                      <tr key={log.id} className="hover:bg-[#F4F7FC]/70">
                        <td className="py-3.5 px-5 text-xs font-semibold text-[#8EA4C7] whitespace-nowrap">
                          {formatDateTime(log.sent_at || log.created_at)}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#162846]">
                          {EVENT_TYPE_LABEL[log.event_type] || log.event_type || "—"}
                        </td>
                        <td className="py-3.5 px-4">
                          {log.sale?.product_name || "—"}
                        </td>
                        <td className="py-3.5 px-4">
                          {log.sale?.affiliate_platform?.name || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-[#162846]">
                          {log.sale
                            ? formatCurrency(
                                Number(log.sale.sale_amount),
                                log.sale.currency || "USD"
                              )
                            : "—"}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge variant={st.variant} dot size="sm">
                            {st.label}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-[#162846]">
                          {log.attempts}
                        </td>
                        <td className="py-3.5 px-5 text-xs max-w-[260px] truncate" title={log.response_message || ""}>
                          {log.response_message || "—"}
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
    </AppLayout>
  );
}
