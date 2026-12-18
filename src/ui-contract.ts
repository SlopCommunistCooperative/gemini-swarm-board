import type { BoardSnapshot, BoardSummary } from "./types.js";

export type Lang = "en" | "zh";
export type Theme = "light" | "dark";

export const LANG_COOKIE = "swarm_lang";
export const THEME_COOKIE = "swarm_theme";

export interface PagePrefs {
  lang: Lang;
  theme?: Theme;
}

export interface DashboardInitialData {
  boards: BoardSummary[];
  snapshot: BoardSnapshot | null;
  smtpConfigured: boolean;
  publicUrl: string;
  mcpEndpoint: string;
}

export interface DashboardPageOptions extends Partial<PagePrefs> {
  initial: DashboardInitialData;
  cspNonce: string;
}

export interface LoginPageOptions extends Partial<PagePrefs> {
  error?: "wrong" | "invalid_request";
  errorMessage?: string;
  cspNonce: string;
  returnTo?: string;
}

export interface ConsentPageOptions extends Partial<PagePrefs> {
  clientName: string;
  redirectUri: string;
  scope: string;
  fields: Record<string, string>;
  error?: "wrong" | "expired";
  errorMessage?: string;
  cspNonce: string;
  returnTo?: string;
}

export type ErrorPageKind = "auth_error" | "expired_form" | "invalid_request";

export interface ErrorPageOptions extends Partial<PagePrefs> {
  kind: ErrorPageKind;
  reason?: string;
  cspNonce: string;
}

export interface SwarmUiRenderer {
  pickPrefs: (
    acceptLanguage: string | null | undefined,
    cookie: string | null | undefined,
  ) => PagePrefs;
  renderDashboardPage: (options: DashboardPageOptions) => string;
  renderLoginPage: (options: LoginPageOptions) => string;
  renderConsentPage: (options: ConsentPageOptions) => string;
  renderErrorPage: (options: ErrorPageOptions) => string;
}
