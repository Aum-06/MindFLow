import type { createDatabase } from "@mindflow/database";

type Database = ReturnType<typeof createDatabase>;
type Transaction = Parameters<Parameters<Database["$transaction"]>[0]>[0];

/** Provider work stays outside these transactions; row-lock waits remain separately bounded. */
export function uploadTransaction<T>(database: Database, work: (tx: Transaction) => Promise<T>) {
  return database.$transaction(work, { maxWait: 5_000, timeout: 20_000 });
}
