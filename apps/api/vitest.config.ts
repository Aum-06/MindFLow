import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Values the env contract requires (S1 adds a required DATABASE_URL). Tests never connect.
    env: {
      DATABASE_URL: "postgresql://test:test@localhost:5432/mindflow_test",
    },
    include: ["src/**/*.test.ts"],
    exclude: ["**/dist/**"],
    // Coverage thresholds are enforced from the start (ENGINEERING_STANDARDS §8).
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/server.ts", "src/**/*.d.ts"],
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 70,
        statements: 70,
      },
    },
  },
});
