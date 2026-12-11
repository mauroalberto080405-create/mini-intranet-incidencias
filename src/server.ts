// Punto de entrada: pone a escuchar la app. Equivale a app.Run() en Program.cs o a `uvicorn main:app`.
import { app } from "./app";
import { env } from "./config/env";
import { cerrarPool, getPool } from "./db/pool";

const server = app.listen(env.port, () => {
  console.log(`API escuchando en http://localhost:${env.port} (${env.nodeEnv})`);
});

// Conexión a la base al arrancar, solo para avisar pronto si algo va mal.
// Si falla, la API sigue viva: /api/health responde 503 y se reintenta en cada petición.
getPool()
  .then(() => console.log(`Conectado a SQL Server (base "${env.db.name}")`))
  .catch((err) => console.error("No se pudo conectar a SQL Server:", err.message));

// Apagado ordenado (Ctrl+C o `pm2 stop`): deja terminar las peticiones en curso y cierra el pool.
function apagar(senal: string) {
  console.log(`${senal} recibido, cerrando servidor...`);
  server.close(async () => {
    await cerrarPool().catch((err) => console.error("Error al cerrar el pool:", err));
    process.exit(0);
  });
}
process.on("SIGINT", () => apagar("SIGINT"));
process.on("SIGTERM", () => apagar("SIGTERM"));
