import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { registerAtlasRoutes } from "../atlas/routes";

const LEGACY_PAGES =
  /^\/(?:deals(?:\/[^/]+)?|search|compare|regions|watchlist|updates|methodology|privacy|404)\/?$/;

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.use((req, res, next) => {
    try {
      decodeURI(req.path);
    } catch {
      return res
        .status(400)
        .type("html")
        .send(
          "<!doctype html><html lang='en'><title>Invalid request — Deal Atlas</title><h1>This link could not be read.</h1><p>Please return to the directory and try again.</p><a href='/'>Browse offers</a></html>"
        );
    }
    next();
  });
  // Chinese is the default edition; legacy unprefixed pages were English and stay reachable.
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const query = req.originalUrl.slice(req.path.length);
    if (req.path === "/") return res.redirect(302, "/zh" + query);
    if (LEGACY_PAGES.test(req.path))
      return res.redirect(301, "/en" + req.path.replace(/\/$/, "") + query);
    if (/^\/(zh|en)\/$/.test(req.path))
      return res.redirect(301, req.path.slice(0, 3) + query);
    next();
  });
  // This app accepts small structured records, not arbitrary file uploads.
  app.use(express.json({ limit: "256kb" }));
  app.use(express.urlencoded({ limit: "256kb", extended: true }));
  // Local copies of the official covers, used only when running outside Manus hosting
  // (the platform serves /manus-storage/ itself in Preview and production).
  const localCovers = path.resolve(".local-covers");
  if (fs.existsSync(localCovers))
    app.use("/manus-storage", express.static(localCovers, { fallthrough: false, maxAge: "1d" }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send(publicPlatformScript());
  });
  registerAtlasRoutes(app);
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "API route not found." })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  app.use(
    (
      error: unknown,
      req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error(
        "[Atlas] Page request failed:",
        error instanceof Error ? error.message : "Unknown error"
      );
      if (res.headersSent) {
        res.end();
        return;
      }
      const rawStatus =
        error && typeof error === "object" && "status" in error
          ? Number(error.status)
          : 500;
      const status =
        Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus < 500
          ? rawStatus
          : 500;
      if (req.path.startsWith("/api/"))
        res.status(status).json({
          error: "This request could not be completed. Please try again.",
        });
      else if (req.path.startsWith("/en"))
        res
          .status(status)
          .type("html")
          .send(
            "<!doctype html><html lang='en'><title>Unable to open page — Deal Atlas</title><h1>This page could not be opened.</h1><p>Please retry or return to the directory.</p><a href='/en'>Browse offers</a></html>"
          );
      else
        res
          .status(status)
          .type("html")
          .send(
            "<!doctype html><html lang='zh-CN'><title>页面暂时无法打开 — 优惠地图 Deal Atlas</title><h1>这个页面暂时无法打开。</h1><p>请重试，或返回优惠目录。</p><a href='/zh'>浏览优惠</a></html>"
          );
    }
  );

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid PORT");
  server.on("error", error => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, process.env.HOST || "0.0.0.0", () =>
    console.log(`Server listening on port ${port}`)
  );
}

startServer().catch(error => {
  console.error(error);
  process.exit(1);
});
