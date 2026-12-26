import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { permitsWorkspaceAction } from "../policies/workspace-policy.js";
import { authorizeWorkspace } from "../repositories/workspace-access.js";
import { createWorkspaceRepository } from "../repositories/workspace-repository.js";

type Database = ReturnType<typeof createDatabase>;
type WorkspaceValues = { name: string; description?: string | null };

function workspaceForMember<T extends { ownerRole: string }>(record: T, role: string) {
  const { ownerRole: _ownerRole, ...workspace } = record;
  return { ...workspace, role };
}

export function createWorkspaceService(database: Database) {
  const repository = createWorkspaceRepository(database);
  return {
    async create(claims: SessionClaims, input: WorkspaceValues, firstOnly: boolean) {
      const workspace = await repository.create(claims, input, firstOnly);
      if (!workspace || workspace === "already_exists") return workspace;
      return workspaceForMember(workspace, "Owner");
    },
    async list(userId: string) {
      const memberships = await repository.list(userId);
      return memberships
        .filter(({ role }) => permitsWorkspaceAction(role, "read"))
        .map(({ workspace, role }) => workspaceForMember(workspace, role));
    },
    async find(userId: string, id: string) {
      const membership = await authorizeWorkspace(database, userId, id, "read");
      return membership && workspaceForMember(membership.workspace, membership.role);
    },
    async updateSettings(claims: SessionClaims, id: string, input: Required<WorkspaceValues>) {
      const result = await repository.updateSettings(claims, id, input);
      if (!result || result === "signed_out") return result;
      return workspaceForMember(result.workspace, result.role);
    },
  };
}
