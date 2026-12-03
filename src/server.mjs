import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { AuditLogger } from "./audit.mjs";
import { getMailerConfig, sendTriggerEmail } from "./mailer.mjs";
import { SwarmMcpRouter } from "./mcp.mjs";
import { OAuthProvider } from "./oauth.mjs";
import { SwarmStore } from "./store.mjs";
import { renderAppHtml, renderLoginHtml } from "./ui.mjs";

const HOST = process.env.SWARM_HOST || "127.0.0.1";
const PORT = Number(process.env.SWARM_PORT || 18767);
const STATE_DIR = process.env.SWARM_STATE_DIR || path.join(os.homedir(), ".local", "share", "gemini-swarm-board");
const PUBLIC_URL = (process.env.SWARM_PUBLIC_URL || `http://${HOST === "0.0.0.0" ? "127.0.0.1" : HOST}:${PORT}`).replace(/\/+$/, "");

const auditLogger = new AuditLogger(STATE_DIR, true);
const store = new SwarmStore(STATE_DIR);
const mcpRouter = new SwarmMcpRouter({ store, auditLogger, sendTriggerEmail, publicUrl: PUBLIC_URL });
const oauthProvider = new OAuthProvider({
  stateDir: STATE_DIR,
  auditLogger,
  publicUrl: PUBLIC_URL,
  defaultOrigin: `http://${HOST}:${PORT}`,
  env: {
    ...process.env,
    HOST_REPL_OAUTH_ENABLED: "1",
    HOST_REPL_OAUTH_PASSWORD: process.env.SWARM_PASSWORD || process.env.HOST_REPL_OAUTH_PASSWORD,
    HOST_REPL_OAUTH_CLIENT_ID: process.env.SWARM_OAUTH_CLIENT_ID || process.env.HOST_REPL_OAUTH_CLIENT_ID,
    HOST_REPL_OAUTH_CLIENT_SECRET: process.env.SWARM_OAUTH_CLIENT_SECRET || process.env.HOST_REPL_OAUTH_CLIENT_SECRET,
  },
});

const UI_PASSWORD = oauthProvider.password;
const UI_SESSIONS = new Set();
const MCP_SESSIONS = new Map();

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseCookies(req) {
  const raw = req.headers["cookie"] || "";
  const out = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function isUiAuthed(req) {
  const c = parseCookies(req);
  return Boolean(c.swarm_sid && UI_SESSIONS.has(c.swarm_sid));
}

async function readBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 2 * 1024 * 1024) throw new Error("Payload Too Large");
  }
  return body;
}

function sendJson(res, status, data, extra = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra });
  res.end(JSON.stringify(data));
}

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Accept, Mcp-Session-Id, MCP-Protocol-Version");
  res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id, WWW-Authenticate");
}

const server = http.createServer(async (req, res) => {
  setCors(res);
  const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const pathname = url.pathname;

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname === "/health" && req.method === "GET") {
    sendJson(res, 200, {
      ok: true,
      service: "gemini-swarm-board",
      boards: store.listBoards().length,
      smtp_configured: getMailerConfig().configured,
      oauth: oauthProvider.getStats(),
    });
    return;
  }

  if (await oauthProvider.handleRequest(req, res, url)) return;

  // MCP endpoint
  if (pathname === "/mcp") {
    if (!oauthProvider.validateAccessToken(req)) {
      res.writeHead(401, {
        "Content-Type": "text/plain",
        "WWW-Authenticate": oauthProvider.getWwwAuthenticateHeader(req),
      });
      res.end("Unauthorized");
      return;
    }
    if (req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      res.write(": connected\n\n");
      const ka = setInterval(() => { if (!res.writableEnded) res.write(": ping\n\n"); }, 25_000);
      req.on("close", () => clearInterval(ka));
      return;
    }
    if (req.method === "DELETE") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method === "POST") {
      const raw = await readBody(req);
      let parsed;
      try { parsed = JSON.parse(raw); } catch {
        sendJson(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
        return;
      }
      const isBatch = Array.isArray(parsed);
      const msgs = isBatch ? parsed : [parsed];
      let sid = req.headers["mcp-session-id"];
      if (msgs.some((m) => m?.method === "initialize")) {
        sid = crypto.randomUUID();
        MCP_SESSIONS.set(sid, Date.now());
      }
      const responses = [];
      for (const m of msgs) {
        const r = await mcpRouter.handleMessage(m);
        if (r !== null) responses.push(r);
      }
      const headers = sid ? { "Mcp-Session-Id": sid } : {};
      if (responses.length === 0) {
        res.writeHead(202, headers);
        res.end();
        return;
      }
      sendJson(res, 200, isBatch ? responses : responses[0], headers);
      return;
    }
  }

  // Web UI Auth
  if (pathname === "/login" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(renderLoginHtml());
    return;
  }
  if (pathname === "/login" && req.method === "POST") {
    const raw = await readBody(req);
    const params = new URLSearchParams(raw);
    if (timingSafeEqualStr(params.get("password"), UI_PASSWORD)) {
      const sid = crypto.randomBytes(24).toString("base64url");
      UI_SESSIONS.add(sid);
      res.writeHead(302, {
        Location: "/",
        "Set-Cookie": `swarm_sid=${sid}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`,
      });
      res.end();
      return;
    }
    res.writeHead(403, { "Content-Type": "text/html; charset=utf-8" });
    res.end(renderLoginHtml("密码错误"));
    return;
  }

  if (pathname === "/" && req.method === "GET") {
    if (!isUiAuthed(req)) {
      res.writeHead(302, { Location: "/login" });
      res.end();
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(renderAppHtml({ smtpConfigured: getMailerConfig().configured }));
    return;
  }

  // Web UI API (requires login cookie)
  if (pathname.startsWith("/api/")) {
    if (!isUiAuthed(req)) {
      sendJson(res, 401, { error: "Unauthorized" });
      return;
    }
    if (pathname === "/api/events" && req.method === "GET") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });
      res.write(": connected\n\n");
      const unsub = store.subscribe((evt) => {
        if (!res.writableEnded) res.write(`data: ${JSON.stringify(evt)}\n\n`);
      });
      const ka = setInterval(() => { if (!res.writableEnded) res.write(": ping\n\n"); }, 20_000);
      req.on("close", () => { unsub(); clearInterval(ka); });
      return;
    }
    try {
      if (pathname === "/api/boards" && req.method === "GET") {
        sendJson(res, 200, { boards: store.listBoards() });
        return;
      }
      if (pathname === "/api/boards" && req.method === "POST") {
        const body = JSON.parse(await readBody(req));
        sendJson(res, 201, store.createBoard(body));
        return;
      }
      const mBoard = pathname.match(/^\/api\/boards\/([^/]+)$/);
      if (mBoard && req.method === "GET") {
        sendJson(res, 200, store.getBoardSnapshot(decodeURIComponent(mBoard[1])));
        return;
      }
      const mMsg = pathname.match(/^\/api\/boards\/([^/]+)\/messages$/);
      if (mMsg && req.method === "POST") {
        const body = JSON.parse(await readBody(req));
        sendJson(res, 201, store.sendMessage({ board_id: decodeURIComponent(mMsg[1]), ...body }));
        return;
      }
      const mDispatch = pathname.match(/^\/api\/boards\/([^/]+)\/dispatch$/);
      if (mDispatch && req.method === "POST") {
        const boardId = decodeURIComponent(mDispatch[1]);
        const body = JSON.parse(await readBody(req));
        const task = store.addTask({
          board_id: boardId,
          title: body.title,
          description: body.description,
          role: body.role || "lead",
          created_by: "@human",
        });
        store.sendMessage({
          board_id: boardId,
          from: "@human",
          to: "@all",
          task_id: task.id,
          content: `派发新任务 [${task.id}] ${task.title}\n${task.description}`,
        });
        let emailSent = false;
        if (body.send_email) {
          const subject = `[SWARM-TASK] ${boardId} ${task.id} ${task.title}`;
          const text = [
            `Swarm Board Dispatch`,
            `Board ID: ${boardId}`,
            `Task ID: ${task.id}`,
            `Role: ${task.role}`,
            `Title: ${task.title}`,
            `Board URL: ${PUBLIC_URL}`,
            ``,
            `Instructions:`,
            task.description,
          ].join("\n");
          await sendTriggerEmail({ subject, text });
          emailSent = true;
        }
        sendJson(res, 201, { ok: true, task, email_sent: emailSent });
        return;
      }
      const mTask = pathname.match(/^\/api\/tasks\/([^/]+)$/);
      if (mTask && (req.method === "PATCH" || req.method === "PUT")) {
        const taskId = decodeURIComponent(mTask[1]);
        const body = JSON.parse(await readBody(req));
        const task = store.updateTask({
          task_id: taskId,
          status: body.status,
          notes: body.notes,
          artifacts: body.artifacts,
          assignee: body.assignee,
          agent_name: body.agent_name || "@human",
        });
        sendJson(res, 200, { ok: true, task });
        return;
      }
      const mTaskDispatch = pathname.match(/^\/api\/tasks\/([^/]+)\/dispatch$/);
      if (mTaskDispatch && req.method === "POST") {
        const taskId = decodeURIComponent(mTaskDispatch[1]);
        const task = store.getTask(taskId);
        const subject = `[SWARM-TASK] ${task.board_id} ${task.id} ${task.title}`;
        const text = [
          `Swarm Board Dispatch`,
          `Board ID: ${task.board_id}`,
          `Task ID: ${task.id}`,
          `Role: ${task.role}`,
          `Title: ${task.title}`,
          `Board URL: ${PUBLIC_URL}`,
          ``,
          `Instructions:`,
          task.description || task.title,
        ].join("\n");
        await sendTriggerEmail({ subject, text });
        store.sendMessage({
          board_id: task.board_id,
          from: "@human",
          to: "@all",
          task_id: task.id,
          content: `重新派发任务 [${task.id}] ${task.title}（已发送触发邮件）`,
        });
        sendJson(res, 200, { ok: true, task, email_sent: true });
        return;
      }
    } catch (err) {
      sendJson(res, 400, { error: String(err?.message || err) });
      return;
    }
  }

  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not Found");
});

server.listen(PORT, HOST, () => {
  console.log(`[swarm-board] listening on http://${HOST}:${PORT} (public: ${PUBLIC_URL})`);
});
