const crypto = require("crypto");

/**
 * Utilitários de Criptografia e Proteção de Dados Sensíveis (AES-256-GCM e SHA-256)
 * Utilizados para credenciais de integrações (Telegram, Google Ads) e conformidade LGPD/GDPR.
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;

function getEncryptionKey() {
  const secret = process.env.ENCRYPTION_SECRET_KEY;
  if (!secret || secret.trim().length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "ENCRYPTION_SECRET_KEY não configurada ou muito curta para ambiente de produção."
      );
    }
    return crypto
      .createHash("sha256")
      .update("pandoratracking_secret_key_dev_mode_32b!")
      .digest();
  }
  return crypto.createHash("sha256").update(secret.trim()).digest();
}

function encrypt(text) {
  if (!text) return null;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(String(text), "utf8", "hex");
  encrypted += cipher.final("hex");

  const authTag = cipher.getAuthTag().toString("hex");
  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

function decrypt(encryptedData) {
  if (!encryptedData) return null;

  const parts = String(encryptedData).split(":");
  if (parts.length !== 3) {
    throw new Error("Formato inválido de dados criptografados.");
  }

  const [ivHex, authTagHex, encryptedText] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedText, "hex", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
}

function hashIp(ipAddress) {
  if (!ipAddress) return null;
  const salt = process.env.IP_SALT;
  if (!salt && process.env.NODE_ENV === "production") {
    console.warn("[Crypto] IP_SALT não configurado em produção; usando fallback.");
  }
  const effectiveSalt =
    salt ||
    process.env.ENCRYPTION_SECRET_KEY ||
    "pandoratracking_salt_for_ip_hashing_dev!";
  return crypto
    .createHmac("sha256", effectiveSalt)
    .update(String(ipAddress).trim())
    .digest("hex");
}

function redactSecrets(input) {
  if (!input) return "";
  return String(input)
    .replace(/(bearer\s+)[a-z0-9\-._~+/]+=*/gi, "$1[REDACTED]")
    .replace(/(token|secret|password|refresh_token|client_secret|developer_token)=([^&\s]+)/gi, "$1=[REDACTED]");
}

module.exports = {
  encrypt,
  decrypt,
  hashIp,
  redactSecrets,
};
