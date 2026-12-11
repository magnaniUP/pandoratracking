"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Lock, Mail, LogIn, AlertCircle, ShieldCheck } from "lucide-react";
import Button from "@/components/ui/Button";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload?.error || "E-mail ou senha inválidos.");
      }

      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get("redirectTo");
      const safeTarget =
        redirectTo &&
        redirectTo.startsWith("/") &&
        !redirectTo.startsWith("//")
          ? redirectTo
          : "/";
      window.location.assign(safeTarget);
    } catch (err) {
      setError(err?.message || "Falha ao autenticar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E4ECF6] shadow-card overflow-hidden">
        <div className="bg-[#123B70] px-8 py-7 text-center flex flex-col items-center">
          <Image
            src="/pandora-logo.png"
            alt="Pandoratracking"
            width={180}
            height={51}
            priority
            className="h-10 w-auto object-contain mb-3"
          />
          <p className="text-xs font-medium text-[#EAF2FC]/90">
            Acesso Administrativo — Painel Pandoratracking
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-xs font-bold text-[#123B70]"
            >
              E-mail do Administrador
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8EA4C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@seudominio.com"
                className="w-full pl-10 pr-4 py-2.5 text-sm text-[#162846] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-bold text-[#123B70]"
            >
              Senha
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8EA4C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-password"
                type="password"
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 text-sm text-[#162846] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            icon={LogIn}
            disabled={loading}
            className="w-full justify-center"
          >
            {loading ? "Autenticando..." : "Entrar no Painel"}
          </Button>

          <div className="pt-1 text-center">
            <Link
              href="/signup"
              className="text-xs font-semibold text-[#1769C2] hover:text-[#123B70] hover:underline"
            >
              Ainda não tem uma conta? Criar conta
            </Link>
          </div>

          <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-[#8EA4C7]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1769C2]" />
            <span>Sessão protegida com cookies HttpOnly e limite de tentativas</span>
          </div>
        </form>
      </div>
    </div>
  );
}
