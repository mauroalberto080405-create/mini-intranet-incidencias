// Pool de conexiones: abrir una conexión es lento, así que se mantienen varias abiertas y se reutilizan.
// EF Core hace lo mismo por debajo; en FastAPI sería el create_engine() de SQLAlchemy.
import sql from "mssql";
import { env } from "../config/env";

let poolPromesa: Promise<sql.ConnectionPool> | null = null;

export function configDb(database: string): sql.config {
  return {
    server: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database,
    connectionTimeout: 5000,
    pool: { min: 0, max: 10, idleTimeoutMillis: 30000 },
    options: {
      encrypt: true,
      // El contenedor usa un certificado autofirmado. Solo se acepta si se pide en .env.
      trustServerCertificate: env.db.trustCert,
    },
  };
}

// Se conecta la primera vez que se usa y después devuelve siempre el mismo pool.
// Se guarda la PROMESA (no el pool) para que dos peticiones simultáneas no abran dos pools.
export function getPool(): Promise<sql.ConnectionPool> {
  if (!poolPromesa) {
    const pool = new sql.ConnectionPool(configDb(env.db.name));
    pool.on("error", (err) => console.error("[DB] Error en el pool", err));
    poolPromesa = pool.connect().catch((err) => {
      poolPromesa = null; // permite reintentar en la siguiente petición
      throw err;
    });
  }
  return poolPromesa;
}

export async function cerrarPool(): Promise<void> {
  const promesa = poolPromesa;
  poolPromesa = null;
  if (promesa) await (await promesa).close();
}
