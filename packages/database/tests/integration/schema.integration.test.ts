import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createDatabase } from "../../src/index.js";

const url = process.env.TEST_DATABASE_URL;
const database = url ? createDatabase(url) : undefined;
const run = url ? describe : describe.skip;

run("PostgreSQL auth foundation", () => {
  const db = database!;
  const userId = randomUUID();
  const sessionId = randomUUID();
  const email = `Test-${userId}@Example.com`;

  afterAll(async () => {
    await db.session.deleteMany({ where: { userId } });
    await db.providerAccount.deleteMany({ where: { userId } });
    await db.emailVerificationToken.deleteMany({ where: { userId } });
    await db.passwordResetToken.deleteMany({ where: { userId } });
    await db.user.deleteMany({ where: { id: userId } });
    await db.$disconnect();
  }, 60_000);

  it("enforces identities, history, parent references and deletion rules", async () => {
    const user = await db.user.create({ data: { id: userId, email } });
    expect(user.emailNormalized).toBe(email.toLowerCase());
    const updated = await db.user.update({
      where: { id: userId },
      data: { email: email.toUpperCase() },
    });
    expect(updated.emailNormalized).toBe(email.toLowerCase());
    await expect(db.user.create({ data: { email: email.toLowerCase() } })).rejects.toThrow();
    await expect(db.user.create({ data: { email: ` ${email}` } })).rejects.toThrow();
    await expect(db.user.create({ data: { email: `é${email}` } })).rejects.toThrow();
    await expect(
      db.user.update({ where: { id: userId }, data: { status: "deletion_requested" } }),
    ).rejects.toThrow();

    await db.providerAccount.create({
      data: { userId, provider: "google", providerUserId: userId },
    });
    await expect(
      db.providerAccount.create({ data: { userId, provider: "google", providerUserId: userId } }),
    ).rejects.toThrow();
    await expect(
      db.providerAccount.create({
        data: { userId: randomUUID(), provider: "github", providerUserId: userId },
      }),
    ).rejects.toThrow();
    const expiresAt = new Date(Date.now() + 86_400_000);
    for (const createToken of [
      (data: { userId: string; tokenHash: string; expiresAt: Date }) =>
        db.emailVerificationToken.create({ data }),
      (data: { userId: string; tokenHash: string; expiresAt: Date }) =>
        db.passwordResetToken.create({ data }),
    ]) {
      const tokenHash = `${userId}-${randomUUID()}`;
      await createToken({ userId, tokenHash, expiresAt });
      await expect(createToken({ userId, tokenHash, expiresAt })).rejects.toThrow();
      await expect(
        createToken({ userId: randomUUID(), tokenHash: randomUUID(), expiresAt }),
      ).rejects.toThrow();
    }
    await db.session.create({
      data: {
        id: sessionId,
        userId,
        lastActivityAt: new Date(),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
    await expect(db.user.delete({ where: { id: userId } })).rejects.toThrow();
    const hashes = Array.from({ length: 5 }, (_, index) => `${userId}-${index}`);
    await db.refreshToken.create({
      data: { sessionId, tokenHash: hashes[0]!, credentialVersion: 1 },
    });
    await expect(
      db.refreshToken.create({
        data: { sessionId, tokenHash: `${userId}-duplicate-current`, credentialVersion: 1 },
      }),
    ).rejects.toThrow();
    await expect(
      db.refreshToken.create({
        data: { sessionId: randomUUID(), tokenHash: randomUUID(), credentialVersion: 1 },
      }),
    ).rejects.toThrow();
    for (let index = 0; index < 4; index++) {
      await db.$transaction([
        db.refreshToken.update({
          where: { tokenHash: hashes[index]! },
          data: { rotatedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)) },
        }),
        db.refreshToken.create({
          data: { sessionId, tokenHash: hashes[index + 1]!, credentialVersion: 1 },
        }),
      ]);
    }
    const first = await db.refreshToken.findUniqueOrThrow({ where: { tokenHash: hashes[0]! } });
    expect(first.sessionId).toBe(sessionId);
    expect(first.rotatedAt).toBeInstanceOf(Date);
    for (let index = 0; index < 4; index++) {
      const consumed = await db.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashes[index]! },
      });
      expect(consumed.rotatedAt?.toISOString()).toBe(
        new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
      );
    }
    await expect(
      db.refreshToken.create({
        data: { sessionId, tokenHash: hashes[0]!, credentialVersion: 1, rotatedAt: new Date() },
      }),
    ).rejects.toThrow();
    await db.session.delete({ where: { id: sessionId } });
    expect(await db.refreshToken.count({ where: { sessionId } })).toBe(0);
  }, 120_000);
});
