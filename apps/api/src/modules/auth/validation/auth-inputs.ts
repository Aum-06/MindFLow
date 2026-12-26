import { z } from "zod";

export const credentials = z.object({ email: z.email().max(254), password: z.string().max(1024) });
export const registration = credentials.extend({
  displayName: z.string().trim().min(1).max(100).optional(),
});
export const profileInput = z
  .object({
    displayName: z.string().trim().min(1).max(100).nullable(),
    theme: z.enum(["system", "light", "dark"]),
    timezone: z
      .string()
      .min(1)
      .max(100)
      .refine((value) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }),
  })
  .strict();

export const themeInput = z.object({ theme: z.enum(["system", "light", "dark"]) }).strict();

export const deletionInput = z
  .object({ password: z.string().max(1024), confirm: z.literal(true) })
  .strict();
