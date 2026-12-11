"use client";

import React, { useState } from "react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  Globe2,
  Plus,
  Pencil,
  Trash2,
  ShieldAlert,
  Lock,
  Server,
  Power,
} from "lucide-react";

const DOMAIN_STATUS_MAP = {
  PENDING_VERIFICATION: { label: "Aguardando DNS", variant: "warning" },
  VERIFIED: { label: "Verificado", variant: "success" },
  INACTIVE: { label: "Inativo", variant: "default" },
};

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR");
}

export default function DomainManager({
  domains = [],
  loading = false,
  onRefresh,
}) {
  const { showToast } = useToast();
  const [newDomain, setNewDomain] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editingDomain, setEditingDomain] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newDomain.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain_name: newDomain.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Não foi possível cadastrar o domínio.");
      }
      setNewDomain("");
      showToast({
        title: "Domínio cadastrado",
        message: `${data.domain.domain_name} adicionado com status Aguardando DNS.`,
        type: "success",
      });
      onRefresh && onRefresh();
    } catch (err) {
      showToast({
        title: "Erro ao cadastrar",
        message: err.message,
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (domain) => {
    setEditingDomain(domain);
    setEditValue(domain.domain_name);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingDomain || !editValue.trim()) return;

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/domains/${editingDomain.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain_name: editValue.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao atualizar domínio.");
      }
      setEditingDomain(null);
      showToast({
        title: "Domínio atualizado",
        message: "Nome do domínio atualizado com sucesso.",
        type: "success",
      });
      onRefresh && onRefresh();
    } catch (err) {
      showToast({
        title: "Erro ao editar",
        message: err.message,
        type: "error",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (domain) => {
    const nextStatus =
      domain.status === "INACTIVE" ? "PENDING_VERIFICATION" : "INACTIVE";
    try {
      const res = await fetch(`/api/domains/${domain.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao alterar status.");
      }
      showToast({
        title: "Status atualizado",
        message:
          nextStatus === "INACTIVE"
            ? "Domínio desativado."
            : "Domínio reativado (aguardando DNS).",
        type: "info",
      });
      onRefresh && onRefresh();
    } catch (err) {
      showToast({
        title: "Erro",
        message: err.message,
        type: "error",
      });
    }
  };

  const handleDelete = async (domain) => {
    try {
      const res = await fetch(`/api/domains/${domain.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao excluir domínio.");
      }
      showToast({
        title: "Domínio excluído",
        message: `${domain.domain_name} foi removido.`,
        type: "success",
      });
      onRefresh && onRefresh();
    } catch (err) {
      showToast({
        title: "Erro ao excluir",
        message: err.message,
        type: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Formulário de Cadastro de Domínio */}
      <div className="bg-white rounded-2xl border border-[#E4ECF6] p-6 shadow-card space-y-4">
        <div>
          <h2 className="text-base font-extrabold text-[#162846]">
            Cadastrar novo domínio de rastreamento
          </h2>
          <p className="text-xs text-[#8EA4C7] mt-0.5 font-medium">
            Informe o subdomínio ou domínio que será utilizado nos links rastreáveis (ex: track.seudominio.com).
          </p>
        </div>

        <form
          onSubmit={handleCreate}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <div className="relative flex-1">
            <Globe2 className="w-4 h-4 text-[#8EA4C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="track.seudominio.com"
              required
              className="w-full pl-10 pr-4 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            icon={Plus}
            disabled={submitting}
          >
            {submitting ? "Cadastrando..." : "Cadastrar domínio"}
          </Button>
        </form>

        <div className="p-3 rounded-xl bg-[#EDF4FE]/70 border border-[#3A76F0]/15 text-xs text-[#4A5D78] flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-[#3A76F0] flex-shrink-0 mt-0.5" />
          <span>
            Todo domínio recém-cadastrado inicia como{" "}
            <strong className="text-[#162846]">Aguardando DNS</strong>. A verificação automática de apontamento DNS e certificado SSL/HTTPS será executada apenas quando houver comprovação técnica.
          </span>
        </div>
      </div>

      {/* Lista de Domínios */}
      <div className="bg-white rounded-2xl border border-[#E4ECF6] shadow-card overflow-hidden">
        <div className="p-6 border-b border-[#E4ECF6] flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-[#162846]">
              Domínios cadastrados
            </h3>
            <p className="text-xs text-[#8EA4C7] mt-0.5 font-medium">
              Gerencie os domínios associados aos seus links de rastreamento.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#8EA4C7]">
            {domains.length} domínio(s)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm min-w-[700px]">
            <thead className="bg-[#F8FAFD] text-[#8EA4C7] uppercase font-bold text-[11px] tracking-wider border-b border-[#E4ECF6]">
              <tr>
                <th className="py-3.5 px-5">Domínio</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">DNS / SSL</th>
                <th className="py-3.5 px-4 text-center">Links</th>
                <th className="py-3.5 px-4">Cadastro</th>
                <th className="py-3.5 px-5 text-right">Ações</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F0F4FA] text-[#4A5D78]">
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-5"><div className="h-4 w-44 bg-[#EDF2F8] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-5 w-24 bg-[#EDF2F8] rounded-full" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-28 bg-[#EDF2F8] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-8 bg-[#EDF2F8] rounded mx-auto" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-20 bg-[#EDF2F8] rounded" /></td>
                    <td className="py-4 px-5"><div className="h-7 w-24 bg-[#EDF2F8] rounded ml-auto" /></td>
                  </tr>
                ))
              ) : domains.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-6 text-center">
                    <div className="flex flex-col items-center">
                      <div className="w-11 h-11 rounded-2xl bg-[#EDF4FE] text-[#3A76F0] flex items-center justify-center mb-3">
                        <Globe2 className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-bold text-[#162846]">
                        Nenhum domínio cadastrado
                      </p>
                      <p className="text-xs text-[#8EA4C7] mt-1 max-w-sm">
                        Cadastre um domínio acima para utilizá-lo na geração dos seus links rastreáveis.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                domains.map((dom) => {
                  const statusInfo = DOMAIN_STATUS_MAP[dom.status] || {
                    label: dom.status,
                    variant: "default",
                  };

                  return (
                    <tr
                      key={dom.id}
                      className="hover:bg-[#F4F7FC]/70 transition-colors font-medium"
                    >
                      <td className="py-4 px-5 font-bold text-[#162846]">
                        {dom.domain_name}
                      </td>
                      <td className="py-4 px-4">
                        <Badge variant={statusInfo.variant} dot size="sm">
                          {statusInfo.label}
                        </Badge>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2 text-[11px] font-semibold">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F4F7FC] text-[#8EA4C7]">
                            <Server className="w-3 h-3" />
                            {dom.dns_verified ? "DNS OK" : "DNS pendente"}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F4F7FC] text-[#8EA4C7]">
                            <Lock className="w-3 h-3" />
                            {dom.ssl_enabled ? "HTTPS OK" : "SSL pendente"}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center font-bold text-[#162846]">
                        {dom._count?.tracking_links ?? 0}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#8EA4C7] font-semibold">
                        {formatDate(dom.created_at)}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(dom)}
                            title="Editar domínio"
                            className="p-2 rounded-lg text-[#4A5D78] hover:text-[#3A76F0] hover:bg-[#EDF4FE] transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(dom)}
                            title={
                              dom.status === "INACTIVE"
                                ? "Reativar domínio"
                                : "Desativar domínio"
                            }
                            className="p-2 rounded-lg text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC] transition-colors"
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(dom)}
                            title="Excluir domínio"
                            className="p-2 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* Modal de Edição */}
      <Modal
        isOpen={Boolean(editingDomain)}
        onClose={() => setEditingDomain(null)}
        title="Editar domínio"
        subtitle="Alterar o domínio reinicia o status de verificação DNS/SSL."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#162846] mb-1.5">
              Nome do domínio
            </label>
            <input
              type="text"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm text-[#162846] bg-[#F4F7FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3A76F0]"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingDomain(null)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={savingEdit}
            >
              {savingEdit ? "Salvando..." : "Salvar alterações"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
