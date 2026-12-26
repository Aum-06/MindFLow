import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createDatabase } from "../../src/index.js";

const url = process.env.TEST_DATABASE_URL;
const database = url ? createDatabase(url) : undefined;
(url ? describe : describe.skip)("workspace ownership constraints", () => {
  const db = database!;
  const ownerId = randomUUID();
  const otherId = randomUUID();
  const thirdId = randomUUID();
  const workspaceId = randomUUID();
  afterAll(async () => {
    await db.workspace.deleteMany({ where: { id: workspaceId } });
    await db.user.deleteMany({ where: { id: { in: [ownerId, otherId, thirdId] } } });
    await db.$disconnect();
  });
  it("enforces exactly one matching owner at commit", async () => {
    await db.user.createMany({
      data: [
        { id: ownerId, email: `${ownerId}@example.test` },
        { id: otherId, email: `${otherId}@example.test` },
        { id: thirdId, email: `${thirdId}@example.test` },
      ],
    });
    await expect(db.workspace.create({ data: { name: "orphan", ownerId } })).rejects.toThrow();
    await expect(
      db.$transaction(async (tx) => {
        await tx.workspace.create({ data: { name: "rollback", ownerId } });
        throw new Error("membership failed");
      }),
    ).rejects.toThrow();
    expect(await db.workspace.count({ where: { name: "rollback", ownerId } })).toBe(0);
    await expect(
      db.$transaction(async (tx) => {
        const workspace = await tx.workspace.create({ data: { name: "wrong owner", ownerId } });
        await tx.workspaceMembership.create({
          data: { workspaceId: workspace.id, userId: otherId, role: "Owner" },
        });
      }),
    ).rejects.toThrow();
    await expect(
      db.workspace.create({ data: { name: "missing user", ownerId: randomUUID() } }),
    ).rejects.toThrow();
    await expect(
      db.workspaceMembership.create({
        data: { workspaceId: randomUUID(), userId: ownerId, role: "Member" },
      }),
    ).rejects.toThrow();
    await db.$transaction(async (tx) => {
      await tx.workspace.create({ data: { id: workspaceId, name: "owned", ownerId } });
      await tx.workspaceMembership.create({
        data: { workspaceId, userId: ownerId, role: "Owner" },
      });
    });
    await expect(
      db.workspaceMembership.create({ data: { workspaceId, userId: otherId, role: "Owner" } }),
    ).rejects.toThrow();
    await expect(
      db.workspaceMembership.delete({
        where: { workspaceId_userId: { workspaceId, userId: ownerId } },
      }),
    ).rejects.toThrow();
    await expect(
      db.workspaceMembership.update({
        where: { workspaceId_userId: { workspaceId, userId: ownerId } },
        data: { role: "Member" },
      }),
    ).rejects.toThrow();
    await expect(
      db.workspaceMembership.create({ data: { workspaceId, userId: ownerId, role: "Member" } }),
    ).rejects.toThrow();
    await expect(db.user.delete({ where: { id: ownerId } })).rejects.toThrow();
    let signalLocked!: () => void;
    let releaseLock!: () => void;
    const locked = new Promise<void>((resolve) => {
      signalLocked = resolve;
    });
    const release = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    const first = db.$transaction(
      async (tx) => {
        await tx.workspaceMembership.update({
          where: { workspaceId_userId: { workspaceId, userId: ownerId } },
          data: { role: "Member" },
        });
        signalLocked();
        await release;
        await tx.workspaceMembership.create({
          data: { workspaceId, userId: otherId, role: "Owner" },
        });
        await tx.workspace.update({ where: { id: workspaceId }, data: { ownerId: otherId } });
      },
      { timeout: 30000 },
    );
    await locked;
    const competingDb = createDatabase(url!);
    try {
      await expect(
        competingDb.$transaction(
          async (tx) => {
            await tx.$executeRaw`SET LOCAL lock_timeout = '2s'`;
            await tx.workspaceMembership.update({
              where: { workspaceId_userId: { workspaceId, userId: ownerId } },
              data: { role: "Member" },
            });
            await tx.workspaceMembership.create({
              data: { workspaceId, userId: thirdId, role: "Owner" },
            });
            await tx.workspace.update({ where: { id: workspaceId }, data: { ownerId: thirdId } });
          },
          { timeout: 15000, maxWait: 15000 },
        ),
      ).rejects.toThrow(/lock timeout/i);
    } finally {
      releaseLock();
      await first;
      await competingDb.$disconnect();
    }
    expect(await db.workspaceMembership.count({ where: { workspaceId, role: "Owner" } })).toBe(1);
    const workspace = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
    expect(
      await db.workspaceMembership.findUnique({
        where: { workspaceId_userId: { workspaceId, userId: workspace.ownerId } },
      }),
    ).toMatchObject({ role: "Owner" });
  }, 60000);
});
