"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { getPlatformMacroTemplate } from "@/lib/postbacks/templates";
import {
  Radio,
  Plus,
  Copy,
  Check,
  Pencil,
  Power,
  Trash2,
  RefreshCw,
  AlertTriangle,
  Globe,
  History,
  Play,
  Eye,
  ShieldAlert,
} from "lucide-react";

const CLICK_PARAM_OPTIONS = [
  "click_id",
  "subid",
  "aff_sub",
  "custom",
  "tid",
  "cbtid",
  "sub1",
  "sub_id_1",
  "data1",
  "SUBID",
  "SUBID2",
];

const PROCESSING_STATUS_MAP = {
  SUCCESS: { label: "Processado", variant: "success" },
  UNATTRIBUTED: { label: "Não atribuído", variant: "warning" },
  AUTH_FAILED: { label: "Falha de auth", variant: "danger" },
  DUPLICATE_REPLAY: { label: "Duplicado/Replay", variant: "default" },
  INVALID_PAYLOAD: { label: "Payload inválido", variant: "danger" },
  TEST_SUCCESS: { label: "Teste", variant: "info" },
  ERROR: { label: "Erro", variant: "danger" },
};

const EMPTY_MAPPING = {
  transaction_id: "",
  click_id: "",
  sale_amount: "",
  currency: "",
  product_name: "",
  sale_status: "",
  sale_date: "",
  commission: "",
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

export default function PostbacksPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState("platforms");

  const [platforms, setPlatforms] = useState([]);
  const [postbacks, setPostbacks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filtros do histórico
  const [filterPlatform, setFilterPlatform] = useState("TODAS");
  const [filterCampaign, setFilterCampaign] = useState("TODAS");
  const [filterStatus, setFilterStatus] = useState("TODOS");
  const [filterPeriod, setFilterPeriod] = useState("last30days");

  // Modal Cadastro / Edição de Postback
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    affiliate_platform_id: "",
    campaign_id: "",
    click_id_param: "click_id",
    platform_secret: "",
    parameter_mapping: { ...EMPTY_MAPPING },
  });

  // URL exibida uma única vez após criação
  const [createdOneTimeUrl, setCreatedOneTimeUrl] = useState(null);
  const [copiedOneTime, setCopiedOneTime] = useState(false);

  // Modal Detalhes do Log & Exclusão
  const [logDetails, setLogDetails] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(
    async ({ showSuccessToast = false } = {}) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          platform_id: filterPlatform,
          campaign_id: filterCampaign,
          status: filterStatus,
          period: filterPeriod,
        });

        const res = await fetch(`/api/postbacks?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data?.error || "Erro ao carregar postbacks.");
        }

        setPlatforms(data.platforms || []);
        setPostbacks(data.postbacks || []);
        setLogs(data.logs || []);
        setCampaigns(data.campaigns || []);

        if (showSuccessToast) {
          showToast({
            title: "Dados atualizados",
            message: "Plataformas, postbacks e histórico sincronizados.",
            type: "success",
          });
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [filterPlatform, filterCampaign, filterStatus, filterPeriod, showToast]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = (platformId = "") => {
    setEditingId(null);
    const plat = platforms.find((p) => p.id === platformId);
    const defaultClickParam =
      plat?.slug === "digistore24"
        ? "custom"
        : plat?.slug === "dr-cash" || plat?.slug === "ezzaf"
        ? "sub1"
        : plat?.slug === "terra-leads"
        ? "sub_id_1"
        : plat?.slug === "kma-biz"
        ? "data1"
        : "click_id";

    setForm({
      name: plat ? `${plat.name} — Postback` : "",
      affiliate_platform_id: platformId || (platforms[0]?.id || ""),
      campaign_id: "",
      click_id_param: defaultClickParam,
      platform_secret: "",
      parameter_mapping: { ...EMPTY_MAPPING },
    });
    setFormOpen(true);
  };

  const openEditModal = (pb) => {
    let parsedMapping = { ...EMPTY_MAPPING };
    if (pb.parameter_mapping) {
      try {
        parsedMapping = { ...EMPTY_MAPPING, ...JSON.parse(pb.parameter_mapping) };
      } catch {}
    }
    setEditingId(pb.id);
    setForm({
      name: pb.name || "",
      affiliate_platform_id: pb.affiliate_platform_id,
      campaign_id: pb.campaign_id || "",
      click_id_param: pb.click_id_param || "click_id",
      platform_secret: "",
      parameter_mapping: parsedMapping,
    });
    setFormOpen(true);
  };

  const handleSavePostback = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const cleanedMapping = {};
      for (const [k, v] of Object.entries(form.parameter_mapping)) {
        if (v && v.trim()) cleanedMapping[k] = v.trim();
      }

      const payload = {
        name: form.name,
        affiliate_platform_id: form.affiliate_platform_id,
        campaign_id: form.campaign_id || null,
        click_id_param: form.click_id_param,
        parameter_mapping:
          Object.keys(cleanedMapping).length > 0 ? cleanedMapping : null,
        ...(form.platform_secret.trim() && {
          platform_secret: form.platform_secret.trim(),
        }),
      };

      const endpoint = editingId
        ? `/api/postbacks/${editingId}`
        : "/api/postbacks";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao salvar configuração.");
      }

      setFormOpen(false);

      if (data.oneTimeFullUrl) {
        setCreatedOneTimeUrl(data.oneTimeFullUrl);
        setActiveTab("configs");
      }

      showToast({
        title: editingId ? "Postback atualizado" : "Postback criado",
        message: "Configuração salva no banco de dados.",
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
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (pb) => {
    const nextStatus = pb.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      const res = await fetch(`/api/postbacks/${pb.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao alterar status.");
      }
      showToast({
        title: nextStatus === "ACTIVE" ? "Postback ativado" : "Postback desativado",
        message: `Configuração "${pb.name}" atualizada.`,
        type: "info",
      });
      loadData();
    } catch (err) {
      showToast({ title: "Erro", message: err.message, type: "error" });
    }
  };

  const handleRunTest = async (postbackId) => {
    try {
      const res = await fetch(`/api/postbacks/${postbackId}/test`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao testar postback.");
      }
      showToast({
        title: "Teste executado",
        message: "Evento de teste registrado no histórico sem criar venda real.",
        type: "success",
      });
      setActiveTab("history");
      loadData();
    } catch (err) {
      showToast({ title: "Erro no teste", message: err.message, type: "error" });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/postbacks/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao excluir.");
      }
      showToast({
        title: "Postback excluído",
        message: `"${deleteTarget.name}" removido.`,
        type: "success",
      });
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast({ title: "Erro", message: err.message, type: "error" });
    } finally {
      setDeleting(false);
    }
  };

  const selectedPlatformInForm = platforms.find(
    (p) => p.id === form.affiliate_platform_id
  );
  const showCustomMapping =
    selectedPlatformInForm?.slug === "custom" ||
    selectedPlatformInForm?.adapter_verified === false;
  const previewMacroParams = selectedPlatformInForm
    ? getPlatformMacroTemplate(
        selectedPlatformInForm.slug,
        form.click_id_param,
        form.parameter_mapping
      )
    : "";

  return (
    <AppLayout title="Postbacks">
      <div className="space-y-6 sm:space-y-8">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#162846] tracking-tight">
              Plataformas de afiliados e postbacks
            </h1>
            <p className="text-xs sm:text-sm text-[#8EA4C7] mt-1 font-medium">
              Receba notificações de vendas via GET/POST, valide autenticidade e atribua conversões por click_id.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="md"
              icon={RefreshCw}
              onClick={() => loadData({ showSuccessToast: true })}
              disabled={loading}
            >
              Atualizar
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={Plus}
              onClick={() => openCreateModal()}
            >
              Novo postback
            </Button>
          </div>
        </div>

        {/* Abas */}
        <div className="inline-flex flex-wrap items-center p-1.5 bg-white border border-[#E4ECF6] rounded-2xl shadow-card gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("platforms")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "platforms"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <Globe className="w-4 h-4" />
            Plataformas ({platforms.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("configs")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "configs"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <Radio className="w-4 h-4" />
            Postbacks ({postbacks.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "history"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <History className="w-4 h-4" />
            Histórico e Diagnóstico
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

        {/* ABA 1: PLATAFORMAS */}
        {activeTab === "platforms" && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {loading
              ? Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl border border-[#E4ECF6] p-6 h-52 animate-pulse"
                  />
                ))
              : platforms.map((plat) => {
                  const firstPostback = postbacks.find(
                    (pb) => pb.affiliate_platform_id === plat.id
                  );

                  return (
                    <div
                      key={plat.id}
                      className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card hover:shadow-cardHover transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-extrabold text-[#162846]">
                              {plat.name}
                            </h3>
                            <span className="text-[11px] font-mono text-[#8EA4C7]">
                              slug: {plat.slug} • {plat.supported_methods}
                            </span>
                          </div>
                          <Badge
                            variant={
                              plat.integrationStatus === "CONFIGURED"
                                ? "success"
                                : "default"
                            }
                            dot
                            size="sm"
                          >
                            {plat.integrationStatus === "CONFIGURED"
                              ? "Configurada"
                              : "Não configurada"}
                          </Badge>
                        </div>

                        <p className="text-xs text-[#4A5D78] leading-relaxed">
                          {plat.description}
                        </p>

                        {!plat.adapter_verified && (
                          <div className="p-2 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 flex items-center gap-1.5">
                            <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>
                              Adaptador não validado — revise os macros manualmente.
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3 pt-3 border-t border-[#F0F4FA]">
                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className="p-2 rounded-xl bg-[#F4F7FC]">
                            <span className="text-[10px] text-[#8EA4C7] block">
                              Postbacks
                            </span>
                            <strong className="text-[#162846]">
                              {formatNumber(plat.postbacksReceived)}
                            </strong>
                          </div>
                          <div className="p-2 rounded-xl bg-[#F4F7FC]">
                            <span className="text-[10px] text-[#8EA4C7] block">
                              Vendas
                            </span>
                            <strong className="text-[#162846]">
                              {formatNumber(plat.salesCount)}
                            </strong>
                          </div>
                          <div className="p-2 rounded-xl bg-[#F4F7FC]">
                            <span className="text-[10px] text-[#8EA4C7] block">
                              Atividade
                            </span>
                            <strong className="text-[11px] text-[#162846]">
                              {plat.lastActivity
                                ? new Date(plat.lastActivity).toLocaleDateString(
                                    "pt-BR"
                                  )
                                : "—"}
                            </strong>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => openCreateModal(plat.id)}
                            className="flex-1 justify-center"
                          >
                            Configurar
                          </Button>
                          {firstPostback && (
                            <Button
                              variant="outline"
                              size="sm"
                              icon={Play}
                              onClick={() => handleRunTest(firstPostback.id)}
                            >
                              Testar
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
          </div>
        )}

        {/* ABA 2: CONFIGURAÇÕES DE POSTBACK */}
        {activeTab === "configs" && (
          <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
            <div className="p-6 border-b border-[#E4ECF6] flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-[#162846]">
                  URLs e configurações de postback
                </h2>
                <p className="text-xs text-[#8EA4C7] mt-0.5">
                  Por segurança, os tokens completos são exibidos apenas no momento da criação.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#8EA4C7]">
                {postbacks.length} configuração(ões)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm min-w-[820px]">
                <thead className="bg-[#F8FAFD] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
                  <tr>
                    <th className="py-3.5 px-5">Nome / Plataforma</th>
                    <th className="py-3.5 px-4">Campanha</th>
                    <th className="py-3.5 px-4">URL Mascarada / Parâmetro</th>
                    <th className="py-3.5 px-4 text-center">Recebidos</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
                  {postbacks.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-12 px-6 text-center text-xs text-[#8EA4C7]"
                      >
                        Nenhuma configuração cadastrada. Clique em{" "}
                        <strong>Novo postback</strong> para gerar sua URL exclusiva.
                      </td>
                    </tr>
                  ) : (
                    postbacks.map((pb) => (
                      <tr key={pb.id} className="hover:bg-[#F4F7FC]/70">
                        <td className="py-4 px-5">
                          <p className="font-bold text-[#162846]">{pb.name}</p>
                          <span className="text-[11px] text-[#3A76F0] font-semibold">
                            {pb.affiliate_platform?.name}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          {pb.campaign?.name || "Global (por click_id)"}
                        </td>
                        <td className="py-4 px-4 max-w-[280px]">
                          <code className="text-[11px] font-mono text-[#162846] bg-[#F4F7FC] px-2 py-1 rounded-lg block truncate">
                            {pb.postback_url}
                          </code>
                          <span className="text-[10px] text-[#8EA4C7] mt-1 block">
                            Token: {pb.secret_token_preview || "—"} • Clique:{" "}
                            {pb.click_id_param}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-center font-bold text-[#162846]">
                          {pb._count?.postback_logs ?? 0}
                        </td>
                        <td className="py-4 px-4">
                          <Badge
                            variant={pb.status === "ACTIVE" ? "success" : "default"}
                            dot
                            size="sm"
                          >
                            {pb.status === "ACTIVE" ? "Ativo" : "Inativo"}
                          </Badge>
                        </td>
                        <td className="py-4 px-5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleRunTest(pb.id)}
                              title="Testar adaptador"
                              className="p-2 rounded-lg text-[#3A76F0] hover:bg-[#EDF4FE]"
                            >
                              <Play className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(pb)}
                              title="Editar"
                              className="p-2 rounded-lg text-[#4A5D78] hover:text-[#3A76F0] hover:bg-[#EDF4FE]"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(pb)}
                              title={
                                pb.status === "ACTIVE" ? "Desativar" : "Ativar"
                              }
                              className="p-2 rounded-lg text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
                            >
                              <Power className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(pb)}
                              title="Excluir"
                              className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ABA 3: HISTÓRICO E DIAGNÓSTICO */}
        {activeTab === "history" && (
          <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
            <div className="p-6 border-b border-[#E4ECF6] space-y-4">
              <div>
                <h2 className="text-base font-extrabold text-[#162846]">
                  Histórico e diagnóstico de postbacks
                </h2>
                <p className="text-xs text-[#8EA4C7] mt-0.5">
                  Consulte todas as notificações recebidas, atribuições e eventuais falhas (sem exibição de segredos).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="px-3 py-2 text-xs rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] font-semibold text-[#162846]"
                >
                  <option value="TODOS">Resultado: Todos</option>
                  <option value="SUCCESS">Processado</option>
                  <option value="UNATTRIBUTED">Não atribuído</option>
                  <option value="AUTH_FAILED">Falha de auth</option>
                  <option value="DUPLICATE_REPLAY">Duplicado/Replay</option>
                  <option value="INVALID_PAYLOAD">Payload inválido</option>
                  <option value="TEST_SUCCESS">Teste</option>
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
              <table className="w-full text-left text-xs sm:text-sm min-w-[920px]">
                <thead className="bg-[#F8FAFD] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
                  <tr>
                    <th className="py-3.5 px-5">Data e hora</th>
                    <th className="py-3.5 px-4">Plataforma</th>
                    <th className="py-3.5 px-4">Campanha</th>
                    <th className="py-3.5 px-4">Transaction ID</th>
                    <th className="py-3.5 px-4">Click ID</th>
                    <th className="py-3.5 px-4 text-right">Valor</th>
                    <th className="py-3.5 px-4">Status Venda</th>
                    <th className="py-3.5 px-4">Resultado</th>
                    <th className="py-3.5 px-5 text-right">Detalhes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
                  {logs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-12 px-6 text-center text-xs text-[#8EA4C7]"
                      >
                        Nenhuma notificação registrada com os filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => {
                      const proc = PROCESSING_STATUS_MAP[log.processing_status] || {
                        label: log.processing_status,
                        variant: "default",
                      };
                      return (
                        <tr key={log.id} className="hover:bg-[#F4F7FC]/70">
                          <td className="py-3.5 px-5 text-xs font-semibold text-[#8EA4C7] whitespace-nowrap">
                            {formatDateTime(log.created_at)}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#162846]">
                            {log.affiliate_platform?.name || "—"}
                          </td>
                          <td className="py-3.5 px-4">
                            {log.sale?.campaign?.name || "—"}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs">
                            {log.transaction_id || "—"}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#3A76F0]">
                            {log.click_id_received || "—"}
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-[#162846]">
                            {log.sale_amount !== null
                              ? formatCurrency(
                                  Number(log.sale_amount),
                                  log.currency || "USD"
                                )
                              : "—"}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-semibold">
                            {log.sale_status || "—"}
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge variant={proc.variant} dot size="sm">
                              {proc.label}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => setLogDetails(log)}
                              className="p-1.5 rounded-lg text-[#3A76F0] hover:bg-[#EDF4FE]"
                              title="Ver detalhes"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal Cadastro / Edição de Postback */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? "Editar postback" : "Novo postback"}
        subtitle="Configure a plataforma, campanha e mapeamento de parâmetros."
      >
        <form onSubmit={handleSavePostback} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#162846] mb-1">
              Nome da configuração *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Ex: ClickBank Principal"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#162846] mb-1">
                Plataforma *
              </label>
              <select
                required
                disabled={Boolean(editingId)}
                value={form.affiliate_platform_id}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    affiliate_platform_id: e.target.value,
                  }))
                }
                className="w-full px-3 py-2.5 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
              >
                {platforms.map((plat) => (
                  <option key={plat.id} value={plat.id}>
                    {plat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#162846] mb-1">
                Campanha associada (opcional)
              </label>
              <select
                value={form.campaign_id}
                onChange={(e) =>
                  setForm((p) => ({ ...p, campaign_id: e.target.value }))
                }
                className="w-full px-3 py-2.5 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
              >
                <option value="">Global (atribuir via click_id)</option>
                {campaigns.map((camp) => (
                  <option key={camp.id} value={camp.id}>
                    {camp.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#162846] mb-1">
                Parâmetro do clique
              </label>
              <select
                value={form.click_id_param}
                onChange={(e) =>
                  setForm((p) => ({ ...p, click_id_param: e.target.value }))
                }
                className="w-full px-3 py-2.5 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
              >
                {CLICK_PARAM_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#162846] mb-1">
                Segredo da plataforma (opcional)
              </label>
              <input
                type="password"
                value={form.platform_secret}
                onChange={(e) =>
                  setForm((p) => ({ ...p, platform_secret: e.target.value }))
                }
                placeholder={
                  editingId
                    ? "Deixe vazio para manter atual"
                    : "Secret Key / SHA512 Passphrase"
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl text-[#162846]"
              />
            </div>
          </div>

          {selectedPlatformInForm && (
            <div className="p-3.5 rounded-xl bg-[#EDF4FE]/70 border border-[#3A76F0]/20 space-y-1">
              <span className="text-[11px] font-bold text-[#162846] block">
                Parâmetros gerados para {selectedPlatformInForm.name}:
              </span>
              <code className="text-[11px] font-mono text-[#3A76F0] break-all block">
                {selectedPlatformInForm.slug === "clickbank"
                  ? "POST JSON criptografado (notification + iv) — sem parâmetros na query string."
                  : `?t=TOKEN${previewMacroParams}`}
              </code>
            </div>
          )}

          {showCustomMapping && (
            <div className="p-3.5 rounded-xl bg-[#F4F7FC] border border-[#E4ECF6] space-y-2.5">
              <p className="text-xs font-bold text-[#162846]">
                Mapeamento personalizado de parâmetros
              </p>
              <div className="grid grid-cols-2 gap-2">
                {Object.keys(EMPTY_MAPPING).map((field) => (
                  <input
                    key={field}
                    type="text"
                    value={form.parameter_mapping[field]}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        parameter_mapping: {
                          ...p.parameter_mapping,
                          [field]: e.target.value,
                        },
                      }))
                    }
                    placeholder={`Campo para ${field}`}
                    className="px-2.5 py-1.5 text-xs bg-white border border-[#E4ECF6] rounded-lg text-[#162846]"
                  />
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFormOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={submitting}
            >
              {submitting ? "Salvando..." : "Salvar postback"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal URL Única Gerada (Exibida apenas na criação) */}
      <Modal
        isOpen={Boolean(createdOneTimeUrl)}
        onClose={() => setCreatedOneTimeUrl(null)}
        title="URL de Postback Gerada"
        subtitle="Copie agora! Por segurança, o token secreto não será exibido novamente."
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[#162846] text-white text-xs font-mono break-all">
            {createdOneTimeUrl}
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="primary"
              size="sm"
              icon={copiedOneTime ? Check : Copy}
              onClick={() => {
                navigator.clipboard.writeText(createdOneTimeUrl);
                setCopiedOneTime(true);
                setTimeout(() => setCopiedOneTime(false), 2000);
              }}
            >
              {copiedOneTime ? "Copiada!" : "Copiar URL completa"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Detalhes do Log */}
      <Modal
        isOpen={Boolean(logDetails)}
        onClose={() => setLogDetails(null)}
        title="Detalhes da requisição de postback"
        subtitle="Payload sanitizado e diagnóstico de atribuição"
      >
        {logDetails && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-[#F4F7FC]">
                <span className="text-[#8EA4C7] block">Método / Assinatura</span>
                <strong className="text-[#162846]">
                  {logDetails.http_method} •{" "}
                  {logDetails.request_signature_valid ? "Válida" : "Não validada"}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F4F7FC]">
                <span className="text-[#8EA4C7] block">Resultado</span>
                <strong className="text-[#162846]">
                  {logDetails.processing_status}
                </strong>
              </div>
            </div>

            {logDetails.error_message && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                <strong>Motivo / Observação:</strong> {logDetails.error_message}
              </div>
            )}

            <div>
              <span className="font-bold text-[#162846] block mb-1">
                Payload recebido (sanitizado)
              </span>
              <pre className="p-3 rounded-xl bg-[#162846] text-[#E4ECF6] font-mono text-[11px] overflow-x-auto max-h-56">
                {logDetails.sanitized_payload || "{}"}
              </pre>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Confirmação de Exclusão */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirmar exclusão"
        subtitle="A URL deste postback deixará de aceitar notificações."
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-[#4A5D78]">
            Deseja excluir a configuração{" "}
            <strong className="text-[#162846]">{deleteTarget?.name}</strong>?
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="bg-rose-600 hover:bg-rose-700"
            >
              {deleting ? "Excluindo..." : "Confirmar exclusão"}
            </Button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
