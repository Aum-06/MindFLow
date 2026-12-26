import type { createDatabase } from "@mindflow/database";
import type { TokenConfig } from "./security/tokens.js";

type Database = ReturnType<typeof createDatabase>;
export interface AuthOptions {
  database: Database;
  tokens: TokenConfig;
  origins: string[];
  secureCookies: boolean;
  dummyHash: string;
}
