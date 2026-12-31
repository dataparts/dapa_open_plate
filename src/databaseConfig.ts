export type DatabaseType = "sqlite" | "postgresql";

export interface DatabaseConfig {
  type: DatabaseType;
  sqlitePath?: string;
  postgresUrl?: string;
}

export function getDatabaseConfig(env: NodeJS.ProcessEnv = process.env): DatabaseConfig {
  if (env.NODE_ENV === "test") {
    return { type: "sqlite", sqlitePath: ":memory:" };
  }

  const postgresUrl = env.OPENPLATE_DATABASE_URL?.trim();
  if (postgresUrl) {
    return { type: "postgresql", postgresUrl };
  }

  if (env.NODE_ENV === "production") {
    throw new Error(
      "Production database configuration is missing: set OPENPLATE_DATABASE_URL to a PostgreSQL connection URL."
    );
  }

  return {
    type: "sqlite",
    sqlitePath: env.DB_PATH || "openplate.db",
  };
}
