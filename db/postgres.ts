import { Pool, type QueryResultRow } from "pg";
import { isDemoMode } from "../lib/demo/mode";
import { getDemoPool } from "./demo/pool";

const globalForPools = globalThis as typeof globalThis & { pgPools?: Map<string, Pool> };
const pools = globalForPools.pgPools ?? new Map<string, Pool>();
globalForPools.pgPools = pools;

/** El pooler de Supabase en 5432 es modo sesión y solo admite 15 clientes. El 6543 es modo transacción. */
export function pooledConnectionString(connectionString: string) {
  const url = new URL(connectionString);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.hostname.endsWith(".pooler.supabase.com") && (url.port === "" || url.port === "5432")) {
    url.port = "6543";
  }
  url.searchParams.delete("sslmode");
  return { connectionString: url.toString(), local };
}

type QueryFn = (config: unknown, values?: unknown, callback?: unknown) => unknown;

/** Drizzle nombra los prepared statements. En modo transacción eso se rompe al cambiar de conexión. */
function withoutStatementName(query: QueryFn): QueryFn {
  return (config, values, callback) => {
    if (config && typeof config === "object" && "text" in config) {
      const next = { ...(config as Record<string, unknown>) };
      delete next.name;
      return query(next, values, callback);
    }
    return query(config, values, callback);
  };
}

export function getPool(connectionString: string) {
  if (isDemoMode()) return getDemoPool();
  const target = pooledConnectionString(connectionString);
  const existing = pools.get(target.connectionString);
  if (existing) return existing;
  const pool = new Pool({
    connectionString: target.connectionString,
    max: 1,
    // En el 6543 (modo transacción) una conexión ociosa no ocupa un proceso de
    // Postgres. 10 s alcanzan para que los clics seguidos no vuelvan a abrir TCP/TLS.
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    allowExitOnIdle: true,
    ssl: target.local ? undefined : { rejectUnauthorized: false },
  });
  pool.query = withoutStatementName(pool.query.bind(pool) as QueryFn) as typeof pool.query;
  pool.on("connect", (client) => {
    client.query = withoutStatementName(client.query.bind(client) as QueryFn) as typeof client.query;
  });
  pool.on("error", (error) => {
    console.error("Postgres pool error", error);
  });
  pools.set(target.connectionString, pool);
  return pool;
}

type Row = QueryResultRow;

export type SqlQuery = PromiseLike<Row[]> & {
  text: string;
  values: unknown[];
};

export type Sql = {
  (strings: TemplateStringsArray, ...values: unknown[]): SqlQuery;
  query: (text: string, values?: unknown[]) => SqlQuery;
  transaction: (queries: SqlQuery[]) => Promise<Row[][]>;
};

function pending(run: () => Promise<Row[]>, text: string, values: unknown[]): SqlQuery {
  let started: Promise<Row[]> | undefined;
  return {
    text,
    values,
    then(onFulfilled, onRejected) {
      started ??= run();
      return started.then(onFulfilled, onRejected);
    },
  };
}

/** Cliente compatible con las llamadas que antes usaban Neon HTTP. Sirve para Neon y para Supabase. */
export function neon(connectionString: string): Sql {
  const pool = getPool(connectionString);

  const sql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
    let text = "";
    strings.forEach((chunk, index) => {
      text += chunk;
      if (index < values.length) text += `$${index + 1}`;
    });
    return pending(() => pool.query(text, values).then((result) => result.rows), text, values);
  }) as Sql;

  sql.query = (text, values = []) =>
    pending(() => pool.query(text, values).then((result) => result.rows), text, values);

  sql.transaction = async (queries) => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const results: Row[][] = [];
      for (const query of queries) {
        const result = await client.query(query.text, query.values);
        results.push(result.rows);
      }
      await client.query("COMMIT");
      return results;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  };

  return sql;
}
