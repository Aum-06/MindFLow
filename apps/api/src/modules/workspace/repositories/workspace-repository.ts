import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { permitsWorkspaceAction } from "../policies/workspace-policy.js";

type Database = ReturnType<typeof createDatabase>;
type WorkspaceValues = { name: string; description?: string | null };

export function createWorkspaceRepository(database: Database) {
  return {
    create(claims: SessionClaims, input: WorkspaceValues, firstOnly: boolean) {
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
        if (!active) return null;
        if (
          firstOnly &&
          (await tx.workspaceMembership.count({ where: { userId: claims.userId } }))
        ) {
          return "already_exists" as const;
        }
        const created = await tx.workspace.create({
          data: {
            name: input.name,
            description: input.description ?? null,
            ownerId: claims.userId,
          },
        });
        await tx.workspaceMembership.create({
          data: { workspaceId: created.id, userId: claims.userId, role: "Owner" },
        });
        return created;
      });
    },
    list(userId: string) {
      return database.workspaceMembership.findMany({
        where: { userId },
        include: { workspace: true },
        orderBy: { workspace: { createdAt: "asc" } },
      });
    },
    updateSettings(claims: SessionClaims, id: string, input: Required<WorkspaceValues>) {
      return database.$transaction(async (tx) => {
        // Membership mutations must take the user lock before the membership lock as well.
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
        if (!active) return "signed_out" as const;
        await tx.$queryRaw`SELECT "workspaceId" FROM "WorkspaceMembership" WHERE "workspaceId" = ${id}::uuid AND "userId" = ${claims.userId}::uuid FOR UPDATE`;
        const member = await tx.workspaceMembership.findUnique({
          where: { workspaceId_userId: { workspaceId: id, userId: claims.userId } },
        });
        if (!member || !permitsWorkspaceAction(member.role, "editSettings")) return null;
        const updated = await tx.workspace.update({ where: { id }, data: input });
        return { workspace: updated, role: member.role };
      });
    },
  };
}
