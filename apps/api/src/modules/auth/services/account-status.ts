import { createAccountRepository } from "../repositories/account-repository.js";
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
  return createAccountRepository(database).changeStatus(targetId, action, operator);
}
