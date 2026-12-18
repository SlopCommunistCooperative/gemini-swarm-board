import fs from "node:fs";
import path from "node:path";
import type { AuditEntry } from "../types.js";

export class AuditLogger {
  private readonly enabled: boolean;
  private readonly stateDir: string | null;
  private readonly logPath: string | null;

  constructor(stateDir: string | null | undefined, enabled = true) {
    this.enabled = enabled && Boolean(stateDir);
    this.stateDir = stateDir || null;
    this.logPath = stateDir ? path.join(stateDir, "audit.jsonl") : null;
  }

  getLogPath(): string | null {
    return this.logPath;
  }

  write(entry: AuditEntry): void {
    if (!this.enabled || !this.logPath || !this.stateDir) return;
    try {
      fs.mkdirSync(this.stateDir, { recursive: true, mode: 0o700 });
      const record = {
        ts: new Date().toISOString(),
        ...entry,
      };
      fs.appendFileSync(this.logPath, `${JSON.stringify(record)}\n`, {
        encoding: "utf8",
        mode: 0o600,
      });
    } catch {
      // Never break tool execution due to audit log I/O errors
    }
  }
}
