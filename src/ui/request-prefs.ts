import type { IncomingHttpHeaders } from "node:http";
import { type PagePrefs, pickPrefs } from "./prefs.js";

function headerValue(raw: string | string[] | undefined, separator: string): string | undefined {
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) return raw.join(separator);
  return undefined;
}

export function prefsOfHeaders(headers: IncomingHttpHeaders): PagePrefs {
  return pickPrefs(
    headerValue(headers["accept-language"], ", "),
    headerValue(headers.cookie, "; "),
  );
}

export function prefsOfRequest(req: { headers: IncomingHttpHeaders }): PagePrefs {
  return prefsOfHeaders(req.headers);
}
