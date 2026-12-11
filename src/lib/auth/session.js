import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Camada de Autenticação (quem é o usuário) e Autorização (o que ele pode acessar).
 * Sempre valida o JWT da sessão diretamente com o servidor Supabase Auth via getUser().
 * Nunca confia em identificadores enviados pelo cliente.
 */
export async function getAuthenticatedUser() {
  const supabase = createSupabaseServerClient();

  if (!supabase) {
    return {
      authenticated: false,
      user: null,
      reason: "SUPABASE_AUTH_NOT_CONFIGURED",
    };
  }

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user || !user.id) {
      return {
        authenticated: false,
        user: null,
        reason: error?.message || "SESSION_INVALID_OR_EXPIRED",
      };
    }

    return {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email || null,
        role: user.role || "authenticated",
      },
      reason: null,
    };
  } catch {
    return {
      authenticated: false,
      user: null,
      reason: "AUTH_VERIFICATION_FAILED",
    };
  }
}

/**
 * Verifica autorização de propriedade de recurso (separação entre autenticação e autorização).
 */
export function assertResourceOwnership(authenticatedUserId, resourceUserId) {
  if (!authenticatedUserId) {
    const err = new Error("Usuário não autenticado.");
    err.statusCode = 401;
    throw err;
  }

  if (!resourceUserId || resourceUserId !== authenticatedUserId) {
    const err = new Error("Acesso negado ao recurso solicitado.");
    err.statusCode = 403;
    throw err;
  }
}
