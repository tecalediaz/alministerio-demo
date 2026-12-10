import { drizzle } from "drizzle-orm/node-postgres";
import { getPool } from "./postgres";
import * as schema from "./schema";

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!_db) {
    _db = drizzle(getPool(url), { schema });
  }
  return _db;
}
