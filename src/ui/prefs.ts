import { LANG_COOKIE, type Lang, pickLang } from "./i18n.js";

export type Theme = "light" | "dark";

export type ThemePreference = Theme | "system";

export const THEME_COOKIE = "swarm_theme";

export interface PagePrefs {
  lang: Lang;
  theme?: Theme;
}

export interface CookieHeaderOptions {
  secure?: boolean;
}

const ONE_YEAR_SECONDS = 31_536_000;

export function pickTheme(cookie: string | null | undefined): Theme | undefined {
  const match = /(?:^|;\s*)swarm_theme=(light|dark)(?:;|$)/.exec(cookie ?? "")?.[1];
  if (match === "light" || match === "dark") return match;
  return undefined;
}

export function pickPrefs(
  acceptLanguage: string | null | undefined,
  cookie: string | null | undefined,
): PagePrefs {
  return {
    lang: pickLang(acceptLanguage, cookie),
    theme: pickTheme(cookie),
  };
}

export function buildThemeCookieHeader(
  theme: ThemePreference,
  options: CookieHeaderOptions = {},
): string {
  const securePart = options.secure ? "; Secure" : "";
  if (theme === "system") {
    return `${THEME_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0${securePart}`;
  }
  return `${THEME_COOKIE}=${theme}; Path=/; SameSite=Lax; Max-Age=${ONE_YEAR_SECONDS}${securePart}`;
}

export function buildLangCookieHeader(lang: Lang, options: CookieHeaderOptions = {}): string {
  const securePart = options.secure ? "; Secure" : "";
  return `${LANG_COOKIE}=${lang}; Path=/; SameSite=Lax; Max-Age=${ONE_YEAR_SECONDS}${securePart}`;
}

export function sanitizeRedirectPath(input: string | null | undefined, fallback = "/"): string {
  if (typeof input !== "string") return fallback;
  const trimmed = input.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  if (/[\r\n\0]/.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}
