import { PrismaClient } from "@prisma/client";

// Padrão singleton para evitar múltiplas instâncias do Prisma Client no Next.js Hot Reload
const globalForPrisma = global;

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

globalForPrisma.prisma = prisma;

export default prisma;
