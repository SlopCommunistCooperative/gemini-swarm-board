import { renderBee } from "./bee-state.js";
import { translator } from "./i18n.js";
import {
  escapeHtml,
  renderDocument,
  renderLangSwitchForm,
  renderThemeSwitchForm,
} from "./layout.js";
import type { PagePrefs } from "./prefs.js";
import { SOLO_CSS } from "./styles.js";

const SOLO_VIEWPORT = "width=device-width, initial-scale=1, viewport-fit=cover";

export type LoginErrorCode = "wrong" | "invalid_request" | "not_configured";

export interface LoginPageOptions extends Partial<PagePrefs> {
  error?: LoginErrorCode;
  errorMessage?: string;
  cspNonce?: string;
  returnTo?: string;
}

export type ConsentErrorCode = "wrong" | "expired" | "no_password";

export interface ConsentPageOptions extends Partial<PagePrefs> {
  clientName: string;
  redirectUri: string;
  scope: string;
  fields: Record<string, string>;
  error?: ConsentErrorCode;
  errorMessage?: string;
  cspNonce?: string;
  returnTo?: string;
}

export type ErrorPageKind = "auth_error" | "expired_form" | "invalid_request";

export interface ErrorPageOptions extends Partial<PagePrefs> {
  kind: ErrorPageKind;
  reason?: string;
  cspNonce?: string;
  returnTo?: string;
}

interface SoloShellOptions extends PagePrefs {
  title: string;
  content: string;
  wide?: boolean;
  cspNonce?: string;
  redirectTo: string;
}

function renderSoloShell({
  lang,
  theme,
  title,
  content,
  wide = false,
  cspNonce,
  redirectTo,
}: SoloShellOptions): string {
  const t = translator(lang);
  const perchedBee = renderBee({
    state: "resting",
    paletteIndex: 0,
    extraClass: "perched",
  });
  const body = `<header class="bar">
  <span class="brand">${escapeHtml(t("app_name"))}</span>
  ${renderThemeSwitchForm(lang, theme, redirectTo, "btn onwall sm", "")}
  ${renderLangSwitchForm(lang, redirectTo, "btn onwall sm", "")}
</header>
<main class="stage">
  <div class="solo${wide ? " wide" : ""}">
    <div class="sheet">
      ${perchedBee}
      ${content}
    </div>
    <div class="ledge"></div>
  </div>
</main>`;

  // Strict solo CSP sets default-src 'none', so omit inline data-URI favicon and apply style nonce.
  return renderDocument({
    lang,
    theme,
    title: `${title} - ${t("app_name")}`,
    css: SOLO_CSS,
    body,
    viewport: SOLO_VIEWPORT,
    icon: false,
    cspNonce,
  });
}

function renderAlert(message: string): string {
  return `<p class="alert bad" role="alert">${escapeHtml(message)}</p>`;
}

export function renderLoginPage({
  lang = "en",
  theme,
  error,
  errorMessage,
  cspNonce,
  returnTo = "/login",
}: LoginPageOptions = {}): string {
  const t = translator(lang);
  const errText = errorMessage
    ? errorMessage
    : error === "wrong"
      ? t("login_err_wrong")
      : error === "invalid_request"
        ? t("login_err_invalid_request")
        : error === "not_configured"
          ? t("login_err_not_configured")
          : "";

  const content = `<h1>${escapeHtml(t("login_title"))}</h1>
<p id="hint">${escapeHtml(t("login_lead"))}</p>
${errText ? renderAlert(errText) : ""}
<form method="post" action="/login" class="stack">
  <div class="field">
    <label for="password">${escapeHtml(t("login_password_label"))}</label>
    <input class="input" id="password" name="password" type="password" autocomplete="current-password" aria-describedby="hint" placeholder="${escapeHtml(t("login_password_placeholder"))}" enterkeyhint="go" spellcheck="false" autocapitalize="off" required autofocus>
  </div>
  <div class="acts">
    <button type="submit" class="btn primary">${escapeHtml(t("login_submit"))}</button>
  </div>
</form>
<p class="note">${escapeHtml(t("login_note"))}</p>`;

  return renderSoloShell({
    lang,
    theme,
    title: t("login_title"),
    content,
    cspNonce,
    redirectTo: returnTo,
  });
}

export function renderConsentPage({
  lang = "en",
  theme,
  clientName,
  redirectUri,
  scope,
  fields,
  error,
  errorMessage,
  cspNonce,
  returnTo = "/oauth/authorize",
}: ConsentPageOptions): string {
  const t = translator(lang);
  const errText = errorMessage
    ? errorMessage
    : error === "wrong"
      ? t("consent_err_wrong")
      : error === "expired"
        ? t("consent_err_expired")
        : error === "no_password"
          ? t("consent_err_no_password")
          : "";

  const hiddenFields = Object.entries(fields)
    .map(
      ([key, value]) =>
        `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(value)}">`,
    )
    .join("\n  ");

  // Approve sits first in DOM order so pressing Enter in the password field submits approval.
  const content = `<h1>${escapeHtml(t("consent_title", { name: clientName }))}</h1>
<p>${escapeHtml(t("consent_lead"))}</p>
<p class="alert"><b>${escapeHtml(t("consent_warn_prefix"))}</b> ${escapeHtml(t("consent_warn_body"))}</p>
<dl class="facts">
  <dt>${escapeHtml(t("consent_client_label"))}</dt>
  <dd>${escapeHtml(clientName)}<p class="note">${escapeHtml(t("consent_client_note"))}</p></dd>
  <dt>${escapeHtml(t("consent_redirect_label"))}</dt>
  <dd><code>${escapeHtml(redirectUri)}</code></dd>
  <dt>${escapeHtml(t("consent_scope_label"))}</dt>
  <dd><code>${escapeHtml(scope)}</code></dd>
</dl>
${errText ? renderAlert(errText) : ""}
<form method="post" action="/oauth/authorize" class="stack">
  ${hiddenFields}
  <div class="field">
    <label for="password">${escapeHtml(t("consent_password_label"))}</label>
    <input class="input" id="password" name="password" type="password" autocomplete="current-password" placeholder="${escapeHtml(t("consent_password_placeholder"))}" enterkeyhint="go" spellcheck="false" autocapitalize="off" required autofocus>
  </div>
  <div class="acts">
    <button type="submit" class="btn primary" name="decision" value="approve">${escapeHtml(t("consent_allow"))}</button>
    <button type="submit" class="btn" name="decision" value="deny" formnovalidate>${escapeHtml(t("consent_deny"))}</button>
  </div>
</form>`;

  return renderSoloShell({
    lang,
    theme,
    title: t("consent_title", { name: clientName }),
    content,
    wide: true,
    cspNonce,
    redirectTo: returnTo,
  });
}

export function renderErrorPage({
  lang = "en",
  theme,
  kind,
  reason,
  cspNonce,
  returnTo = "/login",
}: ErrorPageOptions): string {
  const t = translator(lang);
  const title =
    kind === "auth_error"
      ? t("err_auth_error_title")
      : kind === "expired_form"
        ? t("err_expired_form_title")
        : t("err_invalid_request_title");
  const body =
    kind === "auth_error"
      ? t("err_auth_error_body")
      : kind === "expired_form"
        ? t("err_expired_form_body")
        : t("err_invalid_request_body");

  const reasonHtml = reason
    ? `<dl class="facts"><dt>${escapeHtml(t("err_reason_label"))}</dt><dd><code>${escapeHtml(reason)}</code></dd></dl>`
    : "";

  const content = `<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(body)}</p>
${reasonHtml}
<div class="acts">
  <a class="btn" href="/login">${escapeHtml(t("err_back_login"))}</a>
</div>`;

  return renderSoloShell({
    lang,
    theme,
    title,
    content,
    cspNonce,
    redirectTo: returnTo,
  });
}
