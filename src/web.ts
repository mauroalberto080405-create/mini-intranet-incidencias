// Sirve la web de Angular ya compilada desde el mismo servidor que la API.
// Al ser el mismo origen (mismo dominio y puerto), el navegador no necesita CORS
// y la web llama a /api/... igual que en desarrollo con el proxy.
// Es como app.UseStaticFiles() + MapFallbackToFile("index.html") en ASP.NET Core.
import { existsSync } from "node:fs";
import path from "node:path";
import express, { Router } from "express";

export function rutasWeb(carpeta: string): Router {
  const router = Router();

  if (!existsSync(path.join(carpeta, "index.html"))) {
    console.warn(`[WEB] No hay web compilada en ${carpeta}: solo se sirve la API. (cd frontend && npm run build)`);
    return router;
  }

  // Archivos JS/CSS: Angular pone un hash en el nombre (main-HYAMHOSX.js), así que nunca cambian
  // y el navegador los puede guardar un año. index.html no, para que cada despliegue se vea al momento.
  router.use(
    express.static(carpeta, {
      index: false,
      setHeaders: (res, archivo) => {
        const conHash = /-[\w-]{8}\.(js|css|woff2)$/.test(archivo);
        res.setHeader("Cache-Control", conHash ? "public, max-age=31536000, immutable" : "no-cache");
      },
    }),
  );

  // Cualquier otra URL de la web (/incidencias/5, /panel...) devuelve index.html
  // y el router de Angular decide qué pantalla mostrar. Las de /api siguen hasta el 404 en JSON.
  router.use((req, res, next) => {
    const esPaginaWeb = (req.method === "GET" || req.method === "HEAD") && !req.path.startsWith("/api") && req.accepts("html");
    if (!esPaginaWeb) return next();
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(carpeta, "index.html"));
  });

  return router;
}
