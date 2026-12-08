import "dotenv/config";
import { readFile } from "node:fs/promises";
import pg from "pg";

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL es obligatorio para preparar la base de datos.");
}

const pool = new Pool({ connectionString });

try {
  const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
  await pool.query(schema);
  console.log("Esquema de Tablero aplicado correctamente.");
} finally {
  await pool.end();
}
