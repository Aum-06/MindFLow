import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../security/tokens.js";

type Database = ReturnType<typeof createDatabase>;

/** Database state remains authoritative even when a JWT has not expired. */
export function createSessionStore(database: Database) {
  return {
    async create(userId: string, expiresAt: Date): Promise<SessionClaims> {
      const session = await database.session.create({
        data: { userId, expiresAt, lastActivityAt: new Date() },
        select: { id: true, userId: true },
      });
      return { userId: session.userId, sessionId: session.id };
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
      const result = await database.session.updateMany({
        where: { id: claims.sessionId, userId: claims.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      return result.count === 1;
    },
  };
}
