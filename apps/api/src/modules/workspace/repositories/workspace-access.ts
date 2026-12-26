import type { createDatabase } from "@mindflow/database";
import { permitsWorkspaceAction } from "../policies/workspace-policy.js";

export async function authorizeWorkspace(
  database: ReturnType<typeof createDatabase>,
  userId: string,
  workspaceId: string,
  action: string,
) {
  const membership = await database.workspaceMembership.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    include: { workspace: true },
  });
  return membership && permitsWorkspaceAction(membership.role, action) ? membership : null;
}
