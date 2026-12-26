import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
  type MagicLinkRecord,
  type MagicLinkStore,
  type MfaStore,
  type OidcStateStore,
  type OidcTransaction,
  type RefreshTokenRecord,
  type RefreshTokenStore,
  type SessionRecord,
  type SessionStore,
  type TotpRecord,
} from '@nestjs/authentication';
import {
  EmailTokenPurpose as PrismaEmailTokenPurpose,
  Prisma,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

type PendingTable = 'magicLink' | 'oidcLogin' | 'emailToken';

/**
 * Keeps sessions, refresh tokens, authenticators and pending links in
 * PostgreSQL, through Prisma. Every method that decides whether something
 * works once is a single conditional statement, so the guarantees hold with
 * any number of API instances.
 */
@Injectable()
export class PrismaAuthenticationStore
  implements
    SessionStore,
    RefreshTokenStore,
    MfaStore,
    MagicLinkStore,
    OidcStateStore,
    EmailTokenStore
{
  /** Pending links and logins kept per table: anyone can create them. */
  protected readonly maxPending: number = 100_000;

  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({
      sessions: this,
      refreshTokens: this,
      mfa: this,
      magicLinks: this,
      oidcStates: this,
      emailTokens: this,
    });
  }

  // Sessions

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.prisma.session.findUnique({ where: { id } });
    return row ? toSessionRecord(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    await this.prisma.session.create({
      data: {
        id: record.id,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        lastActiveAt: record.lastActiveAt,
        ...(record.mfa !== undefined && { mfa: record.mfa }),
        ...(record.metadata !== undefined && {
          metadata: record.metadata as Prisma.InputJsonValue,
        }),
      },
    });
    await this.prisma.session.deleteMany({
      where: { expiresAt: { lte: record.createdAt } },
    });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // Conditional: a session deleted by a sign-out stays deleted.
    await this.prisma.session.updateMany({
      where: { id, lastActiveAt: { lt: lastActiveAt } },
      data: { lastActiveAt },
    });
  }

  // Whether this call deleted it: of two rotations of a session, or a rotation and a sign-out, one wins.
  async deleteSession(id: string): Promise<boolean> {
    const { count } = await this.prisma.session.deleteMany({ where: { id } });
    return count > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.prisma.session.findMany({ where: { userId } });
    return rows.map(toSessionRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId } });
  }

  // Refresh tokens

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { id },
      omit: { revoked: true },
    });
    if (!row) {
      return undefined;
    }
    return withoutNulls({
      ...row,
      claims: row.claims as Record<string, unknown> | null,
    });
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.prisma.refreshToken.create({
      data: {
        id: record.id,
        familyId: record.familyId,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        familyExpiresAt: record.familyExpiresAt,
        ...(record.usedAt !== undefined && { usedAt: record.usedAt }),
        ...(record.claims !== undefined && {
          claims: record.claims as Prisma.InputJsonValue,
        }),
      },
    });
    // Locked in id order, like the revocations: otherwise revoking an expired family, which
    // this deletes, can deadlock with it.
    await this.prisma.$executeRaw`
      DELETE FROM "RefreshToken"
      WHERE "id" IN (
        SELECT "id" FROM "RefreshToken"
        WHERE "familyExpiresAt" <= ${record.createdAt}
        ORDER BY "id"
        FOR UPDATE
      )
    `;
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    // Conditional: of two refreshes with the same token, one updates the row.
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id, usedAt: null },
      data: { usedAt: at },
    });
    return count === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.revokeRefreshTokens(Prisma.sql`"familyId" = ${familyId}`);
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const revoked = await this.prisma.refreshToken.findFirst({
      where: { familyId, revoked: true },
      select: { id: true },
    });
    return revoked !== null;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.revokeRefreshTokens(Prisma.sql`"userId" = ${userId}`);
  }

  /**
   * Locks the rows in id order before updating them. Parallel refreshes of a reused token each
   * revoke the family, and two multi-row UPDATEs that lock the same rows in different orders
   * deadlock: the loser would answer with a 500 instead of a 401.
   */
  private async revokeRefreshTokens(whereSql: Prisma.Sql): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "RefreshToken"
      SET "revoked" = true
      WHERE "id" IN (
        SELECT "id" FROM "RefreshToken"
        WHERE ${whereSql}
        ORDER BY "id"
        FOR UPDATE
      )
    `;
  }

  // Authenticators, recovery codes and failed attempts

  async getTotp(userId: string): Promise<TotpRecord | undefined> {
    const row = await this.prisma.mfaAuthenticator.findUnique({
      where: { userId },
      omit: { userId: true },
    });
    if (!row) {
      return undefined;
    }
    return withoutNulls(row);
  }

  async saveTotp(userId: string, record: TotpRecord | null): Promise<void> {
    if (!record) {
      await this.prisma.mfaAuthenticator.deleteMany({ where: { userId } });
      return;
    }
    // Never lower the claimed step: the record may have been read before a claim.
    await this.prisma.$executeRaw`
      INSERT INTO "MfaAuthenticator" ("userId", "secret", "confirmed", "pendingSecret", "lastUsedStep")
      VALUES (${userId}, ${record.secret}, ${record.confirmed}, ${record.pendingSecret ?? null}, ${record.lastUsedStep ?? null})
      ON CONFLICT ("userId") DO UPDATE SET
        "secret" = EXCLUDED."secret",
        "confirmed" = EXCLUDED."confirmed",
        "pendingSecret" = EXCLUDED."pendingSecret",
        "lastUsedStep" = GREATEST("MfaAuthenticator"."lastUsedStep", EXCLUDED."lastUsedStep")
    `;
  }

  async claimTotpStep(userId: string, step: number): Promise<boolean> {
    // Conditional: a code's time step is accepted once.
    const { count } = await this.prisma.mfaAuthenticator.updateMany({
      where: {
        userId,
        OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: step } }],
      },
      data: { lastUsedStep: step },
    });
    return count === 1;
  }

  async saveRecoveryCodes(userId: string, hashes: string[]): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.mfaRecoveryCode.deleteMany({ where: { userId } });
      const uniqueHashes = [...new Set(hashes)];
      if (uniqueHashes.length > 0) {
        await tx.mfaRecoveryCode.createMany({
          data: uniqueHashes.map((codeHash) => ({ userId, codeHash })),
        });
      }
    });
  }

  async consumeRecoveryCode(userId: string, hash: string): Promise<boolean> {
    // Conditional: of two requests with the same code, one deletes the row.
    const { count } = await this.prisma.mfaRecoveryCode.deleteMany({
      where: { userId, codeHash: hash },
    });
    return count === 1;
  }

  countRecoveryCodes(userId: string): Promise<number> {
    return this.prisma.mfaRecoveryCode.count({ where: { userId } });
  }

  async recordMfaFailure(
    userId: string,
    windowMs: number,
    now: number,
  ): Promise<number> {
    // Insert, then count, each committed on its own (no transaction): every attempt
    // counts itself and all those recorded before it.
    await this.prisma.mfaFailure.create({
      data: { userId, failedAt: new Date(now) },
    });
    const failures = await this.countMfaFailures(userId, windowMs, now);
    await this.prisma.mfaFailure.deleteMany({
      where: { failedAt: { lte: new Date(now - windowMs) } },
    });
    return failures;
  }

  countMfaFailures(
    userId: string,
    windowMs: number,
    now: number,
  ): Promise<number> {
    return this.prisma.mfaFailure.count({
      where: {
        userId,
        failedAt: { gt: new Date(now - windowMs) },
      },
    });
  }

  async clearMfaFailures(userId: string): Promise<void> {
    await this.prisma.mfaFailure.deleteMany({ where: { userId } });
  }

  // Magic links

  async saveMagicLink(record: MagicLinkRecord): Promise<void> {
    await this.prisma.magicLink.create({
      data: {
        id: record.id,
        email: record.email,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        ...(record.redirectTo !== undefined && {
          redirectTo: record.redirectTo,
        }),
      },
    });
    await this.trim('magicLink', record.createdAt);
  }

  async consumeMagicLink(id: string): Promise<MagicLinkRecord | undefined> {
    // DELETE … RETURNING: of two requests with the same link, one gets the row.
    const row = await this.consume(
      this.prisma.magicLink.delete({ where: { id } }),
    );
    return row && withoutNulls(row);
  }

  // Sign-ins with OIDC in progress

  async saveOidcState({ link, ...login }: OidcTransaction): Promise<void> {
    await this.prisma.oidcLogin.create({
      data: {
        state: login.state,
        provider: login.provider,
        codeVerifier: login.codeVerifier,
        createdAt: login.createdAt,
        expiresAt: login.expiresAt,
        ...(login.nonce !== undefined && { nonce: login.nonce }),
        ...(login.redirectTo !== undefined && { redirectTo: login.redirectTo }),
        ...(link !== undefined && {
          linkUserId: link.userId,
          linkSessionId: link.sessionId,
        }),
      },
    });
    await this.trim('oidcLogin', login.createdAt);
  }

  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const row = await this.consume(
      this.prisma.oidcLogin.delete({ where: { state } }),
    );
    if (!row) {
      return undefined;
    }
    const { linkUserId, linkSessionId, ...login } = withoutNulls(row);
    return linkUserId && linkSessionId
      ? { ...login, link: { userId: linkUserId, sessionId: linkSessionId } }
      : login;
  }

  // Password reset and email verification links

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.prisma.emailToken.create({
      data: {
        id: record.id,
        purpose: toPrismaPurpose(record.purpose),
        userId: record.userId,
        email: record.email,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        ...(record.fingerprint !== undefined && {
          fingerprint: record.fingerprint,
        }),
      },
    });
    await this.trim('emailToken', record.createdAt);
  }

  async consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | undefined> {
    const row = await this.consume(
      this.prisma.emailToken.delete({
        where: { id, purpose: toPrismaPurpose(purpose) },
      }),
    );
    if (!row) {
      return undefined;
    }
    return withoutNulls({
      ...row,
      purpose: fromPrismaPurpose(row.purpose),
    });
  }

  async deleteUserEmailTokens(
    userId: string,
    purpose: EmailTokenPurpose,
  ): Promise<void> {
    await this.prisma.emailToken.deleteMany({
      where: { userId, purpose: toPrismaPurpose(purpose) },
    });
  }

  /** Atomic single-row DELETE … RETURNING; maps P2025 (missing row) to undefined. */
  private async consume<T>(operation: Promise<T>): Promise<T | undefined> {
    try {
      return await operation;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return undefined;
      }
      throw error;
    }
  }

  /** Deletes what expired, and past `maxPending`, what expires first. */
  private async trim(table: PendingTable, now: Date): Promise<void> {
    switch (table) {
      case 'magicLink': {
        await this.prisma.magicLink.deleteMany({
          where: { expiresAt: { lte: now } },
        });
        const cutoff = await this.prisma.magicLink.findFirst({
          orderBy: { expiresAt: 'desc' },
          skip: this.maxPending,
          select: { expiresAt: true },
        });
        if (cutoff) {
          await this.prisma.magicLink.deleteMany({
            where: { expiresAt: { lte: cutoff.expiresAt } },
          });
        }
        return;
      }
      case 'oidcLogin': {
        await this.prisma.oidcLogin.deleteMany({
          where: { expiresAt: { lte: now } },
        });
        const cutoff = await this.prisma.oidcLogin.findFirst({
          orderBy: { expiresAt: 'desc' },
          skip: this.maxPending,
          select: { expiresAt: true },
        });
        if (cutoff) {
          await this.prisma.oidcLogin.deleteMany({
            where: { expiresAt: { lte: cutoff.expiresAt } },
          });
        }
        return;
      }
      case 'emailToken': {
        await this.prisma.emailToken.deleteMany({
          where: { expiresAt: { lte: now } },
        });
        const cutoff = await this.prisma.emailToken.findFirst({
          orderBy: { expiresAt: 'desc' },
          skip: this.maxPending,
          select: { expiresAt: true },
        });
        if (cutoff) {
          await this.prisma.emailToken.deleteMany({
            where: { expiresAt: { lte: cutoff.expiresAt } },
          });
        }
        return;
      }
    }
  }
}

function toPrismaPurpose(purpose: EmailTokenPurpose): PrismaEmailTokenPurpose {
  return purpose === 'password-reset'
    ? PrismaEmailTokenPurpose.password_reset
    : PrismaEmailTokenPurpose.email_verification;
}

function fromPrismaPurpose(
  purpose: PrismaEmailTokenPurpose,
): EmailTokenPurpose {
  return purpose === PrismaEmailTokenPurpose.password_reset
    ? 'password-reset'
    : 'email-verification';
}

function toSessionRecord(row: {
  id: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
  lastActiveAt: Date;
  mfa: 'pending' | 'verified' | null;
  metadata: Prisma.JsonValue | null;
}): SessionRecord {
  return withoutNulls({
    ...row,
    metadata: row.metadata as Record<string, unknown> | null,
  });
}

/** A row without its NULL columns: the package's records leave optional fields out. */
type WithoutNulls<T> = {
  [K in keyof T as null extends T[K] ? never : K]: T[K];
} & {
  [K in keyof T as null extends T[K] ? K : never]?: Exclude<T[K], null>;
};

function withoutNulls<T extends object>(row: T): WithoutNulls<T> {
  return Object.fromEntries(
    Object.entries(row).filter(([, value]) => value !== null),
  ) as WithoutNulls<T>;
}
