-- CreateTable
CREATE TABLE "campaigns" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "affiliate_platform_id" VARCHAR(36),
    "traffic_source" VARCHAR(100) NOT NULL,
    "destination_url" TEXT NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tracking_links" (
    "id" TEXT NOT NULL,
    "campaign_id" VARCHAR(36) NOT NULL,
    "original_url" TEXT NOT NULL,
    "tracking_url" TEXT NOT NULL,
    "tracking_code" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tracking_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clicks" (
    "id" TEXT NOT NULL,
    "campaign_id" VARCHAR(36) NOT NULL,
    "tracking_link_id" VARCHAR(36),
    "click_id" VARCHAR(100) NOT NULL,
    "gclid" VARCHAR(255),
    "fbclid" VARCHAR(255),
    "utm_source" VARCHAR(100),
    "utm_medium" VARCHAR(100),
    "utm_campaign" VARCHAR(100),
    "utm_content" VARCHAR(100),
    "utm_term" VARCHAR(100),
    "visitor_id" VARCHAR(100),
    "ip_hash" VARCHAR(128),
    "user_agent" TEXT,
    "referrer" TEXT,
    "clicked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clicks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "presell_events" (
    "id" TEXT NOT NULL,
    "campaign_id" VARCHAR(36) NOT NULL,
    "click_id" VARCHAR(100),
    "visitor_id" VARCHAR(100),
    "event_type" VARCHAR(50) NOT NULL,
    "time_on_page" INTEGER,
    "scroll_percentage" INTEGER,
    "event_data" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "presell_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "affiliate_platforms" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "status" VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "affiliate_platforms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "postbacks" (
    "id" TEXT NOT NULL,
    "campaign_id" VARCHAR(36),
    "affiliate_platform_id" VARCHAR(36) NOT NULL,
    "postback_url" TEXT NOT NULL,
    "configuration" TEXT,
    "status" VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "postbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales" (
    "id" TEXT NOT NULL,
    "campaign_id" VARCHAR(36) NOT NULL,
    "click_id" VARCHAR(100),
    "affiliate_platform_id" VARCHAR(36) NOT NULL,
    "transaction_id" VARCHAR(150) NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "sale_amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "sale_status" VARCHAR(50) NOT NULL DEFAULT 'APPROVED',
    "sale_date" TIMESTAMP(3) NOT NULL,
    "raw_payload" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "google_connections" (
    "id" TEXT NOT NULL,
    "customer_id" VARCHAR(100),
    "conversion_action_id" VARCHAR(100),
    "connection_status" VARCHAR(50) NOT NULL DEFAULT 'DISCONNECTED',
    "encrypted_credentials" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "google_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "telegram_connections" (
    "id" TEXT NOT NULL,
    "bot_token_encrypted" TEXT,
    "chat_id" VARCHAR(100),
    "connection_status" VARCHAR(50) NOT NULL DEFAULT 'DISCONNECTED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "telegram_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversion_logs" (
    "id" TEXT NOT NULL,
    "sale_id" VARCHAR(36) NOT NULL,
    "conversion_status" VARCHAR(50) NOT NULL,
    "response_message" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_attempt_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversion_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_logs" (
    "id" TEXT NOT NULL,
    "sale_id" VARCHAR(36) NOT NULL,
    "notification_status" VARCHAR(50) NOT NULL,
    "response_message" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "campaigns_affiliate_platform_id_idx" ON "campaigns"("affiliate_platform_id");

-- CreateIndex
CREATE INDEX "campaigns_status_idx" ON "campaigns"("status");

-- CreateIndex
CREATE INDEX "campaigns_created_at_idx" ON "campaigns"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "tracking_links_tracking_code_key" ON "tracking_links"("tracking_code");

-- CreateIndex
CREATE INDEX "tracking_links_campaign_id_idx" ON "tracking_links"("campaign_id");

-- CreateIndex
CREATE INDEX "tracking_links_tracking_code_idx" ON "tracking_links"("tracking_code");

-- CreateIndex
CREATE INDEX "tracking_links_created_at_idx" ON "tracking_links"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "clicks_click_id_key" ON "clicks"("click_id");

-- CreateIndex
CREATE INDEX "clicks_campaign_id_idx" ON "clicks"("campaign_id");

-- CreateIndex
CREATE INDEX "clicks_click_id_idx" ON "clicks"("click_id");

-- CreateIndex
CREATE INDEX "clicks_visitor_id_idx" ON "clicks"("visitor_id");

-- CreateIndex
CREATE INDEX "clicks_gclid_idx" ON "clicks"("gclid");

-- CreateIndex
CREATE INDEX "clicks_clicked_at_idx" ON "clicks"("clicked_at");

-- CreateIndex
CREATE INDEX "clicks_utm_source_idx" ON "clicks"("utm_source");

-- CreateIndex
CREATE INDEX "presell_events_campaign_id_idx" ON "presell_events"("campaign_id");

-- CreateIndex
CREATE INDEX "presell_events_click_id_idx" ON "presell_events"("click_id");

-- CreateIndex
CREATE INDEX "presell_events_visitor_id_idx" ON "presell_events"("visitor_id");

-- CreateIndex
CREATE INDEX "presell_events_event_type_idx" ON "presell_events"("event_type");

-- CreateIndex
CREATE INDEX "presell_events_created_at_idx" ON "presell_events"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "affiliate_platforms_slug_key" ON "affiliate_platforms"("slug");

-- CreateIndex
CREATE INDEX "affiliate_platforms_slug_idx" ON "affiliate_platforms"("slug");

-- CreateIndex
CREATE INDEX "affiliate_platforms_status_idx" ON "affiliate_platforms"("status");

-- CreateIndex
CREATE INDEX "postbacks_campaign_id_idx" ON "postbacks"("campaign_id");

-- CreateIndex
CREATE INDEX "postbacks_affiliate_platform_id_idx" ON "postbacks"("affiliate_platform_id");

-- CreateIndex
CREATE INDEX "postbacks_status_idx" ON "postbacks"("status");

-- CreateIndex
CREATE INDEX "sales_campaign_id_idx" ON "sales"("campaign_id");

-- CreateIndex
CREATE INDEX "sales_click_id_idx" ON "sales"("click_id");

-- CreateIndex
CREATE INDEX "sales_affiliate_platform_id_idx" ON "sales"("affiliate_platform_id");

-- CreateIndex
CREATE INDEX "sales_transaction_id_idx" ON "sales"("transaction_id");

-- CreateIndex
CREATE INDEX "sales_sale_date_idx" ON "sales"("sale_date");

-- CreateIndex
CREATE INDEX "sales_created_at_idx" ON "sales"("created_at");

-- CreateIndex
CREATE INDEX "sales_sale_status_idx" ON "sales"("sale_status");

-- CreateIndex
CREATE UNIQUE INDEX "sales_affiliate_platform_id_transaction_id_key" ON "sales"("affiliate_platform_id", "transaction_id");

-- CreateIndex
CREATE INDEX "conversion_logs_sale_id_idx" ON "conversion_logs"("sale_id");

-- CreateIndex
CREATE INDEX "conversion_logs_conversion_status_idx" ON "conversion_logs"("conversion_status");

-- CreateIndex
CREATE INDEX "conversion_logs_created_at_idx" ON "conversion_logs"("created_at");

-- CreateIndex
CREATE INDEX "notification_logs_sale_id_idx" ON "notification_logs"("sale_id");

-- CreateIndex
CREATE INDEX "notification_logs_notification_status_idx" ON "notification_logs"("notification_status");

-- CreateIndex
CREATE INDEX "notification_logs_created_at_idx" ON "notification_logs"("created_at");

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_affiliate_platform_id_fkey" FOREIGN KEY ("affiliate_platform_id") REFERENCES "affiliate_platforms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tracking_links" ADD CONSTRAINT "tracking_links_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clicks" ADD CONSTRAINT "clicks_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clicks" ADD CONSTRAINT "clicks_tracking_link_id_fkey" FOREIGN KEY ("tracking_link_id") REFERENCES "tracking_links"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presell_events" ADD CONSTRAINT "presell_events_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presell_events" ADD CONSTRAINT "presell_events_click_id_fkey" FOREIGN KEY ("click_id") REFERENCES "clicks"("click_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "postbacks" ADD CONSTRAINT "postbacks_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "postbacks" ADD CONSTRAINT "postbacks_affiliate_platform_id_fkey" FOREIGN KEY ("affiliate_platform_id") REFERENCES "affiliate_platforms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_click_id_fkey" FOREIGN KEY ("click_id") REFERENCES "clicks"("click_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_affiliate_platform_id_fkey" FOREIGN KEY ("affiliate_platform_id") REFERENCES "affiliate_platforms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversion_logs" ADD CONSTRAINT "conversion_logs_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_logs" ADD CONSTRAINT "notification_logs_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

