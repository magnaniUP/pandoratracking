"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";

/**
 * Logotipo oficial do PandoraTracking.
 * Utiliza a identidade visual oficial fornecida pelo usuário.
 */
export default function Logo({ collapsed = false, className = "" }) {
  return (
    <Link
      href="/"
      className={`flex items-center group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3A76F0] rounded-xl transition-all ${className}`}
      aria-label="PandoraTracking - Página Inicial"
    >
      {collapsed ? (
        /* Modo Recolhido: Somente o Ícone Oficial (P com órbita e pin de rastreamento) */
        <div className="relative w-10 h-10 flex items-center justify-center group-hover:scale-105 transition-transform duration-200">
          <Image
            src="/pandora-icon.png"
            alt="PandoraTracking Ícone"
            width={40}
            height={40}
            priority
            className="w-9 h-auto object-contain drop-shadow-sm"
          />
        </div>
      ) : (
        /* Modo Expandido: Logotipo Completo Oficial */
        <div className="relative flex items-center py-1 group-hover:opacity-95 transition-opacity duration-200">
          <Image
            src="/pandora-logo.png"
            alt="PandoraTracking"
            width={180}
            height={51}
            priority
            className="h-10 w-auto object-contain"
          />
        </div>
      )}
    </Link>
  );
}
