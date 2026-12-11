// Crea la base si no existe y ejecuta los scripts de sql/ en orden (npm run db:reset).
// OJO: 01_schema.sql borra las tablas, así que se pierden los datos que hubiera.
// En la Fase 3 las pruebas llamarán a recrearBase() con la base IncidenciasTest.
import { readFile } from "node:fs/promises";
import path from "node:path";
import sql from "mssql";
import { env } from "../config/env";
import { configDb } from "./pool";

const CARPETA_SQL = path.resolve(__dirname, "../../sql");
const SCRIPTS = ["01_schema.sql", "02_seed.sql", "03_procedures.sql"];

export async function recrearBase(nombre: string): Promise<void> {
  // El nombre de una base no se puede pasar como parámetro, por eso se valida antes de usarlo.
  if (!/^[A-Za-z]\w*$/.test(nombre)) throw new Error(`Nombre de base inválido: "${nombre}"`);

  const master = await new sql.ConnectionPool(configDb("master")).connect();
  try {
    await master.request().batch(`IF DB_ID('${nombre}') IS NULL CREATE DATABASE [${nombre}]`);
  } finally {
    await master.close();
  }

  const pool = await new sql.ConnectionPool(configDb(nombre)).connect();
  try {
    for (const archivo of SCRIPTS) {
      const contenido = await readFile(path.join(CARPETA_SQL, archivo), "utf8");
      // GO no es T-SQL: es un separador de sqlcmd/SSMS. Aquí hay que separar los lotes a mano.
      for (const lote of contenido.split(/^\s*GO\s*$/im)) {
        if (lote.trim()) await pool.request().batch(lote);
      }
      console.log(`  ${archivo} ejecutado`);
    }
  } finally {
    await pool.close();
  }
}

// Solo se ejecuta si se lanza este archivo directamente (como if __name__ == "__main__" en Python).
if (require.main === module) {
  if (env.nodeEnv === "production") {
    console.error("db:reset borra los datos: no se permite con NODE_ENV=production");
    process.exit(1);
  }
  console.log(`Recreando la base "${env.db.name}"...`);
  recrearBase(env.db.name)
    .then(() => console.log("Base lista"))
    .catch((err) => {
      console.error("No se pudo preparar la base:", err);
      process.exitCode = 1;
    });
}
