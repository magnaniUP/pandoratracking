#!/usr/bin/env node

/**
 * Script de Limpeza Completa de Dados — PandoraTracking
 * Remove todos os dados operacionais e de teste (mantendo apenas o login no Supabase Auth
 * e o catálogo de AffiliatePlatform).
 */

const { PrismaClient } = require("@prisma/client");

async function clearAllData() {
  const prisma = new PrismaClient();
  console.log("\nIniciando limpeza completa dos dados operacionais...\n");

  try {
    const results = await prisma.$transaction([
      prisma.saleStatusHistory.deleteMany({}),
      prisma.postbackLog.deleteMany({}),
      prisma.conversionLog.deleteMany({}),
      prisma.notificationLog.deleteMany({}),
      prisma.sale.deleteMany({}),
      prisma.postback.deleteMany({}),
      prisma.presellEvent.deleteMany({}),
      prisma.click.deleteMany({}),
      prisma.adInvestment.deleteMany({}),
      prisma.trackingLink.deleteMany({}),
      prisma.campaign.deleteMany({}),
      prisma.domain.deleteMany({}),
      prisma.googleConnection.deleteMany({}),
      prisma.telegramConnection.deleteMany({}),
      prisma.systemSetting.deleteMany({}),
      prisma.auditLog.deleteMany({}),
    ]);

    const labels = [
      "sale_status_history",
      "postback_logs",
      "conversion_logs",
      "notification_logs",
      "sales",
      "postbacks",
      "presell_events",
      "clicks",
      "ad_investments",
      "tracking_links",
      "campaigns",
      "domains",
      "google_connections",
      "telegram_connections",
      "system_settings",
      "audit_logs",
    ];

    labels.forEach((label, idx) => {
      console.log(`  • ${label}: ${results[idx].count} registro(s) removido(s)`);
    });

    console.log("\n✅ Limpeza concluída com sucesso!\n");
  } catch (error) {
    console.error("\n❌ Erro ao limpar dados:", error?.message || error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

clearAllData();
