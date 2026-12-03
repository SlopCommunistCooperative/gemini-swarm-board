import tls from "node:tls";

function b64(str) {
  return Buffer.from(String(str), "utf8").toString("base64");
}

function encodeHeaderUtf8(str) {
  return `=?UTF-8?B?${b64(str)}?=`;
}

export function getMailerConfig(env = process.env) {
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

export async function sendTriggerEmail({ subject, text, env = process.env }) {
  const cfg = getMailerConfig(env);
  if (!cfg.configured) {
    throw new Error("SMTP is not configured. Set SWARM_SMTP_USER, SWARM_SMTP_PASS, and SWARM_TRIGGER_TO in swarm.env.");
  }

  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host, timeout: 15_000 });
    let buffer = "";
    let step = 0;

    const sendLine = (line) => socket.write(line + "\r\n");

    const mimeMsg = [
      `From: Swarm Board <${cfg.user}>`,
      `To: <${cfg.to}>`,
      `Subject: ${encodeHeaderUtf8(subject)}`,
      `Date: ${new Date().toUTCString()}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/plain; charset=UTF-8`,
      `Content-Transfer-Encoding: base64`,
      ``,
      b64(text),
      `.`,
    ].join("\r\n");

    const commands = [
      () => sendLine(`EHLO gemini-swarm-board.local`),
      () => sendLine(`AUTH LOGIN`),
      () => sendLine(b64(cfg.user)),
      () => sendLine(b64(cfg.pass)),
      () => sendLine(`MAIL FROM:<${cfg.user}>`),
      () => sendLine(`RCPT TO:<${cfg.to}>`),
      () => sendLine(`DATA`),
      () => socket.write(mimeMsg + "\r\n"),
      () => sendLine(`QUIT`),
    ];

    socket.on("timeout", () => {
      socket.destroy();
      reject(new Error("SMTP connection timed out"));
    });
    socket.on("error", (err) => reject(err));
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split("\r\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line || /^\d{3}-/.test(line)) continue;
        const code = Number(line.slice(0, 3));
        if (code >= 400) {
          socket.destroy();
          reject(new Error(`SMTP error (${code}): ${line}`));
          return;
        }
        if (step < commands.length) {
          commands[step++]();
        } else {
          socket.end();
          resolve({ ok: true, to: cfg.to, subject });
        }
      }
    });
  });
}
