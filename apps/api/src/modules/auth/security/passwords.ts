import argon2 from "argon2";

const MAX_PASSWORD_BYTES = 1024;

/** Validate passwords without imposing character composition rules. */
export function validatePassword(password: string): boolean {
  return [...password].length >= 12 && Buffer.byteLength(password, "utf8") <= MAX_PASSWORD_BYTES;
}

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}
