import 'dotenv/config';
import { afterAll, beforeAll, describe, it } from '@jest/globals';
import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { PrismaAuthenticationStore } from './auth.store.js';

const MAX_PENDING = 3;

class TestPrismaAuthenticationStore extends PrismaAuthenticationStore {
  protected override readonly maxPending = MAX_PENDING;
}

const runDbTests = process.env.RUN_DB_TESTS === '1';

const suite = runDbTests ? describe : describe.skip;

suite('PrismaAuthenticationStore (contract)', () => {
  let prisma: PrismaClient;
  let store: TestPrismaAuthenticationStore;

  beforeAll(async () => {
    const adapter = new PrismaPg({
      connectionString: process.env.DATABASE_URL!,
    });
    prisma = new PrismaClient({ adapter });
    await prisma.$connect();

    const stubStorage = {
      registerSource: () => {},
    } as unknown as AuthenticationStorage;

    store = new TestPrismaAuthenticationStore(
      prisma as unknown as PrismaService,
      stubStorage,
    );
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const cases = authenticationStoreContract(
    async () => {
      await Promise.all([
        prisma.magicLink.deleteMany(),
        prisma.oidcLogin.deleteMany(),
        prisma.emailToken.deleteMany(),
      ]);
      return {
        sessions: store,
        refreshTokens: store,
        mfa: store,
        magicLinks: store,
        oidcStates: store,
        emailTokens: store,
      };
    },
    {
      contracts: [
        'sessions',
        'refreshTokens',
        'mfa',
        'magicLinks',
        'oidcStates',
        'emailTokens',
      ],
      concurrent: true,
      maxPending: MAX_PENDING,
    },
  );

  for (const testCase of cases) {
    it(testCase.name, () => testCase.run());
  }
});
