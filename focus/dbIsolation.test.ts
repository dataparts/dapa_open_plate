import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDatabaseConfig } from "../src/databaseConfig";

describe("database test isolation", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalDbPath = process.env.DB_PATH;
  const originalDatabaseUrl = process.env.OPENPLATE_DATABASE_URL;

  const tempDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "openplate-db-test-")
  );
  const productionDbPath = path.join(tempDir, "production.db");

  afterAll(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }

    if (originalDbPath === undefined) {
      delete process.env.DB_PATH;
    } else {
      process.env.DB_PATH = originalDbPath;
    }

    if (originalDatabaseUrl === undefined) {
      delete process.env.OPENPLATE_DATABASE_URL;
    } else {
      process.env.OPENPLATE_DATABASE_URL = originalDatabaseUrl;
    }

    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("does not create or use DB_PATH when NODE_ENV is test", () => {
    process.env.NODE_ENV = "test";
    process.env.DB_PATH = productionDbPath;

    // The database module must be imported after setting the environment.
    jest.resetModules();

    require("../src/db");

    expect(fs.existsSync(productionDbPath)).toBe(false);
  });

  it("uses SQLite for local development without a PostgreSQL URL", () => {
    expect(
      getDatabaseConfig({ NODE_ENV: "development", DB_PATH: "local.db" } as NodeJS.ProcessEnv)
    ).toEqual({
      type: "sqlite",
      sqlitePath: "local.db",
    });
  });

  it("uses PostgreSQL only when OPENPLATE_DATABASE_URL is explicit", () => {
    expect(
      getDatabaseConfig({
        NODE_ENV: "production",
        OPENPLATE_DATABASE_URL: "postgresql://placeholder.example/openplate",
      } as NodeJS.ProcessEnv)
    ).toEqual({
      type: "postgresql",
      postgresUrl: "postgresql://placeholder.example/openplate",
    });
  });

  it("rejects production configuration without an explicit PostgreSQL URL", () => {
    expect(() =>
      getDatabaseConfig({ NODE_ENV: "production", DB_PATH: "openplate.db" } as NodeJS.ProcessEnv)
    ).toThrow(/OPENPLATE_DATABASE_URL/);
  });

  it("uses in-memory SQLite for tests even if a PostgreSQL URL is present", () => {
    expect(
      getDatabaseConfig({
        NODE_ENV: "test",
        OPENPLATE_DATABASE_URL: "postgresql://placeholder.example/openplate",
      } as NodeJS.ProcessEnv)
    ).toEqual({
      type: "sqlite",
      sqlitePath: ":memory:",
    });
  });
});
