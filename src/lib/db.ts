import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';

// one client across hot reloads in development
const g = globalThis as unknown as { prisma?: PrismaClient };
export const db = (g.prisma ??= new PrismaClient({
  // Prisma sends times in UTC without saying so; on a server set to Thai time they would be stored 7 hours off
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, options: '-c timezone=UTC' }),
}));
export type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;
