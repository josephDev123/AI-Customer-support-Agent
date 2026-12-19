import 'dotenv/config';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';

const orderSeeds = [
  {
    orderNumber: 'DEMO-ORDER-1001',
    description: 'Wireless keyboard and mouse bundle',
    amount: 48_500,
  },
  {
    orderNumber: 'DEMO-ORDER-1002',
    description: 'Ergonomic office chair',
    amount: 95_000,
  },
  {
    orderNumber: 'DEMO-ORDER-1003',
    description: 'USB-C docking station',
    amount: 28_500,
  },
  {
    orderNumber: 'DEMO-ORDER-1004',
    description: 'Adjustable monitor stand',
    amount: 17_800,
  },
  {
    orderNumber: 'DEMO-ORDER-1005',
    description: 'Noise-cancelling headset',
    amount: 122_500,
  },
] as const;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL must be set to seed orders.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    await prisma.$connect();
    const seedPassword = await new PasswordHasher().hash('seed-password');

    const seededOrderCount = await prisma.$transaction(
      async (transaction) => {
        const customer = await transaction.user.upsert({
          where: { email: 'orders.seed@example.com' },
          update: {},
          create: {
            email: 'orders.seed@example.com',
            firstName: 'Demo',
            lastName: 'Orders Customer',
            password: seedPassword,
          },
        });

        for (const { orderNumber, description, amount } of orderSeeds) {
          await transaction.order.upsert({
            where: { orderNumber },
            update: {
              customerId: customer.id,
              description,
              subtotal: amount,
              totalAmount: amount,
            },
            create: {
              customerId: customer.id,
              orderNumber,
              description,
              subtotal: amount,
              totalAmount: amount,
            },
          });
        }

        return orderSeeds.length;
      },
      {
        maxWait: 10_000,
        timeout: 30_000,
      },
    );

    console.info(`Seeded ${seededOrderCount} demo orders.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to seed orders:', error);
  process.exitCode = 1;
});
