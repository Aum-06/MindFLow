import type { createDatabase } from "@mindflow/database";
import { createAuthRepository } from "../repositories/repository.js";
import { createSessionStore } from "../repositories/sessions.js";
import { hashPassword, verifyPassword } from "../security/passwords.js";
import { verifyToken, type TokenConfig, type TokenKind } from "../security/tokens.js";

type Database = ReturnType<typeof createDatabase>;

export function createAuthService(database: Database, tokens: TokenConfig, dummyHash: string) {
  const repository = createAuthRepository(database);
  const sessions = createSessionStore(database);
  return {
    repository,
    sessions,
    async identify(value: string | undefined, kind: TokenKind) {
      if (!value) return null;
      let claims;
      try {
        claims = await verifyToken(tokens, kind, value);
      } catch {
        return null;
      }
      return (await sessions.isActive(claims)) ? claims : null;
    },
    async register(email: string, password: string, displayName?: string) {
      const hash = await hashPassword(password);
      try {
        await repository.createUser(email.trim(), hash, displayName);
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && error.code === "P2002"))
          throw error;
      }
    },
    async authenticate(email: string, password: string) {
      const user = await repository.findByEmail(email);
      const correct = await verifyPassword(user?.passwordHash ?? dummyHash, password);
      return user && user.passwordHash && user.status === "active" && correct ? user : null;
    },
  };
}
