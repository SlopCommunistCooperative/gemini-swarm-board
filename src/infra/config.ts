import os from "node:os";
import path from "node:path";
import type { SwarmConfig } from "../types.js";

function parsePort(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) return fallback;
  return parsed;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): SwarmConfig {
  const host = env.SWARM_HOST?.trim() || "127.0.0.1";
  const port = parsePort(env.SWARM_PORT, 18767);
  const stateDir =
    env.SWARM_STATE_DIR?.trim() || path.join(os.homedir(), ".local", "share", "gemini-swarm-board");
  const configuredPublicUrl = env.SWARM_PUBLIC_URL?.trim()
    ? env.SWARM_PUBLIC_URL.trim().replace(/\/+$/, "")
    : null;
  const displayHost = host === "0.0.0.0" ? "127.0.0.1" : host;
  const publicUrl = configuredPublicUrl || `http://${displayHost}:${port}`;
  const defaultOrigin = `http://${host}:${port}`;
  const auditEnabled = env.SWARM_AUDIT !== "0";

  return {
    host,
    port,
    stateDir,
    publicUrl,
    configuredPublicUrl,
    defaultOrigin,
    auditEnabled,
    env,
  };
}
