"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import Button from "@/components/ui/Button";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [checkingAvailability, setCheckingAvailability] = useState(true);
  const [signupAllowed, setSignupAllowed] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/signup", { cache: "no-store" })
      .then((res) => res.json())
      .then((payload) => {
        if (active && payload?.ok) {
          setSignupAllowed(Boolean(payload.signupAllowed));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingAvailability(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const validateClient = () => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 3) {
      return "Informe seu nome completo (mínimo de 3 caracteres).";
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return "Informe um endereço de e-mail válido.";
    }
    if (password.length < 8) {
      return "A senha deve ter pelo menos 8 caracteres.";
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return "A senha deve conter pelo menos uma letra e um número.";
    }
    if (password !== confirmPassword) {
      return "A confirmação de senha não confere.";
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const validationError = validateClient();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          confirmPassword,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        if (response.status === 403) {
          setSignupAllowed(false);
        }
        throw new Error(payload?.error || "Não foi possível concluir o cadastro.");
      }

      setSuccessMessage(
        payload.message ||
          "Conta administrativa criada com sucesso! Redirecionando..."
      );

      setTimeout(() => {
        if (payload.requiresEmailConfirmation) {
          window.location.assign("/login");
        } else {
          window.location.assign("/");
        }
      }, 1500);
    } catch (err) {
      setError(err?.message || "Falha ao criar conta. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E4ECF6] shadow-card overflow-hidden">
        {/* Topo com identidade visual */}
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
            Cadastro Administrativo — Painel Pandoratracking
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          {checkingAvailability ? (
            <div className="py-6 text-center text-xs font-medium text-[#8EA4C7]">
              Verificando disponibilidade de cadastro...
            </div>
          ) : !signupAllowed ? (
            <div className="space-y-4 text-center">
              <div className="p-4 rounded-2xl bg-[#EAF2FC] border border-[#54A3F7]/40 text-[#123B70] text-xs font-medium flex flex-col items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-[#1769C2]" />
                <p className="font-bold text-sm">Cadastro público encerrado</p>
                <p className="text-[#4A5D78]">
                  Já existe um administrador configurado para este painel. Novos cadastros públicos estão bloqueados por segurança.
                </p>
              </div>
              <Link
                href="/login"
                className="inline-flex items-center justify-center w-full py-2.5 px-4 rounded-xl bg-[#1769C2] hover:bg-[#123B70] text-white text-sm font-bold transition-colors"
              >
                Ir para o Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* Nome completo */}
              <div className="space-y-1.5">
                <label
                  htmlFor="signup-name"
                  className="block text-xs font-bold text-[#123B70]"
                >
                  Nome completo
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#8EA4C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="signup-name"
                    type="text"
                    required
                    minLength={3}
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Seu nome completo"
                    className="w-full pl-10 pr-4 py-2.5 text-sm text-[#162846] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
                  />
                </div>
              </div>

              {/* E-mail */}
              <div className="space-y-1.5">
                <label
                  htmlFor="signup-email"
                  className="block text-xs font-bold text-[#123B70]"
                >
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8EA4C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="signup-email"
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

              {/* Senha */}
              <div className="space-y-1.5">
                <label
                  htmlFor="signup-password"
                  className="block text-xs font-bold text-[#123B70]"
                >
                  Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8EA4C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres (letras e números)"
                    className="w-full pl-10 pr-10 py-2.5 text-sm text-[#162846] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8EA4C7] hover:text-[#1769C2]"
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Confirmar senha */}
              <div className="space-y-1.5">
                <label
                  htmlFor="signup-confirm-password"
                  className="block text-xs font-bold text-[#123B70]"
                >
                  Confirmar senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8EA4C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="signup-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    className="w-full pl-10 pr-10 py-2.5 text-sm text-[#162846] bg-[#F7F9FC] border border-[#E4ECF6] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1769C2]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8EA4C7] hover:text-[#1769C2]"
                    aria-label={
                      showConfirmPassword
                        ? "Ocultar confirmação de senha"
                        : "Mostrar confirmação de senha"
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                icon={UserPlus}
                disabled={loading || Boolean(successMessage)}
                className="w-full justify-center"
              >
                {loading ? "Criando conta..." : "Criar conta administrativa"}
              </Button>
            </form>
          )}

          <div className="pt-1 text-center">
            <Link
              href="/login"
              className="text-xs font-semibold text-[#1769C2] hover:text-[#123B70] hover:underline"
            >
              Já tem uma conta? Fazer login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
