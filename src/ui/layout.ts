import { type Lang, translator } from "./i18n.js";
import { type PagePrefs, sanitizeRedirectPath, type Theme } from "./prefs.js";

const WALL_COLORS: Record<Theme, string> = {
  light: "#ece6d9",
  dark: "#1d242e",
};

const DEFAULT_VIEWPORT =
  "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content";

const FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23ece6d9'/%3E%3Cpath d='M5 21h22v1.5H5z' fill='%231c2127'/%3E%3Cpath d='M9 19l5-8 9 3-4 5z' fill='%231c2127'/%3E%3Cpath d='M13 15l7 1-3 3z' fill='%23165e7a'/%3E%3Cpath d='M23 13l4-1-3 2.5z' fill='%23c9883b'/%3E%3C/svg%3E";

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function jsonForScript(value: unknown): string {
  return JSON.stringify(value ?? null)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildSoloCsp(cspNonce?: string): string {
  const styleDirective = cspNonce ? `style-src 'nonce-${cspNonce}'` : "style-src 'unsafe-inline'";
  // Omit form-action 'self' so OAuth consent POST can redirect 302 to the client's redirect_uri.
  return `default-src 'none'; ${styleDirective}; frame-ancestors 'none'`;
}

export function buildDashboardCsp(cspNonce?: string): string {
  const scriptDirective = cspNonce
    ? `script-src 'nonce-${cspNonce}'`
    : "script-src 'unsafe-inline'";
  return `default-src 'self'; ${scriptDirective}; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'`;
}

export function buildSoloHeaders(cspNonce?: string): Record<string, string> {
  return {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Security-Policy": buildSoloCsp(cspNonce),
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  };
}

export function buildDashboardHeaders(cspNonce?: string): Record<string, string> {
  return {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Security-Policy": buildDashboardCsp(cspNonce),
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  };
}

export interface PageOptions extends PagePrefs {
  title: string;
  css: string;
  body: string;
  viewport?: string;
  icon?: boolean;
  cspNonce?: string;
}

export function renderDocument({
  lang,
  theme,
  title,
  css,
  body,
  viewport = DEFAULT_VIEWPORT,
  icon = true,
  cspNonce,
}: PageOptions): string {
  const htmlLang = lang === "zh" ? "zh-Hans" : "en";
  const themeAttr = theme ? ` data-theme="${theme}"` : "";
  const lightWall = WALL_COLORS[theme ?? "light"];
  const darkWall = WALL_COLORS[theme ?? "dark"];
  const iconTag = icon ? `<link rel="icon" href="${FAVICON_DATA_URI}">\n` : "";
  const styleNonce = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : "";

  return `<!doctype html>
<html lang="${htmlLang}"${themeAttr}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="${escapeHtml(viewport)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="${lightWall}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${darkWall}" media="(prefers-color-scheme: dark)">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
${iconTag}<style${styleNonce}>${css}</style>
</head>
<body>
${body}
</body>
</html>`;
}

export function renderLangSwitchForm(
  lang: Lang,
  redirectTo: string,
  buttonClass = "btn onwall",
  buttonId = "",
): string {
  const t = translator(lang);
  const nextLang: Lang = lang === "zh" ? "en" : "zh";
  const nextLabel = nextLang === "zh" ? "中文" : "English";
  const nextHtmlLang = nextLang === "zh" ? "zh-Hans" : "en";
  const safeRedirect = escapeHtml(sanitizeRedirectPath(redirectTo, "/"));
  const idAttr = buttonId ? ` id="${escapeHtml(buttonId)}"` : "";

  return `<form method="post" action="/prefs" class="inline-form">
  <input type="hidden" name="lang" value="${nextLang}">
  <input type="hidden" name="redirect" value="${safeRedirect}">
  <button type="submit" class="${escapeHtml(buttonClass)}"${idAttr} lang="${nextHtmlLang}" aria-label="${escapeHtml(t("lang_switch_label"))}">${nextLabel}</button>
</form>`;
}

export function renderThemeSwitchForm(
  lang: Lang,
  theme: Theme | undefined,
  redirectTo: string,
  buttonClass = "btn onwall",
  buttonId = "themeToggleBtn",
): string {
  const t = translator(lang);
  const nextTheme: Theme = theme === "dark" ? "light" : "dark";
  const label = nextTheme === "dark" ? t("theme_to_dark") : t("theme_to_light");
  const safeRedirect = escapeHtml(sanitizeRedirectPath(redirectTo, "/"));
  const idAttr = buttonId ? ` id="${escapeHtml(buttonId)}"` : "";

  return `<form method="post" action="/prefs" class="inline-form" data-theme-form>
  <input type="hidden" name="theme" value="${nextTheme}">
  <input type="hidden" name="redirect" value="${safeRedirect}">
  <button type="submit" class="${escapeHtml(buttonClass)}"${idAttr} aria-label="${escapeHtml(t("theme_toggle_label"))}">${escapeHtml(label)}</button>
</form>`;
}
