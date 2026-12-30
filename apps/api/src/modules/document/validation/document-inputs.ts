import { z } from "zod";
export const documentIdentifier = z.string().uuid();

export const documentListQuery = z
  .object({
    search: z.string().max(255).optional(),
    type: z.enum(["PDF", "DOCX", "TXT", "Markdown"]).optional(),
    collection: documentIdentifier.optional(),
    tag: documentIdentifier.optional(),
    sort: z.enum(["name", "uploaded", "modified", "size"]).default("uploaded"),
    direction: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();
export type DocumentListQuery = z.infer<typeof documentListQuery>;

export const organizationName = z.string().trim().min(1).max(255);
export const organizationNameInput = z.object({ name: organizationName }).strict();
export const documentEditInput = z
  .object({
    expectedUpdatedAt: z.string().datetime({ offset: true }),
    name: organizationName.optional(),
    collections: z
      .array(documentIdentifier)
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
    tags: z
      .array(documentIdentifier)
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.name !== undefined || value.collections !== undefined || value.tags !== undefined,
  );
