// Lee variables de entorno una sola vez y las expone tipadas.
// Similar a IConfiguration / appsettings en ASP.NET Core, o a Settings de pydantic en FastAPI.
// Si falta algo obligatorio, la app falla al arrancar con un mensaje claro y no a mitad de una petición.
import "dotenv/config";

function leerPuerto(nombre: string, porDefecto: number): number {
  const valor = process.env[nombre];
  const n = Number(valor ?? porDefecto);
  if (!Number.isInteger(n) || n <= 0 || n > 65535) {
    throw new Error(`${nombre} inválido: "${valor}"`);
  }
  return n;
}

function requerida(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre} (mira .env.example)`);
  return valor;
}

export const env = {
  port: leerPuerto("PORT", 3000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  db: {
    host: process.env.DB_HOST ?? "localhost",
    port: leerPuerto("DB_PORT", 1433),
    user: requerida("DB_USER"),
    password: requerida("DB_PASSWORD"),
    name: requerida("DB_NAME"),
    trustCert: process.env.DB_TRUST_CERT === "true",
  },
} as const;
