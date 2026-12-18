import crypto from "node:crypto";
import fs from "node:fs";
import type http from "node:http";
import path from "node:path";
import type { AuditLogger } from "../infra/audit.js";
import {
  HttpBodyError,
  isRecord,
  OAUTH_MAX_BODY_BYTES,
  parseBasicAuth,
  parseFormOrJson,
  parseJsonBody,
  readHeader,
  readRequestBody,
  sendHtml,
  sendJson,
  timingSafeEqualStr,
} from "../infra/http.js";
import type { OAuthStats } from "../types.js";
import { buildSoloHeaders } from "../ui/layout.js";
import type { SwarmUiRenderer } from "../ui-contract.js";

const AUTH_CODE_TTL_MS = 60 * 1000;
const CSRF_TTL_MS = 10 * 60 * 1000;
const DEFAULT_ACCESS_TTL_SEC = 3600;
const DEFAULT_REFRESH_TTL_SEC = 30 * 24 * 3600;

export type OAuthUiRenderer = Pick<
  SwarmUiRenderer,
  "pickPrefs" | "renderConsentPage" | "renderErrorPage"
>;

export interface OAuthClientRecord {
  client_id: string;
  client_secret: string | null;
  client_name: string;
  redirect_uris: string[];
  token_endpoint_auth_method: "none" | "client_secret_post" | "client_secret_basic";
  grant_types: string[];
  response_types: string[];
  is_static?: boolean;
  created_at: number;
}

interface AuthCodeRecord {
  code: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scope: string;
  resource: string;
  expiresAt: number;
}

interface CsrfRecord {
  expiresAt: number;
}

interface TokenRecord {
  token: string;
  clientId: string;
  scope: string;
  resource: string;
  expiresAt: number;
}

interface PersistedOAuthState {
  clients?: unknown[];
  accessTokens?: unknown[];
  refreshTokens?: unknown[];
}

type ValidatedAuthorizeResult =
  | { kind: "fatal"; fatalError: string }
  | {
      kind: "redirect_error";
      redirectError: string;
      errorDescription?: string;
      redirectUri: string;
      state: string;
    }
  | {
      kind: "ok";
      client: OAuthClientRecord;
      clientId: string;
      redirectUri: string;
      codeChallenge: string;
      codeChallengeMethod: "S256";
      scope: string;
      state: string;
      resource: string;
    };

export interface OAuthProviderOptions {
  stateDir: string | null;
  auditLogger?: AuditLogger | null;
  publicUrl?: string | null;
  defaultOrigin: string;
  env?: NodeJS.ProcessEnv;
  ui: OAuthUiRenderer;
}

function base64Url(buf: Buffer): string {
  return buf.toString("base64url");
}

function randomToken(bytes = 32): string {
  return base64Url(crypto.randomBytes(bytes));
}

function sha256Base64Url(input: string): string {
  return base64Url(crypto.createHash("sha256").update(input, "utf8").digest());
}

export function isValidRedirectUri(uri: unknown): uri is string {
  if (typeof uri !== "string") return false;
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === "https:") return true;
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "[::1]")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isAuthMethod(
  value: unknown,
): value is "none" | "client_secret_post" | "client_secret_basic" {
  return value === "none" || value === "client_secret_post" || value === "client_secret_basic";
}

function isPersistedClient(value: unknown): value is OAuthClientRecord {
  return (
    isRecord(value) &&
    typeof value.client_id === "string" &&
    Array.isArray(value.redirect_uris) &&
    typeof value.client_name === "string"
  );
}

function isPersistedToken(value: unknown): value is TokenRecord {
  return (
    isRecord(value) &&
    typeof value.token === "string" &&
    typeof value.clientId === "string" &&
    typeof value.expiresAt === "number"
  );
}

function soloHeaders(cspNonce: string): http.OutgoingHttpHeaders {
  return buildSoloHeaders(cspNonce);
}

function sendOAuthJson(
  res: http.ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders: http.OutgoingHttpHeaders = {},
): void {
  sendJson(res, status, payload, { Pragma: "no-cache", ...extraHeaders });
}

export class OAuthProvider {
  readonly enabled: boolean;
  readonly stateDir: string | null;
  readonly configuredPublicUrl: string | null;
  readonly defaultOrigin: string;
  readonly accessTokenTtlSec: number;
  readonly refreshTokenTtlSec: number;
  password: string | null = null;

  private readonly auditLogger: AuditLogger | null;
  private readonly ui: OAuthUiRenderer;
  private readonly statePath: string | null;
  private readonly passwordPath: string | null;
  private readonly clients = new Map<string, OAuthClientRecord>();
  private readonly authCodes = new Map<string, AuthCodeRecord>();
  private readonly csrfTokens = new Map<string, CsrfRecord>();
  private readonly accessTokens = new Map<string, TokenRecord>();
  private readonly refreshTokens = new Map<string, TokenRecord>();

  constructor(options: OAuthProviderOptions) {
    const env = options.env ?? process.env;
    this.enabled = env.HOST_REPL_OAUTH_ENABLED === "1" || env.HOST_REPL_OAUTH_ENABLED === "true";
    this.stateDir = options.stateDir;
    this.auditLogger = options.auditLogger ?? null;
    this.ui = options.ui;
    this.configuredPublicUrl = options.publicUrl ? options.publicUrl.replace(/\/+$/, "") : null;
    this.defaultOrigin = options.defaultOrigin.replace(/\/+$/, "");
    this.accessTokenTtlSec = Number(
      env.SWARM_OAUTH_TOKEN_TTL || env.HOST_REPL_OAUTH_TOKEN_TTL || DEFAULT_ACCESS_TTL_SEC,
    );
    this.refreshTokenTtlSec = Number(
      env.SWARM_OAUTH_REFRESH_TTL || env.HOST_REPL_OAUTH_REFRESH_TTL || DEFAULT_REFRESH_TTL_SEC,
    );

    this.statePath = options.stateDir ? path.join(options.stateDir, "oauth-state.json") : null;
    this.passwordPath = options.stateDir ? path.join(options.stateDir, "oauth_password") : null;

    if (this.enabled) {
      this.initPassword(env);
      this.loadState();
      this.registerStaticClient(env);
    }
  }

  private initPassword(env: NodeJS.ProcessEnv): void {
    const envPassword = (env.SWARM_PASSWORD || env.HOST_REPL_OAUTH_PASSWORD || "").trim();
    if (envPassword) {
      this.password = envPassword;
      return;
    }
    if (this.passwordPath && fs.existsSync(this.passwordPath)) {
      const saved = fs.readFileSync(this.passwordPath, "utf8").trim();
      if (saved) {
        this.password = saved;
        return;
      }
    }
    this.password = randomToken(18);
    if (this.passwordPath && this.stateDir) {
      fs.mkdirSync(this.stateDir, { recursive: true, mode: 0o700 });
      fs.writeFileSync(this.passwordPath, `${this.password}\n`, { mode: 0o600 });
      console.error(
        `[swarm-board] Generated approval password at ${this.passwordPath} (set SWARM_PASSWORD to override)`,
      );
    }
  }

  private registerStaticClient(env: NodeJS.ProcessEnv): void {
    const clientId = (env.SWARM_OAUTH_CLIENT_ID || env.HOST_REPL_OAUTH_CLIENT_ID || "").trim();
    if (!clientId) return;
    const clientSecret =
      (env.SWARM_OAUTH_CLIENT_SECRET || env.HOST_REPL_OAUTH_CLIENT_SECRET || "").trim() || null;
    const redirectUrisRaw = (
      env.SWARM_OAUTH_REDIRECT_URIS ||
      env.HOST_REPL_OAUTH_REDIRECT_URIS ||
      ""
    ).trim();
    const redirectUris = redirectUrisRaw
      ? redirectUrisRaw
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : [
          "https://*.googleusercontent.com/*",
          "https://*.google.com/*",
          "http://localhost/*",
          "http://127.0.0.1/*",
        ];
    const clientName =
      (env.SWARM_OAUTH_CLIENT_NAME || env.HOST_REPL_OAUTH_CLIENT_NAME || "").trim() ||
      "Configured MCP Client";

    this.clients.set(clientId, {
      client_id: clientId,
      client_secret: clientSecret,
      client_name: clientName,
      redirect_uris: redirectUris,
      token_endpoint_auth_method: clientSecret ? "client_secret_post" : "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      is_static: true,
      created_at: Date.now(),
    });
  }

  private loadState(): void {
    if (!this.statePath || !fs.existsSync(this.statePath)) return;
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(this.statePath, "utf8"));
      if (!isRecord(parsed)) return;
      const raw: PersistedOAuthState = parsed;
      const now = Date.now();
      for (const item of raw.clients ?? []) {
        if (isPersistedClient(item)) {
          this.clients.set(item.client_id, item);
        }
      }
      for (const item of raw.accessTokens ?? []) {
        if (isPersistedToken(item) && item.expiresAt > now) {
          this.accessTokens.set(item.token, item);
        }
      }
      for (const item of raw.refreshTokens ?? []) {
        if (isPersistedToken(item) && item.expiresAt > now) {
          this.refreshTokens.set(item.token, item);
        }
      }
    } catch {
      // Ignore corrupt state file and start clean
    }
  }

  private saveState(): void {
    if (!this.statePath || !this.stateDir) return;
    try {
      this.pruneExpired();
      const payload = {
        clients: Array.from(this.clients.values()).filter((client) => !client.is_static),
        accessTokens: Array.from(this.accessTokens.values()),
        refreshTokens: Array.from(this.refreshTokens.values()),
      };
      fs.mkdirSync(this.stateDir, { recursive: true, mode: 0o700 });
      const tmpPath = `${this.statePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { mode: 0o600 });
      fs.renameSync(tmpPath, this.statePath);
    } catch {
      // Never break requests on state persistence failure
    }
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.authCodes.entries()) {
      if (entry.expiresAt <= now) this.authCodes.delete(key);
    }
    for (const [key, entry] of this.csrfTokens.entries()) {
      if (entry.expiresAt <= now) this.csrfTokens.delete(key);
    }
    for (const [key, entry] of this.accessTokens.entries()) {
      if (entry.expiresAt <= now) this.accessTokens.delete(key);
    }
    for (const [key, entry] of this.refreshTokens.entries()) {
      if (entry.expiresAt <= now) this.refreshTokens.delete(key);
    }
  }

  getOrigin(req: http.IncomingMessage): string {
    if (this.configuredPublicUrl) return this.configuredPublicUrl;
    const xfProto = readHeader(req, "x-forwarded-proto");
    const xfHost = readHeader(req, "x-forwarded-host");
    const host = xfHost || readHeader(req, "host");
    if (host) {
      const proto = xfProto?.split(",")[0]?.trim() || "http";
      const cleanHost = host.split(",")[0]?.trim();
      if (cleanHost) return `${proto}://${cleanHost}`;
    }
    return this.defaultOrigin;
  }

  getWwwAuthenticateHeader(req: http.IncomingMessage): string {
    const origin = this.getOrigin(req);
    return `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`;
  }

  validateAccessToken(req: http.IncomingMessage): boolean {
    if (!this.enabled) return false;
    const auth = readHeader(req, "authorization") ?? "";
    if (!auth.startsWith("Bearer ")) return false;
    const token = auth.slice(7).trim();
    if (!token) return false;
    const record = this.accessTokens.get(token);
    if (!record) return false;
    if (record.expiresAt <= Date.now()) {
      this.accessTokens.delete(token);
      return false;
    }
    return true;
  }

  getStats(): OAuthStats {
    this.pruneExpired();
    return {
      enabled: this.enabled,
      publicUrl: this.configuredPublicUrl,
      registeredClients: this.clients.size,
      activeAccessTokens: this.accessTokens.size,
      activeRefreshTokens: this.refreshTokens.size,
    };
  }

  async handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    url: URL,
  ): Promise<boolean> {
    if (!this.enabled) return false;
    const { pathname } = url;

    if (
      (pathname === "/.well-known/oauth-protected-resource" ||
        pathname === "/.well-known/oauth-protected-resource/mcp") &&
      req.method === "GET"
    ) {
      const origin = this.getOrigin(req);
      sendOAuthJson(res, 200, {
        resource: `${origin}/mcp`,
        authorization_servers: [origin],
        bearer_methods_supported: ["header"],
        scopes_supported: ["mcp:tools"],
      });
      return true;
    }

    if (pathname === "/.well-known/oauth-authorization-server" && req.method === "GET") {
      const origin = this.getOrigin(req);
      sendOAuthJson(res, 200, {
        issuer: origin,
        authorization_endpoint: `${origin}/oauth/authorize`,
        token_endpoint: `${origin}/oauth/token`,
        registration_endpoint: `${origin}/oauth/register`,
        revocation_endpoint: `${origin}/oauth/revoke`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: [
          "none",
          "client_secret_post",
          "client_secret_basic",
        ],
        scopes_supported: ["mcp:tools"],
      });
      return true;
    }

    if (pathname === "/oauth/register" && req.method === "POST") {
      await this.handleRegister(req, res);
      return true;
    }

    if (pathname === "/oauth/authorize" && req.method === "GET") {
      this.handleAuthorizeGet(req, res, url);
      return true;
    }

    if (pathname === "/oauth/authorize" && req.method === "POST") {
      await this.handleAuthorizePost(req, res);
      return true;
    }

    if (pathname === "/oauth/token" && req.method === "POST") {
      await this.handleToken(req, res);
      return true;
    }

    if (pathname === "/oauth/revoke" && req.method === "POST") {
      await this.handleRevoke(req, res);
      return true;
    }

    return false;
  }

  private async handleRegister(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    let body: Record<string, unknown>;
    try {
      const raw = await readRequestBody(req, OAUTH_MAX_BODY_BYTES);
      body = parseJsonBody(raw);
    } catch (err) {
      const status = err instanceof HttpBodyError ? err.statusCode : 400;
      sendOAuthJson(res, status, {
        error: "invalid_client_metadata",
        error_description: "Invalid JSON body",
      });
      return;
    }

    const rawRedirectUris = body.redirect_uris;
    if (
      !Array.isArray(rawRedirectUris) ||
      rawRedirectUris.length === 0 ||
      !rawRedirectUris.every(isValidRedirectUri)
    ) {
      sendOAuthJson(res, 400, {
        error: "invalid_redirect_uri",
        error_description:
          "redirect_uris must be a non-empty array of valid HTTPS or localhost URIs",
      });
      return;
    }
    const redirectUris: string[] = rawRedirectUris;

    const rawAuthMethod = body.token_endpoint_auth_method ?? "none";
    if (!isAuthMethod(rawAuthMethod)) {
      sendOAuthJson(res, 400, {
        error: "invalid_client_metadata",
        error_description: "Unsupported token_endpoint_auth_method",
      });
      return;
    }

    const clientId = `mcp_${randomToken(16)}`;
    const clientSecret = rawAuthMethod === "none" ? null : `sec_${randomToken(24)}`;
    const clientName =
      typeof body.client_name === "string" && body.client_name.trim()
        ? body.client_name.trim().slice(0, 120)
        : "MCP Client";

    const record: OAuthClientRecord = {
      client_id: clientId,
      client_secret: clientSecret,
      client_name: clientName,
      redirect_uris: redirectUris,
      token_endpoint_auth_method: rawAuthMethod,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      created_at: Date.now(),
    };

    this.clients.set(clientId, record);
    this.saveState();
    this.auditLogger?.write({
      event: "oauth_register",
      client_id: clientId,
      client_name: clientName,
      redirect_uris: redirectUris,
      auth_method: rawAuthMethod,
    });

    const response: Record<string, unknown> = {
      client_id: clientId,
      client_id_issued_at: Math.floor(record.created_at / 1000),
      client_name: clientName,
      redirect_uris: redirectUris,
      token_endpoint_auth_method: rawAuthMethod,
      grant_types: record.grant_types,
      response_types: record.response_types,
    };
    if (clientSecret) {
      response.client_secret = clientSecret;
      response.client_secret_expires_at = 0;
    }
    sendOAuthJson(res, 201, response);
  }

  private isAllowedRedirectUri(client: OAuthClientRecord, redirectUri: string): boolean {
    if (!isValidRedirectUri(redirectUri)) return false;
    if (client.redirect_uris.includes(redirectUri)) return true;
    try {
      const target = new URL(redirectUri);
      for (const pattern of client.redirect_uris) {
        if (!pattern.includes("*")) continue;
        if (pattern.startsWith("https://*.") && target.protocol === "https:") {
          const suffix = pattern.slice("https://*.".length).split("/")[0]?.toLowerCase() ?? "";
          const host = target.hostname.toLowerCase();
          if (suffix && (host === suffix || host.endsWith(`.${suffix}`))) return true;
        }
        if (
          pattern === "http://localhost/*" &&
          target.protocol === "http:" &&
          target.hostname === "localhost"
        ) {
          return true;
        }
        if (
          pattern === "http://127.0.0.1/*" &&
          target.protocol === "http:" &&
          target.hostname === "127.0.0.1"
        ) {
          return true;
        }
      }
    } catch {
      return false;
    }
    return false;
  }

  private validateAuthorizeParams(params: Record<string, string>): ValidatedAuthorizeResult {
    const responseType = params.response_type ?? "";
    const clientId = params.client_id ?? "";
    const redirectUri = params.redirect_uri ?? "";
    const codeChallenge = params.code_challenge ?? "";
    const codeChallengeMethod = params.code_challenge_method || "S256";
    const scope = params.scope || "mcp:tools";
    const state = params.state || "";
    const resource = params.resource || "";

    const client = this.clients.get(clientId);
    if (!client) {
      return { kind: "fatal", fatalError: "Unknown client_id" };
    }
    if (!redirectUri || !this.isAllowedRedirectUri(client, redirectUri)) {
      return { kind: "fatal", fatalError: "Invalid or unregistered redirect_uri" };
    }
    if (responseType !== "code") {
      return {
        kind: "redirect_error",
        redirectError: "unsupported_response_type",
        redirectUri,
        state,
      };
    }
    if (!codeChallenge || codeChallengeMethod !== "S256") {
      return {
        kind: "redirect_error",
        redirectError: "invalid_request",
        errorDescription: "PKCE with code_challenge_method=S256 is required",
        redirectUri,
        state,
      };
    }

    return {
      kind: "ok",
      client,
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod: "S256",
      scope,
      state,
      resource,
    };
  }

  private redirectWithError(
    res: http.ServerResponse,
    redirectUri: string,
    error: string,
    state: string,
    description?: string,
  ): void {
    const target = new URL(redirectUri);
    target.searchParams.set("error", error);
    if (description) target.searchParams.set("error_description", description);
    if (state) target.searchParams.set("state", state);
    res.writeHead(302, { Location: target.toString() });
    res.end();
  }

  private sendSoloError(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    status: number,
    kind: "auth_error" | "expired_form" | "invalid_request",
    reason?: string,
  ): void {
    const prefs = this.ui.pickPrefs(readHeader(req, "accept-language"), readHeader(req, "cookie"));
    const cspNonce = randomToken(16);
    const html = this.ui.renderErrorPage({
      ...prefs,
      kind,
      reason,
      cspNonce,
    });
    sendHtml(res, status, html, soloHeaders(cspNonce));
  }

  private buildConsentFields(
    csrf: string,
    checked: Extract<ValidatedAuthorizeResult, { kind: "ok" }>,
  ): Record<string, string> {
    return {
      csrf,
      response_type: "code",
      client_id: checked.clientId,
      redirect_uri: checked.redirectUri,
      code_challenge: checked.codeChallenge,
      code_challenge_method: checked.codeChallengeMethod,
      scope: checked.scope,
      state: checked.state,
      resource: checked.resource,
    };
  }

  private buildAuthorizeReturnTo(
    checked: Extract<ValidatedAuthorizeResult, { kind: "ok" }>,
  ): string {
    const query = new URLSearchParams({
      response_type: "code",
      client_id: checked.clientId,
      redirect_uri: checked.redirectUri,
      code_challenge: checked.codeChallenge,
      code_challenge_method: checked.codeChallengeMethod,
      scope: checked.scope,
    });
    if (checked.state) query.set("state", checked.state);
    if (checked.resource) query.set("resource", checked.resource);
    return `/oauth/authorize?${query.toString()}`;
  }

  private handleAuthorizeGet(req: http.IncomingMessage, res: http.ServerResponse, url: URL): void {
    this.pruneExpired();
    const params = Object.fromEntries(url.searchParams.entries());
    const checked = this.validateAuthorizeParams(params);
    if (checked.kind === "fatal") {
      this.sendSoloError(req, res, 400, "invalid_request", checked.fatalError);
      return;
    }
    if (checked.kind === "redirect_error") {
      this.redirectWithError(
        res,
        checked.redirectUri,
        checked.redirectError,
        checked.state,
        checked.errorDescription,
      );
      return;
    }

    const csrf = randomToken(24);
    this.csrfTokens.set(csrf, { expiresAt: Date.now() + CSRF_TTL_MS });
    const prefs = this.ui.pickPrefs(readHeader(req, "accept-language"), readHeader(req, "cookie"));
    const cspNonce = randomToken(16);
    const html = this.ui.renderConsentPage({
      ...prefs,
      clientName: checked.client.client_name,
      redirectUri: checked.redirectUri,
      scope: checked.scope,
      fields: this.buildConsentFields(csrf, checked),
      cspNonce,
      returnTo: `${url.pathname}${url.search}`,
    });
    sendHtml(res, 200, html, soloHeaders(cspNonce));
  }

  private async handleAuthorizePost(
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ): Promise<void> {
    this.pruneExpired();
    let params: Record<string, string>;
    try {
      const raw = await readRequestBody(req, OAUTH_MAX_BODY_BYTES);
      params = parseFormOrJson(req, raw);
    } catch (err) {
      const status = err instanceof HttpBodyError ? err.statusCode : 400;
      this.sendSoloError(req, res, status, "invalid_request", "Invalid Request Body");
      return;
    }

    const checked = this.validateAuthorizeParams(params);
    if (checked.kind === "fatal") {
      this.sendSoloError(req, res, 400, "invalid_request", checked.fatalError);
      return;
    }
    if (checked.kind === "redirect_error") {
      this.redirectWithError(
        res,
        checked.redirectUri,
        checked.redirectError,
        checked.state,
        checked.errorDescription,
      );
      return;
    }

    const csrfToken = params.csrf ?? "";
    const csrfEntry = this.csrfTokens.get(csrfToken);
    if (!csrfEntry || csrfEntry.expiresAt <= Date.now()) {
      this.sendSoloError(req, res, 403, "expired_form", "Expired or invalid authorization form");
      return;
    }
    this.csrfTokens.delete(csrfToken);

    if (params.decision !== "approve") {
      this.auditLogger?.write({
        event: "oauth_authorize_denied",
        client_id: checked.clientId,
        reason: "user_denied",
      });
      this.redirectWithError(
        res,
        checked.redirectUri,
        "access_denied",
        checked.state,
        "User denied access",
      );
      return;
    }

    if (!timingSafeEqualStr(params.password, this.password)) {
      this.auditLogger?.write({
        event: "oauth_authorize_denied",
        client_id: checked.clientId,
        reason: "invalid_password",
      });
      const newCsrf = randomToken(24);
      this.csrfTokens.set(newCsrf, { expiresAt: Date.now() + CSRF_TTL_MS });
      const prefs = this.ui.pickPrefs(
        readHeader(req, "accept-language"),
        readHeader(req, "cookie"),
      );
      const cspNonce = randomToken(16);
      const html = this.ui.renderConsentPage({
        ...prefs,
        clientName: checked.client.client_name,
        redirectUri: checked.redirectUri,
        scope: checked.scope,
        fields: this.buildConsentFields(newCsrf, checked),
        error: "wrong",
        cspNonce,
        returnTo: this.buildAuthorizeReturnTo(checked),
      });
      sendHtml(res, 403, html, soloHeaders(cspNonce));
      return;
    }

    const code = randomToken(32);
    this.authCodes.set(code, {
      code,
      clientId: checked.clientId,
      redirectUri: checked.redirectUri,
      codeChallenge: checked.codeChallenge,
      scope: checked.scope,
      resource: checked.resource,
      expiresAt: Date.now() + AUTH_CODE_TTL_MS,
    });

    this.auditLogger?.write({
      event: "oauth_authorize_granted",
      client_id: checked.clientId,
      redirect_uri: checked.redirectUri,
    });

    const target = new URL(checked.redirectUri);
    target.searchParams.set("code", code);
    if (checked.state) target.searchParams.set("state", checked.state);
    res.writeHead(302, { Location: target.toString() });
    res.end();
  }

  private authenticateClient(
    req: http.IncomingMessage,
    params: Record<string, string>,
  ): OAuthClientRecord | null {
    const basic = parseBasicAuth(req);
    const clientId = basic?.client_id || params.client_id || "";
    const clientSecret = basic?.client_secret ?? params.client_secret ?? null;

    const client = this.clients.get(clientId);
    if (!client) return null;
    if (client.client_secret) {
      if (!clientSecret || !timingSafeEqualStr(clientSecret, client.client_secret)) {
        return null;
      }
    }
    return client;
  }

  private issueTokenPair(params: { clientId: string; scope: string; resource: string }): {
    access_token: string;
    token_type: "Bearer";
    expires_in: number;
    refresh_token: string;
    scope: string;
  } {
    const now = Date.now();
    const accessToken = `at_${randomToken(32)}`;
    const refreshToken = `rt_${randomToken(32)}`;

    this.accessTokens.set(accessToken, {
      token: accessToken,
      clientId: params.clientId,
      scope: params.scope,
      resource: params.resource,
      expiresAt: now + this.accessTokenTtlSec * 1000,
    });
    this.refreshTokens.set(refreshToken, {
      token: refreshToken,
      clientId: params.clientId,
      scope: params.scope,
      resource: params.resource,
      expiresAt: now + this.refreshTokenTtlSec * 1000,
    });
    this.saveState();

    return {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: this.accessTokenTtlSec,
      refresh_token: refreshToken,
      scope: params.scope,
    };
  }

  private async handleToken(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    this.pruneExpired();
    let params: Record<string, string>;
    try {
      const raw = await readRequestBody(req, OAUTH_MAX_BODY_BYTES);
      params = parseFormOrJson(req, raw);
    } catch (err) {
      const status = err instanceof HttpBodyError ? err.statusCode : 400;
      sendOAuthJson(res, status, { error: "invalid_request" });
      return;
    }

    const client = this.authenticateClient(req, params);
    if (!client) {
      sendOAuthJson(res, 401, {
        error: "invalid_client",
        error_description: "Client authentication failed",
      });
      return;
    }

    const grantType = params.grant_type;
    if (grantType === "authorization_code") {
      const code = params.code ?? "";
      const redirectUri = params.redirect_uri ?? "";
      const codeVerifier = params.code_verifier ?? "";

      const entry = this.authCodes.get(code);
      if (!entry || entry.expiresAt <= Date.now()) {
        this.authCodes.delete(code);
        sendOAuthJson(res, 400, {
          error: "invalid_grant",
          error_description: "Invalid or expired authorization code",
        });
        return;
      }
      this.authCodes.delete(code);

      if (entry.clientId !== client.client_id || entry.redirectUri !== redirectUri) {
        sendOAuthJson(res, 400, {
          error: "invalid_grant",
          error_description: "Client or redirect_uri mismatch",
        });
        return;
      }
      if (
        !codeVerifier ||
        !timingSafeEqualStr(sha256Base64Url(codeVerifier), entry.codeChallenge)
      ) {
        sendOAuthJson(res, 400, {
          error: "invalid_grant",
          error_description: "PKCE verification failed",
        });
        return;
      }

      const tokenPair = this.issueTokenPair({
        clientId: client.client_id,
        scope: entry.scope,
        resource: entry.resource,
      });
      this.auditLogger?.write({
        event: "oauth_token_issued",
        client_id: client.client_id,
        grant_type: "authorization_code",
      });
      sendOAuthJson(res, 200, tokenPair);
      return;
    }

    if (grantType === "refresh_token") {
      const refreshToken = params.refresh_token ?? "";
      const entry = this.refreshTokens.get(refreshToken);
      if (!entry || entry.expiresAt <= Date.now() || entry.clientId !== client.client_id) {
        this.refreshTokens.delete(refreshToken);
        sendOAuthJson(res, 400, {
          error: "invalid_grant",
          error_description: "Invalid or expired refresh token",
        });
        return;
      }
      this.refreshTokens.delete(refreshToken);
      const tokenPair = this.issueTokenPair({
        clientId: client.client_id,
        scope: entry.scope,
        resource: entry.resource,
      });
      this.auditLogger?.write({
        event: "oauth_token_refreshed",
        client_id: client.client_id,
      });
      sendOAuthJson(res, 200, tokenPair);
      return;
    }

    sendOAuthJson(res, 400, { error: "unsupported_grant_type" });
  }

  private async handleRevoke(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    let params: Record<string, string>;
    try {
      const raw = await readRequestBody(req, OAUTH_MAX_BODY_BYTES);
      params = parseFormOrJson(req, raw);
    } catch (err) {
      const status = err instanceof HttpBodyError ? err.statusCode : 400;
      sendOAuthJson(res, status, { error: "invalid_request" });
      return;
    }

    const token = params.token;
    if (token) {
      const deletedAccess = this.accessTokens.delete(token);
      const deletedRefresh = this.refreshTokens.delete(token);
      if (deletedAccess || deletedRefresh) {
        this.saveState();
        this.auditLogger?.write({
          event: "oauth_token_revoked",
          type: deletedAccess ? "access_token" : "refresh_token",
        });
      }
    }
    res.writeHead(200, { "Cache-Control": "no-store" });
    res.end();
  }
}
