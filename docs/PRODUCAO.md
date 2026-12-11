# Guia de Produção, Segurança, Backup e Migração — Pandoratracking

## 1. Conexão Supabase e Migrations Prisma
- **`DATABASE_URL`**: utilize a URL do Transaction Pooler do Supabase (porta `6543` com `?pgbouncer=true`) para todas as rotas serverless.
- **`DIRECT_URL`**: utilize a conexão direta (porta `5432`) exclusivamente para o Prisma CLI (`npx prisma migrate deploy`).
- Sempre execute `npx prisma migrate deploy` antes de subir uma nova versão em produção.

## 2. Geração e Configuração de Chaves Criptográficas
Em produção (`NODE_ENV=production`), `ENCRYPTION_SECRET_KEY` e `IP_SALT` são obrigatórios e nunca devem usar valores padrão:
```bash
openssl rand -hex 32
```
- `ENCRYPTION_SECRET_KEY`: protege credenciais do Google Ads (Developer Token, Client Secret, Refresh Token) e Bot Token do Telegram em repouso com AES-256-GCM.
- `IP_SALT`: gera hashes irreversíveis (`ip_hash`) via HMAC-SHA256 para conformidade com LGPD/GDPR.

## 3. Autenticação Administrativa
- O acesso ao painel utiliza usuário único de administrador no **Supabase Auth** (`Authentication → Users`).
- O login passa por `POST /api/auth/login`, com:
  - Rate limit (5 tentativas falhas em 15 minutos por IP + e-mail).
  - Validação CSRF de `Origin`.
  - Cookies `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
  - Registro de sucesso, falha, bloqueio e logout na tabela `audit_logs`.

## 4. Implantação na Vercel
1. Conecte o repositório na Vercel.
2. Cadastre todas as variáveis listadas em `.env.example` nas **Environment Variables** (Production/Preview).
3. Defina `NEXT_PUBLIC_APP_URL` com o domínio público (`https://pandoratracking.vercel.app`).
4. Build Command: `npx prisma generate && npm run build`.
5. Todas as rotas de API são stateless/serverless (`export const dynamic = "force-dynamic"`), sem processos permanentes.

### URLs Externas para Configurar com o Domínio Provisório
- **Supabase Auth → URL Configuration:**
  - Site URL: `https://pandoratracking.vercel.app`
  - Redirect URLs: `https://pandoratracking.vercel.app/**`
- **Google Cloud Console (OAuth 2.0):**
  - Authorized redirect URI: `https://pandoratracking.vercel.app/api/google-ads/oauth/callback`
- **Script de Presell (`public/tracking.js`):**
  - `https://pandoratracking.vercel.app/tracking.js`
- **Feed CSV Agendado do Google Ads:**
  - `https://pandoratracking.vercel.app/api/google-ads/feed?uid=...&t=...`

## 5. Configuração das Integrações
- **Plataformas de Afiliados:** cadastre postbacks em `/postbacks` utilizando os slugs oficiais e configure a URL gerada na rede de afiliados com o token secreto.
- **Telegram:** crie o bot no `@BotFather`, obtenha o `chat_id` e valide em `/telegram` (métodos reais `getMe` e `sendMessage`).
- **Google Ads:** escolha entre API oficial (OAuth 2.0 + Developer Token + Conversion Action ID) ou **Importação Agendada via URL CSV** em `/google-ads`.

## 6. Backup e Recuperação
- **Backup lógico pelo painel:** em **Configurações → Auditoria & Backup**, exporte o arquivo JSON seguro (configurações, campanhas, links, postbacks sem segredos e investimentos) e os CSVs de campanhas/vendas.
- **Backup físico do banco (Supabase):** habilite os backups diários automáticos (ou Point-in-Time Recovery — PITR) no painel do Supabase. Em caso de restauração, recupere o snapshot no Supabase e valide a integridade com `npm run db:check`.

## 7. Privacidade, Retenção e GDPR/LGPD
- Configure os prazos de retenção (cliques, presells e logs) e opções de anonimização em **Configurações → Privacidade**.
- Execute a limpeza sob demanda no botão **Executar Limpeza Agora** (`POST /api/retention/cleanup`). Cliques com vendas vinculadas são preservados para manter a integridade da atribuição.
- **Responsabilidade do operador:** informe o uso de cookies/identificadores de visita na política de privacidade das páginas de presell monitoradas e respeite o sinal de consentimento quando aplicável.

## 8. Migração Futura para Hostinger VPS
A aplicação não depende de APIs proprietárias da Vercel:
1. Provisione uma VPS Ubuntu/Debian com Node.js 20+, Nginx (SSL via Certbot) e PostgreSQL (ou mantenha o Supabase).
2. Configure `.env` com `NODE_ENV=production` e `NEXT_PUBLIC_APP_URL`.
3. Execute:
   ```bash
   npm ci
   npx prisma generate
   npx prisma migrate deploy
   npm run build
   npm run start
   ```
4. Gerencie o processo com PM2 (`pm2 start npm --name pandoratracking -- start`) atrás do Nginx.
