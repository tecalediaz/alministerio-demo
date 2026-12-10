/**
 * Base del modo demo: un Postgres en memoria (PGlite) dentro del propio proceso.
 * Nace vacío, se le carga el esquema y los datos ficticios, y se pierde al reiniciar.
 * Nunca se conecta a `DATABASE_URL`.
 */
import type { Pool, PoolClient } from "pg";
import { demoClearObjects } from "../../lib/demo/object-store";
import { DEMO_SCHEMA_SQL } from "./schema-sql";

const globalForDemo = globalThis as typeof globalThis & { demoPool?: { pool: Pool; createdAt: number } };

/** Cada cuánto se descarta lo que cargaron los visitantes y se vuelve a los datos de ejemplo. */
const RESET_AFTER_MS = 60 * 60 * 1000;

/** Lo que el esquema de Drizzle da por creado en las migraciones. */
const PRELUDE_SQL = `CREATE SEQUENCE IF NOT EXISTS message_case_number_seq START WITH 1;`;

async function createSeededPool(): Promise<Pool> {
  const [{ PGlite }, { createPgConfig }, pg, { drizzle }, schema, { seedDemoData }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("@electric-sql/pglite/node-postgres"),
    import("pg"),
    import("drizzle-orm/node-postgres"),
    import("../schema"),
    import("./seed"),
  ]);
  const pglite = new PGlite();
  await pglite.exec(PRELUDE_SQL);
  await pglite.exec(DEMO_SCHEMA_SQL);
  const config = createPgConfig(pglite);
  // Drizzle pasa `types` como objeto de parsers; el adaptador de PGlite espera una lista de OIDs.
  const parse = config.connection.parse.bind(config.connection);
  config.connection.parse = (query: { types?: unknown }) =>
    parse(Array.isArray(query.types) ? query : { ...query, types: undefined });
  const pool = new pg.Pool({ ...config, max: 1, idleTimeoutMillis: 0 });
  await seedDemoData(drizzle(pool, { schema }));
  return pool;
}

type QueryArgs = Parameters<Pool["query"]>;

/** Devuelve enseguida; cada consulta espera a que la base en memoria esté cargada. */
export function getDemoPool(): Pool {
  const current = globalForDemo.demoPool;
  if (current && Date.now() - current.createdAt < RESET_AFTER_MS) return current.pool;
  if (current) demoClearObjects();
  const ready = createSeededPool();
  ready.catch((error) => console.error("[demo] no se pudo preparar la base en memoria", error));
  const facade = {
    query: (...args: QueryArgs) => ready.then((pool) => pool.query(...args)),
    connect: (): Promise<PoolClient> => ready.then((pool) => pool.connect()),
    on: () => facade,
  } as unknown as Pool;
  globalForDemo.demoPool = { pool: facade, createdAt: Date.now() };
  return facade;
}
