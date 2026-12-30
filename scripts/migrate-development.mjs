import { spawnSync } from "node:child_process";

const application = process.env.DATABASE_URL;
const migration = process.env.DEV_MIGRATION_DATABASE_URL;
if (!application || !migration || process.env.NODE_ENV === "production") {
  console.error("Configure development DATABASE_URL and DEV_MIGRATION_DATABASE_URL in .env.");
  process.exit(1);
}

let appUrl;
let migrationUrl;
try {
  appUrl = new URL(application);
  migrationUrl = new URL(migration);
} catch {
  console.error("The development database URLs are invalid.");
  process.exit(1);
}
const unpooled = (host) => host.replace(/-pooler(?=\.)/, "");
if (
  !["postgres:", "postgresql:"].includes(appUrl.protocol) ||
  !["postgres:", "postgresql:"].includes(migrationUrl.protocol) ||
  !migrationUrl.hostname.endsWith(".neon.tech") ||
  migrationUrl.hostname !== unpooled(migrationUrl.hostname) ||
  unpooled(appUrl.hostname) !== migrationUrl.hostname ||
  appUrl.pathname !== migrationUrl.pathname
) {
  console.error(
    "The direct migration URL must target the same Neon development database as DATABASE_URL.",
  );
  process.exit(1);
}

const result = spawnSync("pnpm", ["--filter", "@mindflow/database", "prisma:migrate:deploy"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, DATABASE_URL: migration },
});
if (result.error) console.error("Could not start the migration command.");
process.exit(result.status ?? 1);
