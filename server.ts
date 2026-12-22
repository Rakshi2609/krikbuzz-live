import "dotenv/config";
import http from "node:http";
import express from "express";
import next from "next";
import { authRouter } from "./src/server/routes/auth";
import { matchesRouter } from "./src/server/routes/matches";
import { startDemoSimulator } from "./src/server/services/simulator";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT) || 7860;
const hostname = "0.0.0.0";

async function main() {
  const nextApp = next({ dev, hostname, port });
  const handle = nextApp.getRequestHandler();

  await nextApp.prepare();

  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/matches", matchesRouter);

  // Hand all remaining routes to Next.js.
  app.use((req, res) => {
    return handle(req, res);
  });

  const server = http.createServer(app);

  server.listen(port, hostname, () => {
    console.log(`> Krikbuzz Live listening on http://${hostname}:${port}`);
    void startDemoSimulator().catch((err) => {
      console.error("[startup] Failed to start demo simulator:", err);
    });
  });
}

main().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
