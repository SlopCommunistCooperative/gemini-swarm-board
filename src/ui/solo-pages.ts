import { translator } from "./i18n.js";
import {
  escapeHtml,
  renderDocument,
  renderLangSwitchForm,
  renderThemeSwitchForm,
} from "./layout.js";
import type { PagePrefs } from "./prefs.js";
import { SOLO_CSS } from "./styles.js";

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
  const body = `<div class="solo-wall">
  <header class="solo-bar">
    <span class="solo-brand">${escapeHtml(t("app_name"))}</span>
    <div class="solo-controls">
      ${renderThemeSwitchForm(lang, theme, redirectTo, "btn onwall")}
      ${renderLangSwitchForm(lang, redirectTo, "btn onwall")}
    </div>
  </header>
</div>
<main class="solo-stage">
  <article class="solo-card${wide ? " wide" : ""}">
    ${content}
  </article>
</main>`;

  // Strict solo CSP sets default-src 'none', so omit inline data-URI favicon and apply style nonce.
  return renderDocument({
    lang,
    theme,
    title: `${title} - ${t("app_name")}`,
    css: SOLO_CSS,
    body,
    icon: false,
    cspNonce,
  });
}

function renderAlert(message: string): string {
  return `<p class="alert warn" role="alert">${escapeHtml(message)}</p>`;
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
<p class="solo-lead">${escapeHtml(t("login_lead"))}</p>
${errText ? renderAlert(errText) : ""}
<form class="solo-form" method="post" action="/login">
  <div class="solo-field">
    <label for="password">${escapeHtml(t("login_password_label"))}</label>
    <input class="input" id="password" name="password" type="password" autocomplete="current-password" placeholder="${escapeHtml(t("login_password_placeholder"))}" required autofocus>
  </div>
  <div class="solo-actions">
    <button type="submit" class="btn primary">${escapeHtml(t("login_submit"))}</button>
  </div>
</form>
<p class="solo-note">${escapeHtml(t("login_note"))}</p>`;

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

  // Allow sits first in DOM order so pressing Enter in the password field submits approval.
  const content = `<h1>${escapeHtml(t("consent_title", { name: clientName }))}</h1>
<p class="solo-lead">${escapeHtml(t("consent_lead"))}</p>
<p class="alert">${escapeHtml(t("consent_warn"))}</p>
<dl class="facts solo-facts">
  <div>
    <dt>${escapeHtml(t("consent_client_label"))}</dt>
    <dd>${escapeHtml(clientName)}</dd>
    <dd class="note">${escapeHtml(t("consent_client_note"))}</dd>
  </div>
  <div>
    <dt>${escapeHtml(t("consent_redirect_label"))}</dt>
    <dd class="mono">${escapeHtml(redirectUri)}</dd>
  </div>
  <div>
    <dt>${escapeHtml(t("consent_scope_label"))}</dt>
    <dd class="mono">${escapeHtml(scope)}</dd>
  </div>
</dl>
${errText ? renderAlert(errText) : ""}
<form class="solo-form" method="post" action="/oauth/authorize">
  ${hiddenFields}
  <div class="solo-field">
    <label for="password">${escapeHtml(t("consent_password_label"))}</label>
    <input class="input" id="password" name="password" type="password" autocomplete="current-password" placeholder="${escapeHtml(t("consent_password_placeholder"))}" required autofocus>
  </div>
  <div class="solo-actions">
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
    ? `<dl class="facts solo-facts"><div><dt>${escapeHtml(t("err_reason_label"))}</dt><dd class="mono">${escapeHtml(reason)}</dd></div></dl>`
    : "";

  const content = `<h1>${escapeHtml(title)}</h1>
<p class="solo-lead">${escapeHtml(body)}</p>
${reasonHtml}
<div class="solo-actions">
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
