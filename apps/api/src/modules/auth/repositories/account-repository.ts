import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../security/tokens.js";

type Database = ReturnType<typeof createDatabase>;
type Preferences = {
  displayName?: string | null;
  theme: "system" | "light" | "dark";
  timezone?: string;
};

export function createAccountRepository(database: Database) {
  return {
    findTheme(userId: string) {
      return database.user.findUnique({
        where: { id: userId },
        select: { theme: true },
      });
    },
    findProfile(userId: string) {
      return database.user.findUnique({
        where: { id: userId },
        select: {
          displayName: true,
          email: true,
          emailVerifiedAt: true,
          theme: true,
          timezone: true,
        },
      });
    },
    findPassword(userId: string) {
      return database.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    },
    updatePreferences(claims: SessionClaims, preferences: Preferences) {
      return database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
        const active = await tx.session.count({
          where: {
            id: claims.sessionId,
            userId: claims.userId,
            revokedAt: null,
            expiresAt: { gt: new Date() },
            user: { status: "active" },
          },
        });
        if (!active) return false;
        await tx.user.update({ where: { id: claims.userId }, data: preferences });
        return true;
      });
    },
    revokeOtherSessions(claims: SessionClaims) {
      return database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
        const active = await tx.session.count({
          where: {
            id: claims.sessionId,
            userId: claims.userId,
            revokedAt: null,
            expiresAt: { gt: new Date() },
            user: { status: "active" },
          },
        });
        if (!active) return false;
        await tx.session.updateMany({
          where: { userId: claims.userId, id: { not: claims.sessionId }, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return true;
      });
    },
    requestDeletion(claims: SessionClaims, passwordHash: string) {
      return database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
        const active = await tx.session.count({
          where: {
            id: claims.sessionId,
            userId: claims.userId,
            revokedAt: null,
            expiresAt: { gt: new Date() },
            user: { status: "active" },
          },
        });
        if (!active) return false;
        const now = new Date();
        const updated = await tx.user.updateMany({
          where: { id: claims.userId, status: "active", passwordHash },
          data: {
            status: "deletion_requested",
            deletionRequestedAt: now,
            lifecycleVersion: { increment: 1 },
          },
        });
        if (!updated.count) return false;
        await tx.session.updateMany({
          where: { userId: claims.userId, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.accountLifecycleEvent.create({
          data: {
            targetId: claims.userId,
            actor: `user:${claims.userId}`,
            action: "deletion_requested",
          },
        });
        return true;
      });
    },
    changeStatus(targetId: string, action: "suspend" | "restore", operator: string) {
      return database.$transaction(async (tx) => {
        const updated = await tx.user.updateMany({
          where: { id: targetId, status: action === "suspend" ? "active" : "suspended" },
          data: {
            status: action === "suspend" ? "suspended" : "active",
            lifecycleVersion: { increment: 1 },
          },
        });
        if (!updated.count) return false;
        if (action === "suspend")
          await tx.session.updateMany({
            where: { userId: targetId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        await tx.accountLifecycleEvent.create({
          data: { targetId, action, actor: `self-reported-operator:${operator.trim()}` },
        });
        return true;
      });
    },
  };
}
