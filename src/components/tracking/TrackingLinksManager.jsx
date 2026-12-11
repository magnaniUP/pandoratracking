"use client";

import React, { useState, useMemo } from "react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  Link2,
  Plus,
  Copy,
  Check,
  Pencil,
  Power,
  Trash2,
  ExternalLink,
  MousePointerClick,
  Sparkles,
  Search,
  Eye,
} from "lucide-react";

const TRAFFIC_SOURCES = [
  "Google Ads",
  "Facebook Ads",
  "TikTok Ads",
  "Orgânico",
  "Outro",
];

const SUBID_OPTIONS = [
  { value: "subid", label: "subid (padrão)" },
  { value: "aff_sub", label: "aff_sub" },
  { value: "click_id", label: "click_id" },
  { value: "tid", label: "tid (ClickBank)" },
];

const EMPTY_FORM = {
  name: "",
  campaign_id: "",
  domain_id: "",
  original_url: "",
  traffic_source: "Google Ads",
  generation_mode: "TRACKABLE",
  subid_param: "subid",
  utm_source: "",
  utm_medium: "",
  utm_campaign: "",
  utm_content: "",
  utm_term: "",
  capture_gclid: true,
  capture_fbclid: true,
};

function slugifyTerm(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function buildClientPreviewUrl(form, campaigns, domains) {
  const mode = form.generation_mode;
  if (mode === "PARAMETERS") {
    if (!form.original_url.trim()) {
      return "Informe a URL de destino para visualizar o link com parâmetros...";
    }
    try {
      const parsed = new URL(form.original_url.trim());
      const entries = [
        ["utm_source", form.utm_source],
        ["utm_medium", form.utm_medium],
        ["utm_campaign", form.utm_campaign],
        ["utm_content", form.utm_content],
        ["utm_term", form.utm_term],
      ];
      for (const [k, v] of entries) {
        if (v && v.trim() && !parsed.searchParams.has(k)) {
          parsed.searchParams.set(k, v.trim());
        }
      }
      return parsed.toString();
    } catch {
      return "URL de destino inválida (use http:// ou https://)";
    }
  }

  // Modo B — Link rastreável (/r/[codigo])
  const selectedDomain = domains.find((d) => d.id === form.domain_id);
  if (selectedDomain) {
    const protocol = selectedDomain.domain_name.startsWith("localhost")
      ? "http"
      : "https";
    return `${protocol}://${selectedDomain.domain_name}/r/CODIGO`;
  }

  const selectedCamp = campaigns.find((c) => c.id === form.campaign_id);
  const originSource = selectedCamp?.destination_url || form.original_url;
  if (originSource) {
    try {
      const parsed = new URL(originSource.trim());
      return `${parsed.origin}/r/CODIGO`;
    } catch {
      // ignora enquanto digita
    }
  }

  return "https://seudominio.com/r/CODIGO";
}

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR");
}

export default function TrackingLinksManager({
  links = [],
  campaigns = [],
  domains = [],
  loading = false,
  searchTerm = "",
  onSearchChange,
  campaignFilter = "TODAS",
  onCampaignFilterChange,
  statusFilter = "TODAS",
  onStatusFilterChange,
  onRefresh,
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Modal de criação rápida de campanha
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [creatingCampaign, setCreatingCampaign] = useState(false);
  const [campaignForm, setCampaignForm] = useState({
    name: "",
    product_name: "",
    traffic_source: "Google Ads",
    destination_url: "",
  });

  const previewUrl = useMemo(
    () => buildClientPreviewUrl(form, campaigns, domains),
    [form, campaigns, domains]
  );

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleAutoFillFromCampaign = () => {
    const camp = campaigns.find((c) => c.id === form.campaign_id);
    if (!camp) {
      showToast({
        title: "Selecione uma campanha",
        message: "Escolha uma campanha antes de preencher automaticamente.",
        type: "warning",
      });
      return;
    }

    const srcSlug = slugifyTerm(camp.traffic_source || "google_ads");
    const campSlug = slugifyTerm(camp.name);

    setForm((prev) => ({
      ...prev,
      original_url: prev.original_url || camp.destination_url || "",
      traffic_source: camp.traffic_source || prev.traffic_source,
      utm_source: srcSlug || "google_ads",
      utm_medium: srcSlug.includes("organico") ? "organic" : "cpc",
      utm_campaign: campSlug,
    }));

    showToast({
      title: "Parâmetros preenchidos",
      message: `Campos preenchidos com base na campanha "${camp.name}".`,
      type: "info",
    });
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    setCreatingCampaign(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(campaignForm),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Não foi possível criar a campanha.");
      }
      showToast({
        title: "Campanha criada",
        message: `"${data.campaign.name}" criada e selecionada.`,
        type: "success",
      });
      setCampaignModalOpen(false);
      setCampaignForm({
        name: "",
        product_name: "",
        traffic_source: "Google Ads",
        destination_url: "",
      });
      setForm((prev) => ({
        ...prev,
        campaign_id: data.campaign.id,
        original_url: prev.original_url || data.campaign.destination_url,
        traffic_source: data.campaign.traffic_source || prev.traffic_source,
      }));
      onRefresh && onRefresh();
    } catch (err) {
      showToast({
        title: "Erro ao criar campanha",
        message: err.message,
        type: "error",
      });
    } finally {
      setCreatingCampaign(false);
    }
  };

  const handleEdit = (link) => {
    setEditingId(link.id);
    setForm({
      name: link.name || "",
      campaign_id: link.campaign_id || "",
      domain_id: link.domain_id || "",
      original_url: link.original_url || "",
      traffic_source: link.traffic_source || link.campaign?.traffic_source || "Google Ads",
      generation_mode: link.generation_mode || "TRACKABLE",
      subid_param: link.subid_param || "subid",
      utm_source: link.utm_source || "",
      utm_medium: link.utm_medium || "",
      utm_campaign: link.utm_campaign || "",
      utm_content: link.utm_content || "",
      utm_term: link.utm_term || "",
      capture_gclid: Boolean(link.capture_gclid),
      capture_fbclid: Boolean(link.capture_fbclid),
    });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const endpoint = editingId
        ? `/api/tracking-links/${editingId}`
        : "/api/tracking-links";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          domain_id: form.domain_id || null,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(
          data?.error || "Não foi possível salvar o link de rastreamento."
        );
      }

      showToast({
        title: editingId ? "Link atualizado" : "Link criado com sucesso",
        message: `Link gerado: ${data.link.tracking_url}`,
        type: "success",
      });

      setEditingId(null);
      setForm(EMPTY_FORM);
      onRefresh && onRefresh();
    } catch (err) {
      showToast({
        title: "Erro ao salvar link",
        message: err.message,
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = (link) => {
    navigator.clipboard.writeText(link.tracking_url);
    setCopiedId(link.id);
    showToast({
      title: "Link copiado",
      message: "Link copiado para a área de transferência.",
      type: "success",
    });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleToggleStatus = async (link) => {
    const nextStatus = link.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      const res = await fetch(`/api/tracking-links/${link.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao alterar status do link.");
      }
      showToast({
        title: nextStatus === "ACTIVE" ? "Link ativado" : "Link desativado",
        message: `O link "${link.name || link.tracking_code}" agora está ${
          nextStatus === "ACTIVE" ? "ativo" : "inativo"
        }.`,
        type: "info",
      });
      onRefresh && onRefresh();
    } catch (err) {
      showToast({ title: "Erro", message: err.message, type: "error" });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/tracking-links/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao excluir link.");
      }
      showToast({
        title: "Link excluído",
        message: `Link "${deleteTarget.name || deleteTarget.tracking_code}" removido.`,
        type: "success",
      });
      setDeleteTarget(null);
      onRefresh && onRefresh();
    } catch (err) {
      showToast({ title: "Erro", message: err.message, type: "error" });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Formulário Criador de Links */}
      <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4ECF6] pb-4">
          <div>
            <h2 className="text-base font-extrabold text-[#162846]">
              {editingId
                ? "Editar link de rastreamento"
                : "Criador de links de rastreamento"}
            </h2>
            <p className="text-xs text-[#8EA4C7] mt-0.5 font-medium">
              Escolha entre Link com parâmetros (Modo A) ou Link rastreável com registro de cliques (Modo B).
            </p>
          </div>
          {editingId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancelEdit}
            >
              Cancelar edição
            </Button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Seletor do Modo de Geração */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleFieldChange("generation_mode", "TRACKABLE")}
              className={`p-4 rounded-2xl border text-left transition-all ${
                form.generation_mode === "TRACKABLE"
                  ? "border-[#3A76F0] bg-[#EDF4FE]/70 shadow-card"
                  : "border-[#E4ECF6] bg-[#F4F7FC]/50 hover:bg-[#F4F7FC]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#162846]">
                  Modo B — Link rastreável (/r/código)
                </span>
                <Badge
                  variant={form.generation_mode === "TRACKABLE" ? "info" : "default"}
                  size="sm"
                >
                  Recomendado
                </Badge>
              </div>
              <p className="text-[11px] text-[#4A5D78] mt-1">
                Registra o clique no banco, captura GCLID/FBCLID/UTMs, gera click_id e redireciona.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleFieldChange("generation_mode", "PARAMETERS")}
              className={`p-4 rounded-2xl border text-left transition-all ${
                form.generation_mode === "PARAMETERS"
                  ? "border-[#3A76F0] bg-[#EDF4FE]/70 shadow-card"
                  : "border-[#E4ECF6] bg-[#F4F7FC]/50 hover:bg-[#F4F7FC]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#162846]">
                  Modo A — Link com parâmetros
                </span>
                <Badge
                  variant={form.generation_mode === "PARAMETERS" ? "info" : "default"}
                  size="sm"
                >
                  Direto
                </Badge>
              </div>
              <p className="text-[11px] text-[#4A5D78] mt-1">
                Anexa os parâmetros UTM diretamente na URL de destino preservando parâmetros e #fragmentos.
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Nome do Link */}
            <div>
              <label className="block text-xs font-bold text-[#162846] mb-1.5">
                Nome do link *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => handleFieldChange("name", e.target.value)}
                placeholder="Ex: Google Search - Anúncio 01"
                className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              />
            </div>

            {/* Campanha */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-[#162846]">
                  Campanha vinculada *
                </label>
                <div className="flex items-center gap-2">
                  {form.campaign_id && (
                    <button
                      type="button"
                      onClick={handleAutoFillFromCampaign}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3A76F0] hover:underline"
                    >
                      <Sparkles className="w-3 h-3" />
                      Preencher
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCampaignModalOpen(true)}
                    className="text-[11px] font-bold text-[#3A76F0] hover:underline"
                  >
                    + Nova
                  </button>
                </div>
              </div>
              <select
                required
                value={form.campaign_id}
                onChange={(e) =>
                  handleFieldChange("campaign_id", e.target.value)
                }
                className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              >
                <option value="">
                  {campaigns.length === 0
                    ? "Nenhuma campanha — clique em + Nova"
                    : "Selecione uma campanha..."}
                </option>
                {campaigns.map((camp) => (
                  <option key={camp.id} value={camp.id}>
                    {camp.name} ({camp.product_name || "Sem produto"})
                  </option>
                ))}
              </select>
            </div>

            {/* Origem do tráfego */}
            <div>
              <label className="block text-xs font-bold text-[#162846] mb-1.5">
                Origem do tráfego
              </label>
              <select
                value={form.traffic_source}
                onChange={(e) =>
                  handleFieldChange("traffic_source", e.target.value)
                }
                className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              >
                {TRAFFIC_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* URL de destino + Domínio + SubID (no Modo B) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div
              className={
                form.generation_mode === "TRACKABLE"
                  ? "lg:col-span-6"
                  : "lg:col-span-12"
              }
            >
              <label className="block text-xs font-bold text-[#162846] mb-1.5">
                URL de destino *
              </label>
              <input
                type="url"
                required
                value={form.original_url}
                onChange={(e) =>
                  handleFieldChange("original_url", e.target.value)
                }
                placeholder="https://seudominio.com/presell-oferta?ref=123#topo"
                className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              />
            </div>

            {form.generation_mode === "TRACKABLE" && (
              <>
                <div className="lg:col-span-4">
                  <label className="block text-xs font-bold text-[#162846] mb-1.5">
                    Domínio de rastreamento
                  </label>
                  <select
                    value={form.domain_id}
                    onChange={(e) =>
                      handleFieldChange("domain_id", e.target.value)
                    }
                    className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
                  >
                    <option value="">
                      Mesmo domínio da campanha (Google Ads)
                    </option>
                    {domains
                      .filter((d) => d.status !== "INACTIVE")
                      .map((dom) => (
                        <option key={dom.id} value={dom.id}>
                          {dom.domain_name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-xs font-bold text-[#162846] mb-1.5">
                    Parâmetro SubID
                  </label>
                  <select
                    value={form.subid_param}
                    onChange={(e) =>
                      handleFieldChange("subid_param", e.target.value)
                    }
                    className="w-full px-3 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
                  >
                    {SUBID_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          {/* Parâmetros UTM opcionais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#4A5D78] mb-1">
                UTM Source
              </label>
              <input
                type="text"
                value={form.utm_source}
                onChange={(e) => handleFieldChange("utm_source", e.target.value)}
                placeholder="google"
                className="w-full px-3 py-2 text-xs text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4A5D78] mb-1">
                UTM Medium
              </label>
              <input
                type="text"
                value={form.utm_medium}
                onChange={(e) => handleFieldChange("utm_medium", e.target.value)}
                placeholder="cpc"
                className="w-full px-3 py-2 text-xs text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4A5D78] mb-1">
                UTM Campaign
              </label>
              <input
                type="text"
                value={form.utm_campaign}
                onChange={(e) =>
                  handleFieldChange("utm_campaign", e.target.value)
                }
                placeholder="campanha01"
                className="w-full px-3 py-2 text-xs text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4A5D78] mb-1">
                UTM Content
              </label>
              <input
                type="text"
                value={form.utm_content}
                onChange={(e) =>
                  handleFieldChange("utm_content", e.target.value)
                }
                placeholder="ad_01"
                className="w-full px-3 py-2 text-xs text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4A5D78] mb-1">
                UTM Term
              </label>
              <input
                type="text"
                value={form.utm_term}
                onChange={(e) => handleFieldChange("utm_term", e.target.value)}
                placeholder="palavra_chave"
                className="w-full px-3 py-2 text-xs text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              />
            </div>
          </div>

          {/* Pré-visualização do Link Final */}
          <div className="p-3.5 rounded-2xl bg-[#F4F7FC] border border-[#E4ECF6] space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#162846]">
              <Eye className="w-3.5 h-3.5 text-[#3A76F0]" />
              Pré-visualização do link final
            </div>
            <p className="text-xs font-mono text-[#3A76F0] break-all">
              {previewUrl}
            </p>
          </div>

          {/* Captura de GCLID e FBCLID + Botão */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#162846] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.capture_gclid}
                  onChange={(e) =>
                    handleFieldChange("capture_gclid", e.target.checked)
                  }
                  className="w-4 h-4 rounded border-[#E4ECF6] text-[#3A76F0] focus:ring-[#3A76F0]"
                />
                Capturar GCLID (Google Ads)
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#162846] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.capture_fbclid}
                  onChange={(e) =>
                    handleFieldChange("capture_fbclid", e.target.checked)
                  }
                  className="w-4 h-4 rounded border-[#E4ECF6] text-[#3A76F0] focus:ring-[#3A76F0]"
                />
                Capturar FBCLID (Meta Ads)
              </label>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={Plus}
              disabled={submitting}
            >
              {submitting
                ? "Salvando..."
                : editingId
                ? "Salvar alterações"
                : "Gerar link"}
            </Button>
          </div>
        </form>
      </div>

      {/* Filtros e Listagem de Links */}
      <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
        <div className="p-6 border-b border-[#E4ECF6] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-[#162846]">
                Links cadastrados
              </h3>
              <p className="text-xs text-[#8EA4C7] mt-0.5 font-medium">
                Pesquise, filtre, copie ou teste o redirecionamento e o registro de cliques.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#8EA4C7]">
              {links.length} link(s)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8EA4C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) =>
                  onSearchChange && onSearchChange(e.target.value)
                }
                placeholder="Pesquisar por nome ou campanha..."
                className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]/20 text-[#162846]"
              />
            </div>

            <select
              aria-label="Filtrar por campanha"
              value={campaignFilter}
              onChange={(e) =>
                onCampaignFilterChange &&
                onCampaignFilterChange(e.target.value)
              }
              className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]/20 text-[#162846] font-semibold"
            >
              <option value="TODAS">Campanha: Todas</option>
              {campaigns.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  Campanha: {camp.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por status"
              value={statusFilter}
              onChange={(e) =>
                onStatusFilterChange && onStatusFilterChange(e.target.value)
              }
              className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-[#E4ECF6] bg-[#F4F7FC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]/20 text-[#162846] font-semibold"
            >
              <option value="TODAS">Status: Todos</option>
              <option value="ACTIVE">Status: Ativo</option>
              <option value="INACTIVE">Status: Inativo</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm min-w-[900px]">
            <thead className="bg-[#F8FAFD] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
              <tr>
                <th className="py-3.5 px-5">Nome / Destino</th>
                <th className="py-3.5 px-4">Campanha</th>
                <th className="py-3.5 px-4">Modo</th>
                <th className="py-3.5 px-4">Link Gerado</th>
                <th className="py-3.5 px-4 text-center">Cliques</th>
                <th className="py-3.5 px-4">Criação</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Ações</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-5"><div className="h-4 w-40 bg-[#EDF2F8] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-32 bg-[#EDF2F8] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-5 w-20 bg-[#EDF2F8] rounded-full" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-56 bg-[#EDF2F8] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-10 bg-[#EDF2F8] rounded mx-auto" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-20 bg-[#EDF2F8] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-5 w-16 bg-[#EDF2F8] rounded-full" /></td>
                    <td className="py-4 px-5"><div className="h-7 w-24 bg-[#EDF2F8] rounded ml-auto" /></td>
                  </tr>
                ))
              ) : links.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center">
                    <div className="flex flex-col items-center">
                      <div className="w-11 h-11 rounded-2xl bg-[#EDF4FE] text-[#3A76F0] flex items-center justify-center mb-3">
                        <Link2 className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-bold text-[#162846]">
                        Nenhum link encontrado
                      </p>
                      <p className="text-xs text-[#8EA4C7] mt-1 max-w-sm">
                        Crie um novo link acima ou ajuste os filtros de pesquisa.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                links.map((link) => (
                  <tr
                    key={link.id}
                    className="hover:bg-[#F4F7FC]/70 transition-colors font-medium"
                  >
                    <td className="py-4 px-5 max-w-[200px]">
                      <p className="font-bold text-[#162846] truncate">
                        {link.name || `Link #${link.tracking_code}`}
                      </p>
                      <p
                        className="text-[11px] text-[#8EA4C7] truncate mt-0.5"
                        title={link.original_url}
                      >
                        {link.original_url}
                      </p>
                    </td>

                    <td className="py-4 px-4">
                      <span className="text-xs font-semibold text-[#162846]">
                        {link.campaign?.name || "—"}
                      </span>
                      <span className="block text-[11px] text-[#8EA4C7]">
                        {link.traffic_source || link.campaign?.traffic_source || ""}
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      <Badge
                        variant={
                          link.generation_mode === "PARAMETERS"
                            ? "default"
                            : "info"
                        }
                        size="sm"
                      >
                        {link.generation_mode === "PARAMETERS"
                          ? "Parâmetros"
                          : "Rastreável"}
                      </Badge>
                    </td>

                    <td className="py-4 px-4 max-w-[240px]">
                      <div className="flex items-center gap-1.5">
                        <code className="text-[11px] bg-[#F4F7FC] border border-[#E4ECF6] px-2.5 py-1 rounded-lg text-[#3A76F0] font-mono truncate block max-w-[170px]">
                          {link.tracking_url}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(link)}
                          title="Copiar link"
                          className="p-1.5 rounded-lg text-[#4A5D78] hover:text-[#3A76F0] hover:bg-[#EDF4FE] transition-colors flex-shrink-0"
                        >
                          {copiedId === link.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {link.generation_mode !== "PARAMETERS" && (
                          <a
                            href={`/r/${link.tracking_code}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Testar redirecionamento /r/"
                            className="p-1.5 rounded-lg text-[#4A5D78] hover:text-[#3A76F0] hover:bg-[#EDF4FE] transition-colors flex-shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-center">
                      <span className="inline-flex items-center gap-1 font-extrabold text-[#162846]">
                        <MousePointerClick className="w-3.5 h-3.5 text-[#3A76F0]" />
                        {link._count?.clicks ?? 0}
                      </span>
                    </td>

                    <td className="py-4 px-4 text-xs text-[#8EA4C7] font-semibold whitespace-nowrap">
                      {formatDate(link.created_at)}
                    </td>

                    <td className="py-4 px-4">
                      <Badge
                        variant={link.status === "ACTIVE" ? "success" : "default"}
                        dot
                        size="sm"
                      >
                        {link.status === "ACTIVE" ? "Ativo" : "Inativo"}
                      </Badge>
                    </td>

                    <td className="py-4 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <a
                          href={
                            link.generation_mode === "PARAMETERS"
                              ? link.tracking_url
                              : `/r/${link.tracking_code}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Testar link e redirecionamento"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#3A76F0] bg-[#EDF4FE] hover:bg-[#3A76F0] hover:text-white transition-colors"
                        >
                          <span>Testar</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleEdit(link)}
                          title="Editar link"
                          className="p-2 rounded-lg text-[#4A5D78] hover:text-[#3A76F0] hover:bg-[#EDF4FE] transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(link)}
                          title={
                            link.status === "ACTIVE"
                              ? "Desativar link"
                              : "Ativar link"
                          }
                          className="p-2 rounded-lg text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC] transition-colors"
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(link)}
                          title="Excluir link"
                          className="p-2 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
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

      {/* Modal de Confirmação de Exclusão */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirmar exclusão"
        subtitle="Esta ação removerá permanentemente o link de rastreamento."
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-[#4A5D78]">
            Deseja realmente excluir o link{" "}
            <strong className="text-[#162846]">
              {deleteTarget?.name || deleteTarget?.tracking_code}
            </strong>
            ?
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

      {/* Modal de Criação Rápida de Campanha */}
      <Modal
        isOpen={campaignModalOpen}
        onClose={() => setCampaignModalOpen(false)}
        title="Nova campanha"
        subtitle="Crie uma campanha para associar ao seu link de rastreamento."
      >
        <form onSubmit={handleCreateCampaign} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#162846] mb-1">
              Nome da campanha *
            </label>
            <input
              type="text"
              required
              value={campaignForm.name}
              onChange={(e) =>
                setCampaignForm((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="Ex: Search EUA - Sugar Defender"
              className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#162846] mb-1">
                Produto *
              </label>
              <input
                type="text"
                required
                value={campaignForm.product_name}
                onChange={(e) =>
                  setCampaignForm((p) => ({
                    ...p,
                    product_name: e.target.value,
                  }))
                }
                placeholder="Ex: Sugar Defender"
                className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#162846] mb-1">
                Origem do tráfego *
              </label>
              <select
                value={campaignForm.traffic_source}
                onChange={(e) =>
                  setCampaignForm((p) => ({
                    ...p,
                    traffic_source: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
              >
                {TRAFFIC_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#162846] mb-1">
              URL de destino padrão *
            </label>
            <input
              type="url"
              required
              value={campaignForm.destination_url}
              onChange={(e) =>
                setCampaignForm((p) => ({
                  ...p,
                  destination_url: e.target.value,
                }))
              }
              placeholder="https://seudominio.com/presell"
              className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCampaignModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={creatingCampaign}
            >
              {creatingCampaign ? "Criando..." : "Criar campanha"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
