import { z } from "zod";

const filename = z
  .string()
  .min(1)
  .max(255)
  .refine(
    (name) =>
      ![...name].some((character) => {
        const code = character.codePointAt(0) ?? 0;
        return (
          code < 32 ||
          (code >= 127 && code <= 159) ||
          code === 0x061c ||
          code === 0x200e ||
          code === 0x200f ||
          (code >= 0x202a && code <= 0x202e) ||
          (code >= 0x2066 && code <= 0x2069) ||
          character === "/" ||
          character === "\\"
        );
      }),
    "Invalid file name",
  );

export const uploadManifestSchema = z
  .object({
    files: z
      .array(
        z
          .object({
            name: filename,
            size: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
          })
          .strict(),
      )
      .min(1)
      .max(10),
  })
  .strict();
