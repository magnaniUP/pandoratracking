/**
 * Validação e regras de cadastro administrativo controlado (Single-Admin).
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignupInput({
  fullName,
  email,
  password,
  confirmPassword,
} = {}) {
  const cleanName = String(fullName || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");
  const rawConfirm = String(confirmPassword || "");

  if (cleanName.length < 3 || cleanName.length > 150) {
    return {
      valid: false,
      error: "Informe seu nome completo (mínimo de 3 caracteres).",
    };
  }

  if (!EMAIL_REGEX.test(cleanEmail)) {
    return {
      valid: false,
      error: "Informe um endereço de e-mail válido.",
    };
  }

  if (rawPassword.length < 8) {
    return {
      valid: false,
      error: "A senha deve ter pelo menos 8 caracteres.",
    };
  }

  if (!/[A-Za-z]/.test(rawPassword) || !/[0-9]/.test(rawPassword)) {
    return {
      valid: false,
      error: "A senha deve conter pelo menos uma letra e um número.",
    };
  }

  if (rawPassword !== rawConfirm) {
    return {
      valid: false,
      error: "A confirmação de senha não confere.",
    };
  }

  return {
    valid: true,
    data: {
      fullName: cleanName,
      email: cleanEmail,
      password: rawPassword,
    },
  };
}

/**
 * Verifica no banco se já existe algum administrador/usuário cadastrado.
 * Executado exclusivamente no backend.
 */
export async function hasExistingAdmin(dbClient) {
  try {
    const rows = await dbClient.$queryRaw`
      SELECT COUNT(*)::int AS cnt FROM auth.users
    `;
    const count = Number(rows?.[0]?.cnt || 0);
    return count > 0;
  } catch {
    const settingsCount = await dbClient.systemSetting.count();
    return settingsCount > 0;
  }
}

export async function isEmailAlreadyRegistered(dbClient, email) {
  try {
    const rows = await dbClient.$queryRaw`
      SELECT id FROM auth.users WHERE LOWER(email) = LOWER(${email}) LIMIT 1
    `;
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}
