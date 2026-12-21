import type { createDatabase } from "@mindflow/database";

type Database = ReturnType<typeof createDatabase>;

/** Caller must control command execution and database credentials. Actor is self-reported. */
export async function changeAccountStatus(
  database: Database,
  targetId: string,
  action: "suspend" | "restore",
  operator: string,
): Promise<boolean> {
  if (!operator.trim() || operator.length > 200)
    throw new Error("An operator identifier is required");
  return database.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: targetId, status: action === "suspend" ? "active" : "suspended" },
      data: {
        status: action === "suspend" ? "suspended" : "active",
        lifecycleVersion: { increment: 1 },
      },
    });
    if (!updated.count) return false;
    if (action === "suspend")
      await tx.session.updateMany({
        where: { userId: targetId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    await tx.accountLifecycleEvent.create({
      data: { targetId, action, actor: `self-reported-operator:${operator.trim()}` },
    });
    return true;
  });
}
