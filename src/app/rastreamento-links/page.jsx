"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import MetricCard from "@/components/ui/MetricCard";
import Button from "@/components/ui/Button";
import DomainManager from "@/components/tracking/DomainManager";
import TrackingLinksManager from "@/components/tracking/TrackingLinksManager";
import { useToast } from "@/components/ui/Toast";
import { formatNumber } from "@/lib/utils";
import {
  Link2,
  Globe2,
  MousePointerClick,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

export default function DomíniosERastreamentoPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState("links");

  const [links, setLinks] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [domains, setDomains] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [campaignFilter, setCampaignFilter] = useState("TODAS");
  const [statusFilter, setStatusFilter] = useState("TODAS");

  const loadData = useCallback(async ({ showSuccessToast = false } = {}) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        search: searchTerm,
        campaign_id: campaignFilter,
        status: statusFilter,
      });
      const res = await fetch(`/api/tracking-links?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || "Erro ao carregar dados de rastreamento.");
      }

      setLinks(data.links || []);
      setCampaigns(data.campaigns || []);
      setDomains(data.domains || []);

      if (showSuccessToast) {
        showToast({
          title: "Dados atualizados",
          message: "Domínios e links sincronizados com o banco de dados.",
          type: "success",
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, campaignFilter, statusFilter, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const totalClicksOnLinks = links.reduce(
    (sum, item) => sum + (item._count?.clicks || 0),
    0
  );

  return (
    <AppLayout title="Domínios e Rastreamento">
      <div className="space-y-6 sm:space-y-8">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#162846] tracking-tight">
              Domínios e Rastreamento
            </h1>
            <p className="text-xs sm:text-sm text-[#8EA4C7] mt-1 font-medium">
              Gerencie seus domínios próprios, crie links rastreáveis e acompanhe os cliques capturados.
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

        {/* Erro de carregamento */}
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

        {/* Indicadores rápidos */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricCard
            loading={loading}
            title="Links cadastrados"
            value={formatNumber(links.length)}
            icon={Link2}
            description="Links gerados na sua conta"
          />
          <MetricCard
            loading={loading}
            title="Cliques nos links"
            value={formatNumber(totalClicksOnLinks)}
            icon={MousePointerClick}
            description="Total de cliques registrados via /t/"
          />
          <MetricCard
            loading={loading}
            title="Domínios cadastrados"
            value={formatNumber(domains.length)}
            icon={Globe2}
            description="Domínios próprios configurados"
          />
        </div>

        {/* Abas de Navegação do Módulo */}
        <div className="inline-flex items-center p-1.5 bg-white border border-[#E4ECF6] rounded-2xl shadow-card gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("links")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "links"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <Link2 className="w-4 h-4" />
            Links de Rastreamento
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("domains")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "domains"
                ? "bg-[#3A76F0] text-white shadow-button"
                : "text-[#4A5D78] hover:text-[#162846] hover:bg-[#F4F7FC]"
            }`}
          >
            <Globe2 className="w-4 h-4" />
            Domínios
          </button>
        </div>

        {/* Conteúdo da Aba Selecionada */}
        {activeTab === "links" ? (
          <TrackingLinksManager
            links={links}
            campaigns={campaigns}
            domains={domains}
            loading={loading}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            campaignFilter={campaignFilter}
            onCampaignFilterChange={setCampaignFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            onRefresh={() => loadData()}
          />
        ) : (
          <DomainManager
            domains={domains}
            loading={loading}
            onRefresh={() => loadData()}
          />
        )}
      </div>
    </AppLayout>
  );
}
