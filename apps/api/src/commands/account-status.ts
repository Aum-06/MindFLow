import { createDatabase } from "@mindflow/database";
import { changeAccountStatus } from "../modules/auth/services/account-status.js";

const [action, targetId, operator] = process.argv.slice(2);
if (
  (action !== "suspend" && action !== "restore") ||
  !targetId ||
  !operator ||
  !process.env.DATABASE_URL
) {
  throw new Error(
    "Usage: account-status <suspend|restore> <user-id> <operator-id>; DATABASE_URL is required",
  );
}
const database = createDatabase(process.env.DATABASE_URL);
try {
  const changed = await changeAccountStatus(database, targetId, action, operator);
  process.stdout.write(changed ? "Account updated.\n" : "No eligible state change.\n");
} finally {
  await database.$disconnect();
}
