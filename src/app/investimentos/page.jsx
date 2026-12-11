"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency } from "@/lib/utils";
import {
  Wallet,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Info,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const TRAFFIC_SOURCES = [
  "Google Ads",
  "Meta Ads",
  "TikTok Ads",
  "YouTube Ads",
  "Native Ads",
  "Outro",
];

const CURRENCIES = ["USD", "BRL", "EUR", "GBP"];

const EMPTY_FORM = {
  campaign_id: "",
  traffic_source: "Google Ads",
  investment_date: new Date().toISOString().slice(0, 10),
  amount: "",
  currency: "USD",
  notes: "",
};

export default function InvestimentosPage() {
  const { showToast } = useToast();

  const [items, setItems] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [totalsByCurrency, setTotalsByCurrency] = useState({});
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [filterCampaign, setFilterCampaign] = useState("");
  const [filterSource, setFilterSource] = useState("");
  const [filterCurrency, setFilterCurrency] = useState("");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: "15" });
      if (filterCampaign) params.set("campaignId", filterCampaign);
      if (filterSource) params.set("trafficSource", filterSource);
      if (filterCurrency) params.set("currency", filterCurrency);

      const [invRes, campRes] = await Promise.all([
        fetch(`/api/investments?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/campaigns", { cache: "no-store" }),
      ]);

      const invPayload = await invRes.json();
      const campPayload = await campRes.json();

      if (invRes.ok && invPayload.ok) {
        setItems(invPayload.data.items || []);
        setTotalsByCurrency(invPayload.data.totalsByCurrency || {});
        setPagination(
          invPayload.data.pagination || { page: 1, totalPages: 1, total: 0 }
        );
      }

      if (campRes.ok && campPayload.ok) {
        setCampaigns(campPayload.data?.campaigns || campPayload.data || []);
      }
    } catch {
      showToast({
        title: "Erro",
        message: "Não foi possível carregar os investimentos.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [page, filterCampaign, filterSource, filterCurrency, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      investment_date: new Date().toISOString().slice(0, 10),
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingId(item.id);
    setForm({
      campaign_id: item.campaign_id || "",
      traffic_source: item.traffic_source || "Google Ads",
      investment_date: item.investment_date
        ? new Date(item.investment_date).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      amount: String(item.amount ?? ""),
      currency: item.currency || "USD",
      notes: item.notes || "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const url = editingId ? `/api/investments/${editingId}` : "/api/investments";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaign_id: form.campaign_id || null,
          traffic_source: form.traffic_source,
          investment_date: `${form.investment_date}T12:00:00.000Z`,
          amount: Number(form.amount),
          currency: form.currency,
          notes: form.notes,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload?.error || "Erro ao salvar investimento.");
      }

      showToast({
        title: editingId ? "Investimento atualizado" : "Investimento registrado",
        message: "Os indicadores de lucro, ROI e ROAS já refletem este lançamento.",
        type: "success",
      });
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast({
        title: "Falha ao salvar",
        message: err?.message || "Verifique os campos informados.",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Deseja realmente excluir este lançamento de investimento?")) {
      return;
    }

    try {
      const res = await fetch(`/api/investments/${id}`, { method: "DELETE" });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload?.error || "Erro ao excluir.");
      }
      showToast({
        title: "Excluído",
        message: "Lançamento removido com sucesso.",
        type: "success",
      });
      loadData();
    } catch (err) {
      showToast({
        title: "Erro",
        message: err?.message || "Não foi possível excluir.",
        type: "error",
      });
    }
  };

  return (
    <AppLayout title="Investimentos em Anúncios">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B70]">
              Investimentos em Anúncios
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 font-medium">
              Cadastre manualmente os custos das suas campanhas para calcular lucro líquido estimado, ROI e ROAS reais.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadData}>
              Atualizar
            </Button>
            <Button size="sm" icon={Plus} onClick={openCreateModal}>
              Novo Investimento
            </Button>
          </div>
        </div>

        {/* Aviso sobre estrutura preparada para importação futura */}
        <div className="rounded-2xl border border-[#DCE6F5] bg-[#EAF2FC]/70 p-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-[#1769C2] flex-shrink-0 mt-0.5" />
          <div className="text-xs text-[#123B70] leading-relaxed">
            <strong>Lançamento Manual Ativo:</strong> Os registros são armazenados na tabela{" "}
            <code className="px-1.5 py-0.5 rounded bg-white font-mono">ad_investments</code>{" "}
            com suporte ao campo <code className="px-1.5 py-0.5 rounded bg-white font-mono">source_type</code>{" "}
            já preparado para futura sincronização automática de custos do Google Ads e Meta Ads.
          </div>
        </div>

        {/* Totais por moeda (sem somar moedas distintas) */}
        {Object.keys(totalsByCurrency).length > 0 && (
          <div className="flex flex-wrap gap-3">
            {Object.entries(totalsByCurrency).map(([curr, val]) => (
              <div
                key={curr}
                className="bg-white rounded-2xl border border-[#E4ECF6] px-5 py-3.5 shadow-card"
              >
                <div className="text-[11px] font-bold uppercase text-[#8EA4C7]">
                  Total Investido ({curr})
                </div>
                <div className="text-xl font-extrabold text-[#123B70] mt-0.5">
                  {formatCurrency(val, curr)}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filtros */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] p-4 shadow-card grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={filterCampaign}
            onChange={(e) => {
              setPage(1);
              setFilterCampaign(e.target.value);
            }}
            className="h-9 px-3 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#162846]"
          >
            <option value="">Todas as campanhas</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filterSource}
            onChange={(e) => {
              setPage(1);
              setFilterSource(e.target.value);
            }}
            className="h-9 px-3 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#162846]"
          >
            <option value="">Todas as origens</option>
            {TRAFFIC_SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={filterCurrency}
            onChange={(e) => {
              setPage(1);
              setFilterCurrency(e.target.value);
            }}
            className="h-9 px-3 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#162846]"
          >
            <option value="">Todas as moedas</option>
            {CURRENCIES.map((curr) => (
              <option key={curr} value={curr}>
                {curr}
              </option>
            ))}
          </select>
        </div>

        {/* Tabela */}
        <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#8EA4C7] font-medium">
              Carregando lançamentos...
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="Nenhum investimento lançado"
              description="Cadastre o valor investido nas suas campanhas para habilitar o cálculo real de Lucro Líquido, ROI e ROAS."
              actionLabel="Cadastrar Primeiro Investimento"
              onAction={openCreateModal}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4ECF6] bg-[#F7F9FC] text-[11px] font-bold uppercase text-[#8EA4C7]">
                      <th className="py-3.5 px-4">Data</th>
                      <th className="py-3.5 px-4">Campanha</th>
                      <th className="py-3.5 px-4">Origem</th>
                      <th className="py-3.5 px-4">Valor</th>
                      <th className="py-3.5 px-4">Tipo</th>
                      <th className="py-3.5 px-4">Observações</th>
                      <th className="py-3.5 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4FA] text-xs">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F7F9FC]/60">
                        <td className="py-3 px-4 font-semibold text-[#123B70]">
                          {new Date(item.investment_date).toLocaleDateString("pt-BR")}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#162846]">
                          {item.campaign?.name || "Geral (sem campanha)"}
                        </td>
                        <td className="py-3 px-4 text-[#64748B]">{item.traffic_source}</td>
                        <td className="py-3 px-4 font-bold text-[#123B70]">
                          {formatCurrency(item.amount, item.currency)}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="info">{item.source_type}</Badge>
                        </td>
                        <td className="py-3 px-4 text-[#64748B] max-w-xs truncate">
                          {item.notes || "—"}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="p-1.5 rounded-lg text-[#1769C2] hover:bg-[#EAF2FC]"
                              title="Editar"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Excluir"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-[#E4ECF6] text-xs text-[#64748B]">
                  <span>
                    Página {pagination.page} de {pagination.totalPages} ({pagination.total} registros)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      icon={ChevronLeft}
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      icon={ChevronRight}
                    >
                      Próxima
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal Cadastro / Edição */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Editar Investimento" : "Cadastrar Investimento em Anúncios"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#123B70] mb-1">
              Campanha (opcional)
            </label>
            <select
              value={form.campaign_id}
              onChange={(e) => setForm({ ...form, campaign_id: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-[#DCE6F5] text-sm"
            >
              <option value="">Geral (não vinculada a uma campanha)</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#123B70] mb-1">
                Origem de Tráfego *
              </label>
              <select
                required
                value={form.traffic_source}
                onChange={(e) => setForm({ ...form, traffic_source: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#DCE6F5] text-sm"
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
                Data do Investimento *
              </label>
              <input
                type="date"
                required
                value={form.investment_date}
                onChange={(e) => setForm({ ...form, investment_date: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#DCE6F5] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#123B70] mb-1">
                Valor Investido *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#DCE6F5] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#123B70] mb-1">
                Moeda *
              </label>
              <select
                required
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#DCE6F5] text-sm"
              >
                {CURRENCIES.map((curr) => (
                  <option key={curr} value={curr}>
                    {curr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#123B70] mb-1">
              Observações
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Ex.: Campanha Search US - conjunto de anúncios 01"
              className="w-full p-3 rounded-xl border border-[#DCE6F5] text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={submitting}>
              {editingId ? "Salvar Alterações" : "Registrar Investimento"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
