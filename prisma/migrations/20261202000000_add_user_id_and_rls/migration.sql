-- Migration: Multi-tenancy (user_id) e Row Level Security (RLS)
-- Não destrutiva: preserva todos os registros existentes (user_id inicialmente nullable).

-- 1. Adição de coluna user_id (UUID correspondente a auth.users.id do Supabase)
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "user_id" UUID;
ALTER TABLE "tracking_links" ADD COLUMN IF NOT EXISTS "user_id" UUID;
ALTER TABLE "clicks" ADD COLUMN IF NOT EXISTS "user_id" UUID;
ALTER TABLE "presell_events" ADD COLUMN IF NOT EXISTS "user_id" UUID;
ALTER TABLE "postbacks" ADD COLUMN IF NOT EXISTS "user_id" UUID;
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "user_id" UUID;
ALTER TABLE "google_connections" ADD COLUMN IF NOT EXISTS "user_id" UUID;
ALTER TABLE "telegram_connections" ADD COLUMN IF NOT EXISTS "user_id" UUID;
ALTER TABLE "conversion_logs" ADD COLUMN IF NOT EXISTS "user_id" UUID;
ALTER TABLE "notification_logs" ADD COLUMN IF NOT EXISTS "user_id" UUID;

-- 2. Índices para isolamento eficiente e consultas analíticas do Dashboard
CREATE INDEX IF NOT EXISTS "campaigns_user_id_idx" ON "campaigns"("user_id");
CREATE INDEX IF NOT EXISTS "campaigns_user_id_created_at_idx" ON "campaigns"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "tracking_links_user_id_idx" ON "tracking_links"("user_id");
CREATE INDEX IF NOT EXISTS "clicks_user_id_idx" ON "clicks"("user_id");
CREATE INDEX IF NOT EXISTS "clicks_user_id_clicked_at_idx" ON "clicks"("user_id", "clicked_at");
CREATE INDEX IF NOT EXISTS "presell_events_user_id_idx" ON "presell_events"("user_id");
CREATE INDEX IF NOT EXISTS "presell_events_user_id_created_at_idx" ON "presell_events"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "postbacks_user_id_idx" ON "postbacks"("user_id");
CREATE INDEX IF NOT EXISTS "sales_user_id_idx" ON "sales"("user_id");
CREATE INDEX IF NOT EXISTS "sales_user_id_sale_date_idx" ON "sales"("user_id", "sale_date");
CREATE INDEX IF NOT EXISTS "google_connections_user_id_idx" ON "google_connections"("user_id");
CREATE INDEX IF NOT EXISTS "telegram_connections_user_id_idx" ON "telegram_connections"("user_id");
CREATE INDEX IF NOT EXISTS "conversion_logs_user_id_idx" ON "conversion_logs"("user_id");
CREATE INDEX IF NOT EXISTS "notification_logs_user_id_idx" ON "notification_logs"("user_id");

-- 3. Habilitar Row Level Security (RLS) em todas as tabelas do schema public
ALTER TABLE "campaigns" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tracking_links" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clicks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "presell_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "affiliate_platforms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "postbacks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sales" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "google_connections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "telegram_connections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "conversion_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_logs" ENABLE ROW LEVEL SECURITY;

-- 4. Políticas RLS: cada usuário autenticado acessa exclusivamente seus próprios registros
DO $$
DECLARE
  tbl text;
  user_tables text[] := ARRAY[
    'campaigns',
    'tracking_links',
    'clicks',
    'presell_events',
    'postbacks',
    'sales',
    'google_connections',
    'telegram_connections',
    'conversion_logs',
    'notification_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY user_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "tenant_select_own" ON %I;', tbl);
    EXECUTE format('CREATE POLICY "tenant_select_own" ON %I FOR SELECT TO authenticated USING (auth.uid() = user_id);', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "tenant_insert_own" ON %I;', tbl);
    EXECUTE format('CREATE POLICY "tenant_insert_own" ON %I FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "tenant_update_own" ON %I;', tbl);
    EXECUTE format('CREATE POLICY "tenant_update_own" ON %I FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "tenant_delete_own" ON %I;', tbl);
    EXECUTE format('CREATE POLICY "tenant_delete_own" ON %I FOR DELETE TO authenticated USING (auth.uid() = user_id);', tbl);
  END LOOP;
END $$;

-- 5. Catálogo global affiliate_platforms: apenas leitura para usuários autenticados
DROP POLICY IF EXISTS "platforms_read_authenticated" ON "affiliate_platforms";
CREATE POLICY "platforms_read_authenticated"
  ON "affiliate_platforms"
  FOR SELECT
  TO authenticated
  USING (true);
