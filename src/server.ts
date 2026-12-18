import crypto from "node:crypto";
import http from "node:http";
import { OAuthProvider } from "./auth/oauth-provider.js";
import { AuditLogger } from "./infra/audit.js";
import { loadConfig } from "./infra/config.js";
import {
  HttpBodyError,
  isRecord,
  isSecureRequest,
  parseCookies,
  parseFormOrJson,
  parseJsonBody,
  readHeader,
  readRequestBody,
  sendHtml,
  sendJson,
  setCorsHeaders,
  timingSafeEqualStr,
} from "./infra/http.js";
import {
  buildDispatchEmail,
  sendTriggerEmail as defaultSendTriggerEmail,
  getMailerConfig,
} from "./infra/mailer.js";
import { SwarmMcpRouter } from "./mcp/router.js";
import { SwarmStore } from "./store/swarm-store.js";
import type { HealthPayload, JsonRpcResponse, SwarmConfig, TriggerEmailSender } from "./types.js";
import {
  buildDashboardHeaders,
  buildLangCookieHeader,
  buildSoloHeaders,
  buildThemeCookieHeader,
  pickPrefs,
  renderConsentPage,
  renderDashboardPage,
  renderErrorPage,
  renderLoginPage,
  sanitizeRedirectPath,
} from "./ui/index.js";
import type { SwarmUiRenderer } from "./ui-contract.js";

const DEFAULT_UI_RENDERER: SwarmUiRenderer = {
  pickPrefs,
  renderDashboardPage,
  renderLoginPage,
  renderConsentPage,
  renderErrorPage,
};

export interface CreateSwarmServerOptions {
  env?: NodeJS.ProcessEnv;
  config?: SwarmConfig;
  sendTriggerEmail?: TriggerEmailSender;
  ui?: SwarmUiRenderer;
}

export interface SwarmServerInstance {
  server: http.Server;
  config: SwarmConfig;
  store: SwarmStore;
  auditLogger: AuditLogger;
  oauthProvider: OAuthProvider;
  mcpRouter: SwarmMcpRouter;
  close: () => Promise<void>;
}

function randomNonce(): string {
  return crypto.randomBytes(16).toString("base64url");
}

function soloPageHeaders(cspNonce: string): http.OutgoingHttpHeaders {
  return buildSoloHeaders(cspNonce);
}

function dashboardPageHeaders(cspNonce: string): http.OutgoingHttpHeaders {
  return buildDashboardHeaders(cspNonce);
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asString(value: unknown): string {
  return typeof value === "string"
    ? value
    : value === undefined || value === null
      ? ""
      : String(value);
}

function asStringArray(value: unknown): string[] | undefined {
  return Array.isArray(value) ? value.map(String) : undefined;
}

export function createSwarmServer(options: CreateSwarmServerOptions = {}): SwarmServerInstance {
  const config = options.config ?? loadConfig(options.env ?? process.env);
  const triggerEmailSender = options.sendTriggerEmail ?? defaultSendTriggerEmail;
  const ui = options.ui ?? DEFAULT_UI_RENDERER;

  const auditLogger = new AuditLogger(config.stateDir, config.auditEnabled);
  const store = new SwarmStore(config.stateDir);
  const mcpRouter = new SwarmMcpRouter({
    store,
    auditLogger,
    sendTriggerEmail: (params) => triggerEmailSender({ ...params, env: params.env ?? config.env }),
    publicUrl: config.publicUrl,
  });

  const oauthEnv: NodeJS.ProcessEnv = {
    ...config.env,
    HOST_REPL_OAUTH_ENABLED: "1",
    HOST_REPL_OAUTH_PASSWORD: config.env.SWARM_PASSWORD || config.env.HOST_REPL_OAUTH_PASSWORD,
    HOST_REPL_OAUTH_CLIENT_ID:
      config.env.SWARM_OAUTH_CLIENT_ID || config.env.HOST_REPL_OAUTH_CLIENT_ID,
    HOST_REPL_OAUTH_CLIENT_SECRET:
      config.env.SWARM_OAUTH_CLIENT_SECRET || config.env.HOST_REPL_OAUTH_CLIENT_SECRET,
  };

  const oauthProvider = new OAuthProvider({
    stateDir: config.stateDir,
    auditLogger,
    publicUrl: config.publicUrl,
    defaultOrigin: config.defaultOrigin,
    env: oauthEnv,
    ui,
  });

  const uiPassword = oauthProvider.password;
  const uiSessions = new Set<string>();
  const mcpSessions = new Map<string, number>();
  const activeTimers = new Set<ReturnType<typeof setInterval>>();
  const activeUnsubscribes = new Set<() => void>();
  const activeSseResponses = new Set<http.ServerResponse>();

  const isUiAuthed = (req: http.IncomingMessage): boolean => {
    const cookies = parseCookies(readHeader(req, "cookie"));
    return Boolean(cookies.swarm_sid && uiSessions.has(cookies.swarm_sid));
  };

  const handlePrefsPost = async (
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ): Promise<void> => {
    let params: Record<string, string>;
    try {
      const raw = await readRequestBody(req);
      params = parseFormOrJson(req, raw);
    } catch (err) {
      const status = err instanceof HttpBodyError ? err.statusCode : 400;
      sendJson(res, status, { error: "Invalid request body" });
      return;
    }

    const secure = isSecureRequest(req, config.publicUrl);
    const setCookies: string[] = [];

    if (params.lang === "en" || params.lang === "zh") {
      setCookies.push(buildLangCookieHeader(params.lang, { secure }));
    }
    if (params.theme === "light" || params.theme === "dark" || params.theme === "system") {
      setCookies.push(buildThemeCookieHeader(params.theme, { secure }));
    } else if (Object.hasOwn(params, "theme") && params.theme === "") {
      setCookies.push(buildThemeCookieHeader("system", { secure }));
    }

    const contentType = (readHeader(req, "content-type") ?? "").toLowerCase();
    const accept = (readHeader(req, "accept") ?? "").toLowerCase();
    const headers: http.OutgoingHttpHeaders = { "Cache-Control": "no-store" };
    if (setCookies.length > 0) {
      headers["Set-Cookie"] = setCookies;
    }

    if (
      contentType.includes("application/json") ||
      (accept.includes("application/json") && !params.redirect && !params.return_to)
    ) {
      res.writeHead(204, headers);
      res.end();
      return;
    }

    const location = sanitizeRedirectPath(params.redirect ?? params.return_to, "/");
    res.writeHead(303, { ...headers, Location: location });
    res.end();
  };

  const handleMcpRequest = async (
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ): Promise<void> => {
    if (!oauthProvider.validateAccessToken(req)) {
      res.writeHead(401, {
        "Content-Type": "text/plain",
        "WWW-Authenticate": oauthProvider.getWwwAuthenticateHeader(req),
      });
      res.end("Unauthorized");
      return;
    }

    if (req.method === "GET") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      res.write(": connected\n\n");
      activeSseResponses.add(res);
      const keepAlive = setInterval(() => {
        if (!res.writableEnded) res.write(": ping\n\n");
      }, 25_000);
      keepAlive.unref();
      activeTimers.add(keepAlive);
      req.on("close", () => {
        clearInterval(keepAlive);
        activeTimers.delete(keepAlive);
        activeSseResponses.delete(res);
      });
      return;
    }

    if (req.method === "DELETE") {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === "POST") {
      let raw: string;
      try {
        raw = await readRequestBody(req);
      } catch (err) {
        const status = err instanceof HttpBodyError ? err.statusCode : 400;
        sendJson(res, status, {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error" },
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        sendJson(res, 400, {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error" },
        });
        return;
      }

      const isBatch = Array.isArray(parsed);
      const messages: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
      let sessionId = readHeader(req, "mcp-session-id");
      if (messages.some((item) => isRecord(item) && item.method === "initialize")) {
        sessionId = crypto.randomUUID();
        mcpSessions.set(sessionId, Date.now());
      }

      const responses: JsonRpcResponse[] = [];
      for (const message of messages) {
        const response = await mcpRouter.handleMessage(message);
        if (response !== null) responses.push(response);
      }

      const headers: http.OutgoingHttpHeaders = sessionId ? { "Mcp-Session-Id": sessionId } : {};
      if (responses.length === 0) {
        res.writeHead(202, headers);
        res.end();
        return;
      }
      sendJson(res, 200, isBatch ? responses : responses[0], headers);
      return;
    }

    res.writeHead(405, { "Content-Type": "text/plain", Allow: "GET, POST, DELETE, OPTIONS" });
    res.end("Method Not Allowed");
  };

  const handleApiRequest = async (
    req: http.IncomingMessage,
    res: http.ServerResponse,
    pathname: string,
  ): Promise<void> => {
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
      activeSseResponses.add(res);
      const unsubscribe = store.subscribe((evt) => {
        if (!res.writableEnded) res.write(`data: ${JSON.stringify(evt)}\n\n`);
      });
      activeUnsubscribes.add(unsubscribe);
      const keepAlive = setInterval(() => {
        if (!res.writableEnded) res.write(": ping\n\n");
      }, 20_000);
      keepAlive.unref();
      activeTimers.add(keepAlive);
      req.on("close", () => {
        unsubscribe();
        activeUnsubscribes.delete(unsubscribe);
        clearInterval(keepAlive);
        activeTimers.delete(keepAlive);
        activeSseResponses.delete(res);
      });
      return;
    }

    try {
      if (pathname === "/api/boards" && req.method === "GET") {
        sendJson(res, 200, { boards: store.listBoards() });
        return;
      }

      if (pathname === "/api/boards" && req.method === "POST") {
        const body = parseJsonBody(await readRequestBody(req));
        const board = store.createBoard({
          title: asString(body.title),
          goal: asOptionalString(body.goal),
          id: asOptionalString(body.id) ?? null,
        });
        sendJson(res, 201, board);
        return;
      }

      const boardMatch = pathname.match(/^\/api\/boards\/([^/]+)$/);
      if (boardMatch?.[1] && req.method === "GET") {
        const boardId = decodeURIComponent(boardMatch[1]);
        sendJson(res, 200, store.getBoardSnapshot(boardId));
        return;
      }

      const msgMatch = pathname.match(/^\/api\/boards\/([^/]+)\/messages$/);
      if (msgMatch?.[1] && req.method === "POST") {
        const boardId = decodeURIComponent(msgMatch[1]);
        const body = parseJsonBody(await readRequestBody(req));
        const msg = store.sendMessage({
          board_id: boardId,
          from: asString(body.from),
          to: asOptionalString(body.to),
          content: asString(body.content),
          task_id: asOptionalString(body.task_id) ?? null,
        });
        sendJson(res, 201, msg);
        return;
      }

      const dispatchMatch = pathname.match(/^\/api\/boards\/([^/]+)\/dispatch$/);
      if (dispatchMatch?.[1] && req.method === "POST") {
        const boardId = decodeURIComponent(dispatchMatch[1]);
        const body = parseJsonBody(await readRequestBody(req));
        const task = store.addTask({
          board_id: boardId,
          title: asString(body.title),
          description: asOptionalString(body.description),
          role: asOptionalString(body.role) || "lead",
          depends_on: asStringArray(body.depends_on),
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
          const { subject, text } = buildDispatchEmail({
            task,
            publicUrl: config.publicUrl,
            instructions: task.description || task.title,
          });
          await triggerEmailSender({ subject, text, env: config.env });
          emailSent = true;
        }
        sendJson(res, 201, { ok: true, task, email_sent: emailSent });
        return;
      }

      const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
      if (taskMatch?.[1] && (req.method === "PATCH" || req.method === "PUT")) {
        const taskId = decodeURIComponent(taskMatch[1]);
        const body = parseJsonBody(await readRequestBody(req));
        const task = store.updateTask({
          task_id: taskId,
          status: asOptionalString(body.status),
          notes: body.notes !== undefined ? asString(body.notes) : undefined,
          artifacts: asStringArray(body.artifacts),
          assignee:
            body.assignee === undefined
              ? undefined
              : body.assignee === null
                ? null
                : asString(body.assignee),
          agent_name: asOptionalString(body.agent_name) || "@human",
        });
        sendJson(res, 200, { ok: true, task });
        return;
      }

      const taskDispatchMatch = pathname.match(/^\/api\/tasks\/([^/]+)\/dispatch$/);
      if (taskDispatchMatch?.[1] && req.method === "POST") {
        const taskId = decodeURIComponent(taskDispatchMatch[1]);
        const task = store.getTask(taskId);
        const { subject, text } = buildDispatchEmail({
          task,
          publicUrl: config.publicUrl,
          instructions: task.description || task.title,
        });
        await triggerEmailSender({ subject, text, env: config.env });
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
      const status = err instanceof HttpBodyError ? err.statusCode : 400;
      const message = err instanceof Error ? err.message : String(err);
      sendJson(res, status, { error: message });
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not Found");
  };

  const server = http.createServer(async (req, res) => {
    setCorsHeaders(res);
    const url = new URL(req.url || "/", config.defaultOrigin);
    const { pathname } = url;

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    if (pathname === "/health" && req.method === "GET") {
      const payload: HealthPayload = {
        ok: true,
        service: "gemini-swarm-board",
        boards: store.listBoards().length,
        smtp_configured: getMailerConfig(config.env).configured,
        oauth: oauthProvider.getStats(),
      };
      sendJson(res, 200, payload);
      return;
    }

    if (pathname === "/prefs" && req.method === "POST") {
      await handlePrefsPost(req, res);
      return;
    }

    if (await oauthProvider.handleRequest(req, res, url)) {
      return;
    }

    if (pathname === "/mcp") {
      await handleMcpRequest(req, res);
      return;
    }

    if (pathname === "/login" && req.method === "GET") {
      const prefs = ui.pickPrefs(readHeader(req, "accept-language"), readHeader(req, "cookie"));
      const cspNonce = randomNonce();
      const loginReturnTo = `${url.pathname}${url.search}`;
      const html = ui.renderLoginPage({ ...prefs, cspNonce, returnTo: loginReturnTo });
      sendHtml(res, 200, html, soloPageHeaders(cspNonce));
      return;
    }

    if (pathname === "/login" && req.method === "POST") {
      let raw: string;
      try {
        raw = await readRequestBody(req);
      } catch (err) {
        const status = err instanceof HttpBodyError ? err.statusCode : 400;
        const prefs = ui.pickPrefs(readHeader(req, "accept-language"), readHeader(req, "cookie"));
        const cspNonce = randomNonce();
        const html = ui.renderLoginPage({
          ...prefs,
          error: "invalid_request",
          cspNonce,
          returnTo: "/login",
        });
        sendHtml(res, status, html, soloPageHeaders(cspNonce));
        return;
      }

      const params = new URLSearchParams(raw);
      const postLoginRedirect = sanitizeRedirectPath(
        params.get("return_to") ?? params.get("redirect"),
        "/",
      );
      if (timingSafeEqualStr(params.get("password"), uiPassword)) {
        const sid = crypto.randomBytes(24).toString("base64url");
        uiSessions.add(sid);
        const secure = isSecureRequest(req, config.publicUrl);
        const securePart = secure ? "; Secure" : "";
        res.writeHead(302, {
          Location: postLoginRedirect,
          "Set-Cookie": `swarm_sid=${sid}; HttpOnly${securePart}; SameSite=Lax; Path=/; Max-Age=2592000`,
        });
        res.end();
        return;
      }

      const prefs = ui.pickPrefs(readHeader(req, "accept-language"), readHeader(req, "cookie"));
      const cspNonce = randomNonce();
      const html = ui.renderLoginPage({
        ...prefs,
        error: "wrong",
        cspNonce,
        returnTo: "/login",
      });
      sendHtml(res, 403, html, soloPageHeaders(cspNonce));
      return;
    }

    if (pathname === "/logout" && req.method === "POST") {
      const cookies = parseCookies(readHeader(req, "cookie"));
      if (cookies.swarm_sid) {
        uiSessions.delete(cookies.swarm_sid);
      }
      const secure = isSecureRequest(req, config.publicUrl);
      const securePart = secure ? "; Secure" : "";
      res.writeHead(303, {
        Location: "/login",
        "Set-Cookie": `swarm_sid=; HttpOnly${securePart}; SameSite=Lax; Path=/; Max-Age=0`,
      });
      res.end();
      return;
    }

    if (pathname === "/" && req.method === "GET") {
      if (!isUiAuthed(req)) {
        res.writeHead(302, { Location: "/login" });
        res.end();
        return;
      }
      const prefs = ui.pickPrefs(readHeader(req, "accept-language"), readHeader(req, "cookie"));
      const cspNonce = randomNonce();
      const boards = store.listBoards();
      const requestedBoardId = url.searchParams.get("board");
      const activeBoardId =
        requestedBoardId && boards.some((board) => board.id === requestedBoardId)
          ? requestedBoardId
          : (boards[0]?.id ?? null);
      const snapshot = activeBoardId ? store.getBoardSnapshot(activeBoardId) : null;
      const origin = oauthProvider.getOrigin(req);
      const html = ui.renderDashboardPage({
        ...prefs,
        cspNonce,
        initial: {
          boards,
          snapshot,
          smtpConfigured: getMailerConfig(config.env).configured,
          publicUrl: origin,
          mcpEndpoint: `${origin}/mcp`,
        },
      });
      sendHtml(res, 200, html, dashboardPageHeaders(cspNonce));
      return;
    }

    if (pathname.startsWith("/api/")) {
      await handleApiRequest(req, res, pathname);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not Found");
  });

  const close = async (): Promise<void> => {
    for (const timer of activeTimers) {
      clearInterval(timer);
    }
    activeTimers.clear();
    for (const unsubscribe of activeUnsubscribes) {
      unsubscribe();
    }
    activeUnsubscribes.clear();
    for (const sseRes of activeSseResponses) {
      if (!sseRes.writableEnded) sseRes.end();
    }
    activeSseResponses.clear();
    await new Promise<void>((resolve) => {
      if (!server.listening) {
        resolve();
        return;
      }
      server.close(() => resolve());
    });
  };

  return {
    server,
    config,
    store,
    auditLogger,
    oauthProvider,
    mcpRouter,
    close,
  };
}
