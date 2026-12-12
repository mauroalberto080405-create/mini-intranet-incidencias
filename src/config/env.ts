// Lee y valida las variables de entorno una sola vez y las expone tipadas.
// Similar a IConfiguration / appsettings en ASP.NET Core, o a Settings de pydantic en FastAPI.
// Si falta algo obligatorio, la app falla al arrancar con un mensaje claro y no a mitad de una petición.
import "dotenv/config";
import { z } from "./zod";

const puerto = z.coerce.number().int().min(1).max(65535);

const resultado = z
  .object({
    PORT: puerto.default(3000),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    JWT_SECRET: z.string().min(32), // con una clave corta se podría adivinar la firma
    DB_HOST: z.string().min(1).default("localhost"),
    DB_PORT: puerto.default(1433),
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string().min(1),
    DB_NAME: z.string().min(1),
    DB_NAME_TEST: z.string().min(1).default("IncidenciasTest"),
    DB_TRUST_CERT: z.enum(["true", "false"]).default("false"),
  })
  // Las pruebas borran los datos: nunca pueden apuntar a la base normal.
  .refine((v) => v.DB_NAME.toLowerCase() !== v.DB_NAME_TEST.toLowerCase(), {
    path: ["DB_NAME_TEST"],
    message: "Debe ser distinta de DB_NAME",
  })
  .safeParse(process.env);

if (!resultado.success) {
  throw new Error(`Variables de entorno inválidas (mira .env.example):\n${z.prettifyError(resultado.error)}`);
}
const v = resultado.data;

export const env = {
  port: v.PORT,
  nodeEnv: v.NODE_ENV,
  jwtSecret: v.JWT_SECRET,
  db: {
    host: v.DB_HOST,
    port: v.DB_PORT,
    user: v.DB_USER,
    password: v.DB_PASSWORD,
    name: v.NODE_ENV === "test" ? v.DB_NAME_TEST : v.DB_NAME,
    trustCert: v.DB_TRUST_CERT === "true",
  },
} as const;
