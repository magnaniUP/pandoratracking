"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatNumber } from "@/lib/utils";
import {
  Plus,
  Search,
  Layers,
  ExternalLink,
  Eye,
  Pencil,
  Trash2,
  RefreshCw,
  AlertTriangle,
  ArrowUpDown,
  Copy,
} from "lucide-react";

const TRAFFIC_SOURCES = [
  "Google Ads",
  "Facebook Ads",
  "TikTok Ads",
  "Orgânico",
  "Outro",
];

const STATUS_MAP = {
  ACTIVE: { label: "Ativa", variant: "success" },
  PAUSED: { label: "Pausada", variant: "warning" },
  ARCHIVED: { label: "Arquivada", variant: "default" },
};

const EMPTY_FORM = {
  name: "",
  product_name: "",
  affiliate_platform_id: "",
  traffic_source: "Google Ads",
  destination_url: "",
  status: "ACTIVE",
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

export default function CampanhasPage() {
  const { showToast } = useToast();

  const [campaigns, setCampaigns] = useState([]);
  const [affiliatePlatforms, setAffiliatePlatforms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filtros e ordenação
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("TODAS");
  const [sourceFilter, setSourceFilter] = useState("TODAS");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("desc");

  // Modal Cadastro / Edição
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  // Modal Detalhes
  const [detailsCampaign, setDetailsCampaign] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Modal Confirmação de Exclusão
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCampaigns = useCallback(
    async ({ showSuccessToast = false } = {}) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          search: searchTerm,
          status: statusFilter,
          traffic_source: sourceFilter,
          sortBy,
          sortOrder,
        });

        const res = await fetch(`/api/campaigns?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
          throw new Error(data?.error || "Erro ao carregar campanhas.");
        }

        setCampaigns(data.campaigns || []);
        setAffiliatePlatforms(data.affiliatePlatforms || []);

        if (showSuccessToast) {
          showToast({
            title: "Lista atualizada",
            message: "Campanhas sincronizadas com o banco de dados.",
            type: "success",
          });
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [searchTerm, statusFilter, sourceFilter, sortBy, sortOrder, showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCampaigns();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadCampaigns]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormModalOpen(true);
  };

  const openEditModal = (camp) => {
    setEditingId(camp.id);
    setForm({
      name: camp.name || "",
      product_name: camp.product_name || "",
      affiliate_platform_id: camp.affiliate_platform_id || "",
      traffic_source: camp.traffic_source || "Google Ads",
      destination_url: camp.destination_url || "",
      status: camp.status || "ACTIVE",
    });
    setFormModalOpen(true);
  };

  const handleSaveCampaign = async (e) => {
    e.preventDefault();

    if (!form.name.trim()) {
      showToast({
        title: "Campo obrigatório",
        message: "Informe o nome da campanha.",
        type: "warning",
      });
      return;
    }

    try {
      const parsed = new URL(form.destination_url.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("Protocolo inválido");
      }
    } catch {
      showToast({
        title: "URL inválida",
        message: "Informe uma URL de destino válida iniciando com http:// ou https://.",
        type: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = editingId
        ? `/api/campaigns/${editingId}`
        : "/api/campaigns";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          affiliate_platform_id: form.affiliate_platform_id || null,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Não foi possível salvar a campanha.");
      }

      showToast({
        title: editingId ? "Campanha atualizada" : "Campanha cadastrada",
        message: `"${data.campaign.name}" foi salva no banco de dados.`,
        type: "success",
      });

      setFormModalOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      loadCampaigns();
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

  const handleViewDetails = async (camp) => {
    setDetailsCampaign(camp);
    setLoadingDetails(true);
    try {
      const res = await fetch(`/api/campaigns/${camp.id}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setDetailsCampaign(data.campaign);
      }
    } catch {
      // Mantém resumo já carregado em caso de falha pontual
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/campaigns/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao excluir campanha.");
      }

      showToast({
        title: "Campanha excluída",
        message: `"${deleteTarget.name}" foi removida permanentemente.`,
        type: "success",
      });
      setDeleteTarget(null);
      loadCampaigns();
    } catch (err) {
      showToast({
        title: "Erro ao excluir",
        message: err.message,
        type: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyId = (id) => {
    navigator.clipboard.writeText(id);
    showToast({
      title: "ID copiado",
      message: "Identificador único da campanha copiado.",
      type: "info",
    });
  };

  return (
    <AppLayout title="Campanhas">
      <div className="space-y-6 sm:space-y-8">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70] tracking-tight">
              Gerenciamento de campanhas
            </h1>
            <p className="text-xs sm:text-sm text-[#8EA4C7] mt-1 font-medium">
              Cadastre, edite, filtre e acompanhe suas campanhas de tráfego e afiliados.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="md"
              icon={RefreshCw}
              onClick={() => loadCampaigns({ showSuccessToast: true })}
              disabled={loading}
            >
              Atualizar
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={Plus}
              onClick={openCreateModal}
            >
              Nova campanha
            </Button>
          </div>
        </div>

        {/* Barra de Pesquisa, Filtros e Ordenação */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] p-4 shadow-card grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          {/* Busca */}
          <div className="relative lg:col-span-4">
            <Search className="w-4 h-4 text-[#8EA4C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Pesquisar por campanha ou produto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-[#E4ECF6] bg-[#F7F9FC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]/20 focus:border-[#1769C2] text-[#123B70]"
            />
          </div>

          {/* Filtro Status */}
          <div className="lg:col-span-3">
            <select
              aria-label="Filtrar por status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-[#E4ECF6] bg-[#F7F9FC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]/20 text-[#123B70] font-semibold"
            >
              <option value="TODAS">Status: Todos</option>
              <option value="ACTIVE">Status: Ativa</option>
              <option value="PAUSED">Status: Pausada</option>
              <option value="ARCHIVED">Status: Arquivada</option>
            </select>
          </div>

          {/* Filtro Origem */}
          <div className="lg:col-span-3">
            <select
              aria-label="Filtrar por origem do tráfego"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-[#E4ECF6] bg-[#F7F9FC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]/20 text-[#123B70] font-semibold"
            >
              <option value="TODAS">Origem: Todas</option>
              {TRAFFIC_SOURCES.map((src) => (
                <option key={src} value={src}>
                  Origem: {src}
                </option>
              ))}
            </select>
          </div>

          {/* Ordenação */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="w-4 h-4 text-[#8EA4C7] flex-shrink-0" />
              <select
                aria-label="Ordenar campanhas"
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [field, order] = e.target.value.split(":");
                  setSortBy(field);
                  setSortOrder(order);
                }}
                className="w-full px-2.5 py-2.5 text-xs rounded-xl border border-[#E4ECF6] bg-[#F7F9FC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]/20 text-[#123B70] font-semibold"
              >
                <option value="created_at:desc">Mais recentes</option>
                <option value="created_at:asc">Mais antigas</option>
                <option value="name:asc">Nome (A-Z)</option>
                <option value="name:desc">Nome (Z-A)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Alerta de erro */}
        {error && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 text-xs text-rose-800">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => loadCampaigns()}>
              Tentar novamente
            </Button>
          </div>
        )}

        {/* Tabela Responsiva de Campanhas */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-12 bg-[#F7F9FC] rounded-xl border border-[#EDF2F8]"
                />
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="Nenhuma campanha encontrada"
              description="Cadastre uma nova campanha ou ajuste os filtros de busca para visualizar os registros."
              actionLabel="Nova campanha"
              onAction={openCreateModal}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm min-w-[860px]">
                <thead className="bg-[#F7F9FC] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
                  <tr>
                    <th className="py-3.5 px-5">Campanha</th>
                    <th className="py-3.5 px-4">Produto</th>
                    <th className="py-3.5 px-4">Plataforma</th>
                    <th className="py-3.5 px-4">Origem</th>
                    <th className="py-3.5 px-4 text-center">Cliques / Vendas</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
                  {campaigns.map((camp) => {
                    const statusInfo = STATUS_MAP[camp.status] || {
                      label: camp.status,
                      variant: "default",
                    };

                    return (
                      <tr
                        key={camp.id}
                        className="hover:bg-[#EAF2FC]/40 transition-colors font-medium"
                      >
                        <td className="py-4 px-5 max-w-[230px]">
                          <p className="font-bold text-[#123B70] truncate">
                            {camp.name}
                          </p>
                          <a
                            href={camp.destination_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-[#1769C2] hover:underline truncate max-w-[210px] mt-0.5"
                          >
                            <span className="truncate">{camp.destination_url}</span>
                            <ExternalLink className="w-3 h-3 flex-shrink-0" />
                          </a>
                        </td>

                        <td className="py-4 px-4 text-[#123B70]">
                          {camp.product_name || "—"}
                        </td>

                        <td className="py-4 px-4">
                          {camp.affiliate_platform?.name ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#EAF2FC] text-[#123B70] font-semibold text-xs">
                              {camp.affiliate_platform.name}
                            </span>
                          ) : (
                            <span className="text-[#8EA4C7]">—</span>
                          )}
                        </td>

                        <td className="py-4 px-4 font-semibold text-[#1769C2]">
                          {camp.traffic_source}
                        </td>

                        <td className="py-4 px-4 text-center text-xs font-bold text-[#123B70]">
                          {formatNumber(camp._count?.clicks ?? 0)} /{" "}
                          {formatNumber(camp._count?.sales ?? 0)}
                        </td>

                        <td className="py-4 px-4">
                          <Badge variant={statusInfo.variant} dot size="sm">
                            {statusInfo.label}
                          </Badge>
                        </td>

                        <td className="py-4 px-5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleViewDetails(camp)}
                              title="Visualizar detalhes"
                              className="p-2 rounded-lg text-[#4A5D78] hover:text-[#1769C2] hover:bg-[#EAF2FC] transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(camp)}
                              title="Editar campanha"
                              className="p-2 rounded-lg text-[#4A5D78] hover:text-[#1769C2] hover:bg-[#EAF2FC] transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(camp)}
                              title="Excluir campanha"
                              className="p-2 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal Cadastro / Edição */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingId ? "Editar campanha" : "Nova campanha"}
        subtitle="Preencha os dados da campanha para persistir no banco de dados."
      >
        <form onSubmit={handleSaveCampaign} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#123B70] mb-1">
              Nome da campanha *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Ex: Search EUA - Sugar Defender"
              className="w-full px-3.5 py-2.5 text-sm text-[#123B70] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#123B70] mb-1">
                Nome do produto
              </label>
              <input
                type="text"
                value={form.product_name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, product_name: e.target.value }))
                }
                placeholder="Ex: Sugar Defender"
                className="w-full px-3.5 py-2.5 text-sm text-[#123B70] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#123B70] mb-1">
                Plataforma de afiliados
              </label>
              <select
                value={form.affiliate_platform_id}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    affiliate_platform_id: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 text-sm text-[#123B70] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
              >
                <option value="">Selecione (opcional)...</option>
                {affiliatePlatforms.map((plat) => (
                  <option key={plat.id} value={plat.id}>
                    {plat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#123B70] mb-1">
                Origem do tráfego
              </label>
              <select
                value={form.traffic_source}
                onChange={(e) =>
                  setForm((p) => ({ ...p, traffic_source: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-sm text-[#123B70] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
              >
                {TRAFFIC_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#123B70] mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({ ...p, status: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-sm text-[#123B70] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
              >
                <option value="ACTIVE">Ativa</option>
                <option value="PAUSED">Pausada</option>
                <option value="ARCHIVED">Arquivada</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#123B70] mb-1">
              URL de destino *
            </label>
            <input
              type="url"
              required
              value={form.destination_url}
              onChange={(e) =>
                setForm((p) => ({ ...p, destination_url: e.target.value }))
              }
              placeholder="https://seudominio.com/presell"
              className="w-full px-3.5 py-2.5 text-sm text-[#123B70] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFormModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={submitting}
            >
              {submitting
                ? "Salvando..."
                : editingId
                ? "Salvar alterações"
                : "Cadastrar campanha"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Detalhes da Campanha */}
      <Modal
        isOpen={Boolean(detailsCampaign)}
        onClose={() => setDetailsCampaign(null)}
        title={detailsCampaign?.name || "Detalhes da campanha"}
        subtitle="Informações e identificadores preparados para os módulos de rastreamento"
      >
        {detailsCampaign && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-[#EAF2FC] border border-[#54A3F7]/30 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#123B70] block">
                  ID Único da Campanha
                </span>
                <code className="text-[11px] font-mono text-[#1769C2] break-all">
                  {detailsCampaign.id}
                </code>
              </div>
              <button
                type="button"
                onClick={() => handleCopyId(detailsCampaign.id)}
                className="p-2 rounded-lg bg-white text-[#1769C2] hover:bg-[#F7F9FC] flex-shrink-0"
                title="Copiar ID"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                <span className="text-[#8EA4C7] block">Produto</span>
                <strong className="text-[#123B70]">
                  {detailsCampaign.product_name || "—"}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                <span className="text-[#8EA4C7] block">Plataforma</span>
                <strong className="text-[#123B70]">
                  {detailsCampaign.affiliate_platform?.name || "—"}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                <span className="text-[#8EA4C7] block">Origem do tráfego</span>
                <strong className="text-[#1769C2]">
                  {detailsCampaign.traffic_source}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                <span className="text-[#8EA4C7] block">Status</span>
                <Badge
                  variant={STATUS_MAP[detailsCampaign.status]?.variant || "default"}
                  dot
                  size="sm"
                >
                  {STATUS_MAP[detailsCampaign.status]?.label ||
                    detailsCampaign.status}
                </Badge>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
              <span className="text-[#8EA4C7] block mb-1">URL de destino</span>
              <a
                href={detailsCampaign.destination_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1769C2] font-semibold break-all hover:underline"
              >
                {detailsCampaign.destination_url}
              </a>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                <span className="text-[11px] text-[#8EA4C7] block">Links</span>
                <strong className="text-sm text-[#123B70]">
                  {loadingDetails
                    ? "..."
                    : detailsCampaign._count?.tracking_links ?? 0}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                <span className="text-[11px] text-[#8EA4C7] block">Cliques</span>
                <strong className="text-sm text-[#123B70]">
                  {loadingDetails ? "..." : detailsCampaign._count?.clicks ?? 0}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F7F9FC] border border-[#E4ECF6]">
                <span className="text-[11px] text-[#8EA4C7] block">Vendas</span>
                <strong className="text-sm text-[#123B70]">
                  {loadingDetails ? "..." : detailsCampaign._count?.sales ?? 0}
                </strong>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#8EA4C7] pt-1">
              <span>Criada em: {formatDateTime(detailsCampaign.created_at)}</span>
              <span>Atualizada: {formatDateTime(detailsCampaign.updated_at)}</span>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Confirmação de Exclusão */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirmar exclusão"
        subtitle="Esta ação é permanente e removerá a campanha selecionada."
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-[#4A5D78]">
            Tem certeza que deseja excluir a campanha{" "}
            <strong className="text-[#123B70]">{deleteTarget?.name}</strong>?
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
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
