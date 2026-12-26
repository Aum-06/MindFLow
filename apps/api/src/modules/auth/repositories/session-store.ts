import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../security/tokens.js";

type Database = ReturnType<typeof createDatabase>;

/** Database state remains authoritative even when a JWT has not expired. */
export function createSessionStore(database: Database) {
  return {
    async create(
      userId: string,
      expiresAt: Date,
      lifecycleVersion: number,
    ): Promise<SessionClaims | null> {
      return database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { status: true, lifecycleVersion: true },
        });
        if (!user || user.status !== "active" || user.lifecycleVersion !== lifecycleVersion)
          return null;
        const session = await tx.session.create({
          data: { userId, expiresAt, lastActivityAt: new Date() },
          select: { id: true, userId: true },
        });
        return { userId: session.userId, sessionId: session.id };
      });
    },

    async isActive(claims: SessionClaims, now: Date = new Date()): Promise<boolean> {
      const count = await database.session.count({
        where: {
          id: claims.sessionId,
          userId: claims.userId,
          revokedAt: null,
          expiresAt: { gt: now },
          user: { status: "active" },
        },
      });
      return count === 1;
    },

    async revoke(claims: SessionClaims, now: Date = new Date()): Promise<boolean> {
      return database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
        const result = await tx.session.updateMany({
          where: { id: claims.sessionId, userId: claims.userId, revokedAt: null },
          data: { revokedAt: now },
        });
        return result.count === 1;
      });
    },
  };
}
