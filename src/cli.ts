#!/usr/bin/env node
import { createSwarmServer } from "./server.js";

const instance = createSwarmServer();
const { config, server } = instance;

server.listen(config.port, config.host, () => {
  console.log(
    `[swarm-board] listening on http://${config.host}:${config.port} (public: ${config.publicUrl})`,
  );
});

const shutdown = (signal: string): void => {
  console.log(`[swarm-board] shutting down (${signal})...`);
  const timer = setTimeout(() => process.exit(0), 3000);
  timer.unref();
  void instance.close().finally(() => {
    clearTimeout(timer);
    process.exit(0);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
