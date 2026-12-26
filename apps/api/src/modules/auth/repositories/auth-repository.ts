import type { createDatabase } from "@mindflow/database";

type Database = ReturnType<typeof createDatabase>;

export function createAuthRepository(database: Database) {
  return {
    createUser(email: string, passwordHash: string, displayName?: string) {
      return database.user.create({ data: { email, passwordHash, displayName } });
    },
    findByEmail(email: string) {
      return database.user.findUnique({ where: { emailNormalized: email.trim().toLowerCase() } });
    },
    findEmail(id: string) {
      return database.user.findUnique({ where: { id }, select: { email: true } });
    },
    findSessionDeadline(id: string) {
      return database.session.findUnique({ where: { id }, select: { expiresAt: true } });
    },
  };
}
