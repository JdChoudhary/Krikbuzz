import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const databaseRoot = resolve(__dirname, "..");
let cached: string[] | undefined;

function migrationFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((name) => join(directory, name, "migration.sql"))
    .filter((file) => existsSync(file));
}

/**
 * Returns complete DDL strings for an isolated test schema.
 *
 * This branch excludes generated cricket migrations from `drizzle/` (see
 * packages/database/README.md), so when only the auth baseline is checked in
 * we generate the current schema with drizzle-kit into a temporary directory.
 * The generated SQL is self-contained: it includes both auth and cricket tables.
 */
export function migrationSqlStatements(): string[] {
  if (cached) return cached;

  const checkedIn = migrationFiles(join(databaseRoot, "drizzle"));
  const hasCricket = checkedIn.some((file) => readFileSync(file, "utf8").includes('CREATE TABLE "balls"'));

  if (hasCricket) {
    cached = checkedIn.map((file) => readFileSync(file, "utf8"));
    return cached;
  }

  const out = mkdtempSync(join(tmpdir(), "krikbuzz-migrations-"));
  const configPath = join(databaseRoot, ".drizzle-test.config.mts");
  try {
    writeFileSync(
      configPath,
      [
        'import { defineConfig } from "drizzle-kit";',
        `export default defineConfig({ schema: "./schema.ts", out: ${JSON.stringify(
          out.replaceAll("\\", "/"),
        )}, dialect: "postgresql" });`,
        "",
      ].join("\n"),
    );
    execFileSync(process.execPath, [join(databaseRoot, "node_modules", "drizzle-kit", "bin.js"), "generate", "--config", configPath], {
      cwd: databaseRoot,
      stdio: "pipe",
    });
    const generated = migrationFiles(out);
    if (generated.length === 0) {
      throw new Error("drizzle-kit generated no migration SQL for the test schema");
    }
    cached = generated.map((file) => readFileSync(file, "utf8"));
    return cached;
  } finally {
    rmSync(configPath, { force: true });
    rmSync(out, { recursive: true, force: true });
  }
}
