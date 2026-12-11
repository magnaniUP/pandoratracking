# Pandoratracking

Sistema de rastreamento de campanhas, links, comportamento em presells, postbacks de plataformas de afiliados, notificações no Telegram, conversões offline no Google Ads, análise de desempenho e relatórios.

## Stack Tecnológica
- **Framework:** Next.js 14 (App Router, JavaScript)
- **ORM e Banco:** Prisma + Supabase PostgreSQL
- **Autenticação:** Supabase Auth com validação server-side, cookies `HttpOnly`, proteção CSRF e rate limiting no login
- **Gráficos:** Recharts
- **Estilização:** Tailwind CSS

---

## Instalação Local

1. Clone o repositório e instale as dependências:
   ```bash
   npm install
   ```
2. Copie o arquivo de exemplo e preencha as variáveis de ambiente:
   ```bash
   cp .env.example .env
   ```
3. Gere as chaves criptográficas obrigatórias:
   ```bash
   openssl rand -hex 32   # para ENCRYPTION_SECRET_KEY
   openssl rand -hex 32   # para IP_SALT
   ```
4. Gere o Prisma Client e aplique as migrations no banco:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```
5. Inicie em desenvolvimento:
   ```bash
   npm run dev
   ```

Para o guia completo de **produção na Vercel**, **backup e recuperação no Supabase**, **privacidade LGPD/GDPR**, **configuração das integrações** e **migração futura para Hostinger VPS**, consulte [docs/PRODUCAO.md](docs/PRODUCAO.md).
