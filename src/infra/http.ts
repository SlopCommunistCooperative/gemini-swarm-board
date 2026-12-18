import crypto from "node:crypto";
import type http from "node:http";

export const DEFAULT_MAX_BODY_BYTES = 2 * 1024 * 1024;
export const OAUTH_MAX_BODY_BYTES = 1 * 1024 * 1024;

export class HttpBodyError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "HttpBodyError";
    this.statusCode = statusCode;
  }
}

export function timingSafeEqualStr(
  left: string | null | undefined,
  right: string | null | undefined,
): boolean {
  const bufA = Buffer.from(left ?? "", "utf8");
  const bufB = Buffer.from(right ?? "", "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readHeader(req: http.IncomingMessage, name: string): string | undefined {
  const value = req.headers[name.toLowerCase()];
  if (Array.isArray(value)) return value[0];
  return value;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const cookies: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

export function parseBasicAuth(
  req: http.IncomingMessage,
): { client_id: string; client_secret: string } | null {
  const auth = readHeader(req, "authorization") ?? "";
  if (!auth.startsWith("Basic ")) return null;
  try {
    const decoded = Buffer.from(auth.slice(6).trim(), "base64").toString("utf8");
    const idx = decoded.indexOf(":");
    if (idx === -1) return null;
    return {
      client_id: decodeURIComponent(decoded.slice(0, idx)),
      client_secret: decodeURIComponent(decoded.slice(idx + 1)),
    };
  } catch {
    return null;
  }
}

export async function readRequestBody(
  req: http.IncomingMessage,
  maxBytes = DEFAULT_MAX_BODY_BYTES,
): Promise<string> {
  let body = "";
  for await (const chunk of req) {
    body += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
    if (Buffer.byteLength(body, "utf8") > maxBytes) {
      throw new HttpBodyError("Payload Too Large", 413);
    }
  }
  return body;
}

export function parseJsonBody(rawBody: string): Record<string, unknown> {
  const parsed: unknown = rawBody.trim() ? JSON.parse(rawBody) : {};
  if (!isRecord(parsed)) {
    throw new HttpBodyError("JSON body must be an object", 400);
  }
  return parsed;
}

export function parseFormOrJson(
  req: http.IncomingMessage,
  rawBody: string,
): Record<string, string> {
  const contentType = (readHeader(req, "content-type") ?? "").toLowerCase();
  if (contentType.includes("application/json")) {
    const parsed = parseJsonBody(rawBody);
    const record: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") {
        record[key] = value;
      } else if (typeof value === "number" || typeof value === "boolean") {
        record[key] = String(value);
      }
    }
    return record;
  }
  const params = new URLSearchParams(rawBody);
  const record: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    record[key] = value;
  }
  return record;
}

export function sendJson(
  res: http.ServerResponse,
  status: number,
  data: unknown,
  extraHeaders: http.OutgoingHttpHeaders = {},
): void {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

export function sendHtml(
  res: http.ServerResponse,
  status: number,
  html: string,
  extraHeaders: http.OutgoingHttpHeaders = {},
): void {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(html);
}

export function setCorsHeaders(res: http.ServerResponse): void {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Accept, Mcp-Session-Id, MCP-Protocol-Version",
  );
  res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id, WWW-Authenticate");
}

export function isSecureRequest(req: http.IncomingMessage, publicUrl: string): boolean {
  const xfProto = readHeader(req, "x-forwarded-proto");
  if (xfProto) {
    return xfProto.split(",")[0]?.trim().toLowerCase() === "https";
  }
  return publicUrl.startsWith("https://");
}
