import { z } from "zod";

export const createWorkspaceInput = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(2000).optional(),
  })
  .strict();
export const workspaceId = z.uuid();
export const workspaceSettingsInput = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(2000).nullable(),
  })
  .strict();
