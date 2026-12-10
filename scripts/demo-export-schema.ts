/** Regenera `db/demo/schema-sql.ts` desde `db/schema.ts`. Correr después de cambiar el esquema: `npx tsx scripts/demo-export-schema.ts` */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const ddl = execFileSync("npx", ["drizzle-kit", "export"], {
  encoding: "utf8",
  env: { ...process.env, DATABASE_URL: "postgres://demo@localhost/demo" },
});
const start = ddl.indexOf("CREATE ");
if (start < 0) throw new Error("drizzle-kit export no devolvió SQL");
const body = ddl.slice(start).trim().replaceAll("`", "\\`").replaceAll("${", "\\${");
writeFileSync(
  "db/demo/schema-sql.ts",
  `/** Generado por scripts/demo-export-schema.ts. No editar a mano. */\nexport const DEMO_SCHEMA_SQL = \`\n${body}\n\`;\n`,
);
console.log("db/demo/schema-sql.ts actualizado");
