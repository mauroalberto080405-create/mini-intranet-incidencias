// Configuración de pm2: mantiene la API en marcha y la reinicia si se cae.
// Hace el papel de un servicio de systemd, o de IIS para una app .NET en Windows.
module.exports = {
  apps: [
    {
      name: "incidencias-api",
      script: "dist/server.js", // el JavaScript compilado, no el TypeScript
      cwd: __dirname, // para que encuentre el archivo .env
      env: { NODE_ENV: "production" }, // tiene prioridad sobre el NODE_ENV de .env
      max_memory_restart: "300M",
      kill_timeout: 5000, // ms para cerrar peticiones y el pool antes de forzar el cierre
      time: true, // añade la fecha a los logs
    },
  ],
};
