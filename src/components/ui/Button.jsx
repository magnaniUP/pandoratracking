"use client";

import React from "react";
import { cn } from "@/lib/utils";

/**
 * Componente de Botão com o estilo vibrante moderno da imagem de referência.
 */
export default function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  disabled = false,
  onClick,
  type = "button",
  icon: Icon,
  iconPosition = "left",
  ...props
}) {
  const baseStyles =
    "inline-flex items-center justify-center font-semibold transition-all duration-200 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]";

  const variants = {
    // Azul vibrante moderno idêntico ao "CREATE CONTACT +" da referência
    primary:
      "bg-[#3A76F0] hover:bg-[#2A63D8] text-white shadow-button hover:shadow-buttonHover focus-visible:ring-[#3A76F0]",
    dark:
      "bg-[#1E355B] hover:bg-[#162846] text-white shadow-sm focus-visible:ring-[#1E355B]",
    secondary:
      "bg-[#EDF4FE] hover:bg-[#DDEAFC] text-[#3A76F0] focus-visible:ring-[#3A76F0]",
    outline:
      "border border-[#E4ECF6] bg-white text-[#162846] hover:bg-[#F4F7FC] hover:border-[#CBD8EB] focus-visible:ring-[#3A76F0] shadow-card",
    ghost:
      "text-[#4A5D78] hover:bg-[#EDF4FE] hover:text-[#3A76F0] focus-visible:ring-[#3A76F0]",
    danger:
      "bg-rose-500 hover:bg-rose-600 text-white shadow-sm focus-visible:ring-rose-500",
  };

  const sizes = {
    sm: "text-xs px-3.5 py-1.5 gap-1.5 h-8",
    md: "text-xs sm:text-sm px-4.5 py-2.5 gap-2 h-10",
    lg: "text-sm sm:text-base px-6 py-3 gap-2.5 h-12 font-bold",
    icon: "h-10 w-10 p-0",
    iconSm: "h-8 w-8 p-0",
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      {...props}
    >
      {Icon && iconPosition === "left" && (
        <Icon className={size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} />
      )}
      {children}
      {Icon && iconPosition === "right" && (
        <Icon className={size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} />
      )}
    </button>
  );
}
