import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Utilitário para mesclar classes Tailwind condicionalmente
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/**
 * Formata valores numéricos para moeda (BRL ou USD) em formato pt-BR
 */
export function formatCurrency(value, currency = "USD") {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }

  const safeCurrency = String(currency || "USD").trim().toUpperCase() || "USD";
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: safeCurrency,
    }).format(Number(value));
  } catch {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "USD",
    }).format(Number(value));
  }
}

/**
 * Formata números inteiros com separadores de milhar no padrão brasileiro
 */
export function formatNumber(value) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("pt-BR").format(value);
}

/**
 * Formata percentuais com casas decimais no padrão brasileiro
 */
export function formatPercent(value, decimals = 2) {
  if (value === null || value === undefined) return "—";
  return `${Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}
