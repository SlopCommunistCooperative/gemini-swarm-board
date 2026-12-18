import tls from "node:tls";
import type {
  MailerConfig,
  SendTriggerEmailInput,
  SendTriggerEmailResult,
  SwarmTask,
} from "../types.js";

function toBase64(input: string): string {
  return Buffer.from(input, "utf8").toString("base64");
}

function encodeHeaderUtf8(input: string): string {
  return `=?UTF-8?B?${toBase64(input)}?=`;
}

export function getMailerConfig(env: NodeJS.ProcessEnv = process.env): MailerConfig {
  const host = env.SWARM_SMTP_HOST || "smtp.gmail.com";
  const port = Number(env.SWARM_SMTP_PORT || 465);
  const user = (env.SWARM_SMTP_USER || "").trim();
  const pass = (env.SWARM_SMTP_PASS || "").trim();
  const to = (env.SWARM_TRIGGER_TO || user).trim();
  return {
    configured: Boolean(user && pass && to),
    host,
    port,
    user,
    pass,
    to,
  };
}

export function buildDispatchEmail(params: {
  task: SwarmTask;
  publicUrl?: string;
  instructions?: string;
}): { subject: string; text: string } {
  const { task, publicUrl, instructions } = params;
  const subject = `[SWARM-TASK] ${task.board_id} ${task.id} ${task.title}`;
  const lines = [
    "Swarm Board Dispatch",
    `Board ID: ${task.board_id}`,
    `Task ID: ${task.id}`,
    `Role: ${task.role}`,
    `Title: ${task.title}`,
  ];
  if (publicUrl) {
    lines.push(`Board URL: ${publicUrl}`);
  }
  lines.push(
    "",
    "Instructions:",
    instructions || task.description || "(See task details on Swarm Board)",
  );
  return { subject, text: lines.join("\n") };
}

export async function sendTriggerEmail(
  params: SendTriggerEmailInput,
): Promise<SendTriggerEmailResult> {
  const { subject, text, env = process.env } = params;
  const cfg = getMailerConfig(env);
  if (!cfg.configured) {
    throw new Error(
      "SMTP is not configured. Set SWARM_SMTP_USER, SWARM_SMTP_PASS, and SWARM_TRIGGER_TO in swarm.env.",
    );
  }

  return new Promise<SendTriggerEmailResult>((resolve, reject) => {
    const socket = tls.connect({
      host: cfg.host,
      port: cfg.port,
      servername: cfg.host,
      timeout: 15_000,
    });
    let buffer = "";
    let step = 0;

    const sendLine = (line: string): void => {
      socket.write(`${line}\r\n`);
    };

    const mimeMsg = [
      `From: Swarm Board <${cfg.user}>`,
      `To: <${cfg.to}>`,
      `Subject: ${encodeHeaderUtf8(subject)}`,
      `Date: ${new Date().toUTCString()}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      toBase64(text),
      ".",
    ].join("\r\n");

    const commands: Array<() => void> = [
      () => sendLine("EHLO gemini-swarm-board.local"),
      () => sendLine("AUTH LOGIN"),
      () => sendLine(toBase64(cfg.user)),
      () => sendLine(toBase64(cfg.pass)),
      () => sendLine(`MAIL FROM:<${cfg.user}>`),
      () => sendLine(`RCPT TO:<${cfg.to}>`),
      () => sendLine("DATA"),
      () => {
        socket.write(`${mimeMsg}\r\n`);
      },
      () => sendLine("QUIT"),
    ];

    socket.on("timeout", () => {
      socket.destroy();
      reject(new Error("SMTP connection timed out"));
    });
    socket.on("error", (err) => reject(err));
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split("\r\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line || /^\d{3}-/.test(line)) continue;
        const code = Number(line.slice(0, 3));
        if (code >= 400) {
          socket.destroy();
          reject(new Error(`SMTP error (${code}): ${line}`));
          return;
        }
        const nextCommand = commands[step];
        if (nextCommand) {
          step += 1;
          nextCommand();
        } else {
          socket.end();
          resolve({ ok: true, to: cfg.to, subject });
        }
      }
    });
  });
}
