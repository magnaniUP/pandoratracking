import {
  LayoutDashboard,
  Globe2,
  FileCode2,
  Radio,
  Send,
  TrendingUp,
  Settings,
  Layers,
  Wallet,
  BarChart3,
  Award,
  Activity,
  FileSpreadsheet,
  Users,
  Sparkles,
} from "lucide-react";

/**
 * Grupos organizados de navegação da Sidebar do TrackFlow.
 * Preserva as rotas existentes do projeto.
 */
export const SIDEBAR_GROUPS = [
  {
    id: "principal",
    label: "Principal",
    items: [
      {
        label: "Dashboard",
        href: "/",
        icon: LayoutDashboard,
        description: "Visão geral de campanhas, cliques e conversões",
      },
      {
        label: "Investimentos",
        href: "/investimentos",
        icon: Wallet,
        description: "Lançamento manual e controle de custos de anúncios",
      },
    ],
  },
  {
    id: "analise",
    label: "Análise e Relatórios",
    items: [
      {
        label: "Desempenho de Campanhas",
        href: "/desempenho-campanhas",
        icon: BarChart3,
        description: "ROI, ROAS, CPA e lucro por campanha",
      },
      {
        label: "Visitantes",
        href: "/visitantes",
        icon: Users,
        description: "IP, país, plataforma, clique, comissão e detecção de bot",
      },
      {
        label: "Análise de Plataformas",
        href: "/analise-plataformas",
        icon: Award,
        description: "Comparativo de aprovação, comissões e produtos",
      },
      {
        label: "Análise de Presells",
        href: "/analise-presells",
        icon: Activity,
        description: "Permanência, rolagem e cliques em CTA",
      },
      {
        label: "Relatórios CSV",
        href: "/relatorios",
        icon: FileSpreadsheet,
        description: "Relatórios filtrados e exportação CSV",
      },
    ],
  },
  {
    id: "rastreamento",
    label: "Rastreamento",
    items: [
      {
        label: "Campanhas",
        href: "/campanhas",
        icon: Layers,
        description: "Cadastro e gerenciamento de campanhas de tráfego",
      },
      {
        label: "Domínios e Rastreamento",
        href: "/rastreamento-links",
        icon: Globe2,
        description: "Gerenciamento de domínios e links de rastreamento",
      },
      {
        label: "Presell Tracking",
        href: "/rastreamento-presell",
        icon: FileCode2,
        description: "Monitoramento de páginas de presell e engajamento",
      },
      {
        label: "Postbacks",
        href: "/postbacks",
        icon: Radio,
        description: "Recebimento de conversões via postback S2S",
      },
    ],
  },
  {
    id: "integracoes",
    label: "Integrações",
    items: [
      {
        label: "Telegram",
        href: "/telegram",
        icon: Send,
        description: "Alertas e notificações em tempo real no Telegram",
      },
      {
        label: "Google Ads",
        href: "/google-ads",
        icon: TrendingUp,
        description: "Envio de conversões offline via GCLID",
      },
      {
        label: "Títulos, descrições e sitelinks",
        href: "/titulos-descricoes-sitelinks",
        icon: Sparkles,
        description: "Gerador de anúncios de Google Ads com IA",
      },
    ],
  },
  {
    id: "sistema",
    label: "Sistema",
    items: [
      {
        label: "Configurações",
        href: "/configuracoes",
        icon: Settings,
        description: "Preferências gerais da conta e plataforma",
      },
    ],
  },
];

/**
 * Lista linear de itens da sidebar para utilitários e busca rápida.
 */
export const MENU_ITEMS = SIDEBAR_GROUPS.flatMap((group) =>
  group.items.map((item) => ({
    ...item,
    group: group.label,
  }))
);

/**
 * Metadados completos das rotas (incluindo rotas auxiliares preservadas como /campanhas)
 * para geração dinâmica de breadcrumb e título no Header.
 */
export const ROUTE_META = {
  "/": {
    title: "Dashboard",
    group: "Principal",
    breadcrumb: ["TrackFlow", "Principal", "Dashboard"],
  },
  "/rastreamento-links": {
    title: "Domínios e Rastreamento",
    group: "Rastreamento",
    breadcrumb: ["TrackFlow", "Rastreamento", "Domínios e Rastreamento"],
  },
  "/rastreamento-presell": {
    title: "Presell Tracking",
    group: "Rastreamento",
    breadcrumb: ["TrackFlow", "Rastreamento", "Presell Tracking"],
  },
  "/postbacks": {
    title: "Postbacks",
    group: "Rastreamento",
    breadcrumb: ["TrackFlow", "Rastreamento", "Postbacks"],
  },
  "/telegram": {
    title: "Telegram",
    group: "Integrações",
    breadcrumb: ["TrackFlow", "Integrações", "Telegram"],
  },
  "/google-ads": {
    title: "Google Ads",
    group: "Integrações",
    breadcrumb: ["TrackFlow", "Integrações", "Google Ads"],
  },
  "/titulos-descricoes-sitelinks": {
    title: "Títulos, descrições e sitelinks",
    group: "Integrações",
    breadcrumb: ["TrackFlow", "Integrações", "Títulos, descrições e sitelinks"],
  },
  "/configuracoes": {
    title: "Configurações",
    group: "Sistema",
    breadcrumb: ["TrackFlow", "Sistema", "Configurações"],
  },
  "/campanhas": {
    title: "Campanhas",
    group: "Rastreamento",
    icon: Layers,
    breadcrumb: ["TrackFlow", "Rastreamento", "Campanhas"],
  },
  "/investimentos": {
    title: "Investimentos em Anúncios",
    group: "Principal",
    breadcrumb: ["TrackFlow", "Principal", "Investimentos"],
  },
  "/desempenho-campanhas": {
    title: "Desempenho de Campanhas",
    group: "Análise e Relatórios",
    breadcrumb: ["TrackFlow", "Análise e Relatórios", "Desempenho de Campanhas"],
  },
  "/analise-plataformas": {
    title: "Análise de Plataformas",
    group: "Análise e Relatórios",
    breadcrumb: ["TrackFlow", "Análise e Relatórios", "Análise de Plataformas"],
  },
  "/analise-presells": {
    title: "Análise de Presells",
    group: "Análise e Relatórios",
    breadcrumb: ["TrackFlow", "Análise e Relatórios", "Análise de Presells"],
  },
  "/relatorios": {
    title: "Relatórios e Exportação",
    group: "Análise e Relatórios",
    breadcrumb: ["TrackFlow", "Análise e Relatórios", "Relatórios"],
  },
  "/visitantes": {
    title: "Visitantes",
    group: "Análise e Relatórios",
    breadcrumb: ["TrackFlow", "Análise e Relatórios", "Visitantes"],
  },
};

/**
 * Retorna os metadados da rota atual com fallback seguro.
 */
export function getRouteMeta(pathname, fallbackTitle) {
  if (!pathname) {
    return {
      title: fallbackTitle || "Dashboard",
      group: "Principal",
      breadcrumb: ["TrackFlow", fallbackTitle || "Dashboard"],
    };
  }

  if (ROUTE_META[pathname]) {
    return ROUTE_META[pathname];
  }

  const matchedKey = Object.keys(ROUTE_META).find(
    (key) => key !== "/" && pathname.startsWith(key)
  );

  if (matchedKey) {
    return ROUTE_META[matchedKey];
  }

  const title = fallbackTitle || "Painel";
  return {
    title,
    group: "Painel",
    breadcrumb: ["TrackFlow", title],
  };
}
