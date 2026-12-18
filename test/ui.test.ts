import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import type { BoardSnapshot, BoardSummary } from "../src/types.js";
import * as ui from "../src/ui/index.js";
import {
  beePaletteIndex,
  buildDashboardCsp,
  buildDashboardHeaders,
  buildLangCookieHeader,
  buildSoloCsp,
  buildSoloHeaders,
  buildThemeCookieHeader,
  DASHBOARD_CLIENT,
  DASHBOARD_CSS,
  type DashboardInitialData,
  escapeHtml,
  jsonForScript,
  LANG_COOKIE,
  MESSAGES,
  type MessageKey,
  PLAY_CLIENT,
  PLAY_CSS,
  PLAY_TEMPLATES,
  pickLang,
  pickPrefs,
  pickTheme,
  plainSummary,
  prefsOfHeaders,
  prefsOfRequest,
  renderConsentPage,
  renderDashboardPage,
  renderErrorPage,
  renderLoginPage,
  renderMarkdown,
  renderSsrBeeLedge,
  resolveAgentBeeStatuses,
  SOLO_CSS,
  sanitizeRedirectPath,
  stringsFor,
  THEME_COOKIE,
} from "../src/ui/index.js";
import type { SwarmUiRenderer } from "../src/ui-contract.js";

const SAMPLE_BOARD: BoardSummary = {
  id: "b_demo1234",
  title: "Release v2 Board",
  goal: "Ship redesigned workbench with zero regressions.",
  status: "active",
  created_at: "2026-05-01T08:00:00.000Z",
  updated_at: "2026-05-01T09:00:00.000Z",
  task_count: 3,
  counts: { todo: 1, claimed: 0, in_progress: 1, review: 0, done: 0, blocked: 1 },
};

const SAMPLE_SNAPSHOT: BoardSnapshot = {
  board: {
    id: SAMPLE_BOARD.id,
    title: SAMPLE_BOARD.title,
    goal: SAMPLE_BOARD.goal,
    status: SAMPLE_BOARD.status,
    created_at: SAMPLE_BOARD.created_at,
    updated_at: SAMPLE_BOARD.updated_at,
  },
  tasks: [
    {
      id: "T-1",
      board_id: SAMPLE_BOARD.id,
      title: "Draft design tokens",
      description: "Define **warm linen** tokens and `data-theme` rules.",
      role: "designer",
      status: "todo",
      assignee: null,
      depends_on: [],
      artifacts: [],
      notes: "",
      created_by: "coordinator",
      created_at: "2026-05-01T08:05:00.000Z",
      updated_at: "2026-05-01T08:05:00.000Z",
    },
    {
      id: "T-2",
      board_id: SAMPLE_BOARD.id,
      title: "Build dashboard SSR",
      description: "See [spec](https://example.com/spec) for layout rules.",
      role: "ui",
      status: "in_progress",
      assignee: "@ui",
      depends_on: ["T-1"],
      artifacts: ["src/ui/dashboard-page.ts"],
      notes: "Use flat hairlines.",
      created_by: "coordinator",
      created_at: "2026-05-01T08:10:00.000Z",
      updated_at: "2026-05-01T08:20:00.000Z",
    },
    {
      id: "T-3",
      board_id: SAMPLE_BOARD.id,
      title: "Verify SMTP trigger",
      description: "Blocked waiting for credentials.",
      role: "backend",
      status: "blocked",
      assignee: "@backend",
      depends_on: [],
      artifacts: [],
      notes: "",
      created_by: "coordinator",
      created_at: "2026-05-01T08:15:00.000Z",
      updated_at: "2026-05-01T08:25:00.000Z",
    },
  ],
  messages: [
    {
      id: 1,
      board_id: SAMPLE_BOARD.id,
      from: "@ui",
      to: "@all",
      task_id: "T-2",
      content: "Started **SSR** work.\n\n```ts\nconst ok = true;\n```",
      ts: "2026-05-01T08:22:00.000Z",
    },
  ],
  agents: [
    {
      name: "@ui",
      role: "ui",
      board_id: SAMPLE_BOARD.id,
      status: "active",
      last_seen: new Date().toISOString(),
    },
    {
      name: "@backend",
      role: "backend",
      board_id: SAMPLE_BOARD.id,
      status: "active",
      last_seen: "2026-05-01T08:00:00.000Z",
    },
  ],
};

const SAMPLE_INITIAL: DashboardInitialData = {
  boards: [SAMPLE_BOARD],
  snapshot: SAMPLE_SNAPSHOT,
  smtpConfigured: true,
  publicUrl: "https://swarm.example.com",
  mcpEndpoint: "https://swarm.example.com/mcp",
};

const placeholdersOf = (text: string): string[] =>
  [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "").sort();

describe("SwarmUiRenderer contract", () => {
  it("satisfies SwarmUiRenderer from src/ui-contract.ts", () => {
    const renderer: SwarmUiRenderer = ui;
    expect(typeof renderer.pickPrefs).toBe("function");
    expect(typeof renderer.renderDashboardPage).toBe("function");
    expect(typeof renderer.renderLoginPage).toBe("function");
    expect(typeof renderer.renderConsentPage).toBe("function");
    expect(typeof renderer.renderErrorPage).toBe("function");
  });
});

describe("preferences, cookies, and language resolution", () => {
  it("resolves language from cookie first, then Accept-Language weights", () => {
    expect(pickLang("zh-CN,zh;q=0.9,en;q=0.8", undefined)).toBe("zh");
    expect(pickLang("en-US,en;q=0.9,zh;q=0.2", undefined)).toBe("en");
    expect(pickLang("fr-FR,fr;q=0.9,zh;q=0.6,en;q=0.5", undefined)).toBe("zh");
    expect(pickLang("ja-JP", undefined)).toBe("en");
    expect(pickLang(undefined, undefined)).toBe("en");
    expect(pickLang("zh-CN", `foo=1; ${LANG_COOKIE}=en`)).toBe("en");
    expect(pickLang("en-US", `${LANG_COOKIE}=zh; foo=1`)).toBe("zh");
    expect(pickLang("en-US", `${LANG_COOKIE}=fr`)).toBe("en");
  });

  it("resolves light/dark theme from cookie and falls back to system default", () => {
    expect(pickTheme(undefined)).toBeUndefined();
    expect(pickTheme(`${THEME_COOKIE}=dark`)).toBe("dark");
    expect(pickTheme(`a=1; ${THEME_COOKIE}=light; b=2`)).toBe("light");
    expect(pickTheme(`${THEME_COOKIE}=neon`)).toBeUndefined();
    expect(pickPrefs("zh-CN", `${THEME_COOKIE}=dark`)).toEqual({ lang: "zh", theme: "dark" });
  });

  it("reads preferences from Node IncomingHttpHeaders", () => {
    expect(
      prefsOfHeaders({
        "accept-language": "zh-CN,zh;q=0.9",
        cookie: `${THEME_COOKIE}=dark`,
      }),
    ).toEqual({ lang: "zh", theme: "dark" });

    expect(
      prefsOfRequest({
        headers: {
          "accept-language": "en-GB",
          cookie: `${LANG_COOKIE}=zh; ${THEME_COOKIE}=light`,
        },
      }),
    ).toEqual({ lang: "zh", theme: "light" });
  });

  it("builds theme and language Set-Cookie headers cleanly", () => {
    expect(buildThemeCookieHeader("dark")).toBe(
      `${THEME_COOKIE}=dark; Path=/; SameSite=Lax; Max-Age=31536000`,
    );
    expect(buildThemeCookieHeader("system", { secure: true })).toBe(
      `${THEME_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0; Secure`,
    );
    expect(buildLangCookieHeader("zh", { secure: true })).toBe(
      `${LANG_COOKIE}=zh; Path=/; SameSite=Lax; Max-Age=31536000; Secure`,
    );
  });

  it("sanitizes redirect paths to prevent open redirects", () => {
    expect(sanitizeRedirectPath("/oauth/authorize?client_id=abc")).toBe(
      "/oauth/authorize?client_id=abc",
    );
    expect(sanitizeRedirectPath("https://evil.example/phish", "/login")).toBe("/login");
    expect(sanitizeRedirectPath("//evil.example/path")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/ok\r\nSet-Cookie: bad=1")).toBe("/");
    expect(sanitizeRedirectPath(undefined, "/login")).toBe("/login");
  });
});

describe("bilingual messages and zero-flash data-theme", () => {
  const keys = Object.keys(MESSAGES) as MessageKey[];

  it("has non-empty EN and ZH copy with matching placeholders and zero decorative emojis", () => {
    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    for (const key of keys) {
      const entry = MESSAGES[key];
      expect(entry.en.trim(), `${key}.en`).not.toBe("");
      expect(entry.zh.trim(), `${key}.zh`).not.toBe("");
      expect(placeholdersOf(entry.zh), key).toEqual(placeholdersOf(entry.en));
      expect(entry.en, `${key}.en emoji`).not.toMatch(emojiPattern);
      expect(entry.zh, `${key}.zh emoji`).not.toMatch(emojiPattern);
    }
    expect(stringsFor("zh").bus_title).toBe("消息总线");
    expect(stringsFor("en").bus_title).toBe("Message bus");
  });

  it("ensures every message key requested by DASHBOARD_CLIENT exists in MESSAGES", () => {
    const asked = [...DASHBOARD_CLIENT.matchAll(/\bt\("([a-z_]+)"[,)]/g)].map((m) => m[1] ?? "");
    expect(asked.length).toBeGreaterThan(20);
    const missing = asked.filter((k) => !Object.hasOwn(MESSAGES, k));
    expect(missing).toEqual([]);

    const counted = [...DASHBOARD_CLIENT.matchAll(/\bcountText\("([a-z_]+)"/g)].map(
      (m) => m[1] ?? "",
    );
    for (const prefix of counted) {
      expect(Object.hasOwn(MESSAGES, `${prefix}_one`)).toBe(true);
      expect(Object.hasOwn(MESSAGES, `${prefix}_other`)).toBe(true);
    }

    const uiDir = path.resolve(process.cwd(), "src/ui");
    const uiSource = fs
      .readdirSync(uiDir)
      .filter((f) => f.endsWith(".ts") && f !== "messages.ts")
      .map((f) => fs.readFileSync(path.join(uiDir, f), "utf8"))
      .join("\n");
    const unused = keys.filter(
      (k) => !uiSource.includes(`"${k}"`) && !/^status_/.test(k) && !/_(one|other)$/.test(k),
    );
    expect(unused).toEqual([]);
  });

  it("writes data-theme onto <html> for zero-flash SSR across all pages", () => {
    const pages = (prefs: { lang?: "en" | "zh"; theme?: "light" | "dark" }) => [
      renderDashboardPage({ ...prefs, initial: SAMPLE_INITIAL, cspNonce: "nonce-1" }),
      renderLoginPage({ ...prefs, cspNonce: "nonce-1" }),
      renderConsentPage({
        ...prefs,
        clientName: "Gemini CLI",
        redirectUri: "http://127.0.0.1:9999/cb",
        scope: "mcp:tools",
        fields: { csrf: "tok" },
        cspNonce: "nonce-1",
      }),
      renderErrorPage({
        ...prefs,
        kind: "auth_error",
        reason: "Unknown client",
        cspNonce: "nonce-1",
      }),
    ];

    for (const html of pages({ lang: "en" })) {
      expect(html).toContain('<html lang="en">');
      expect(html).not.toMatch(/<html[^>]*data-theme=/);
    }
    for (const html of pages({ lang: "zh", theme: "dark" })) {
      expect(html).toContain('<html lang="zh-Hans" data-theme="dark">');
      expect(html).toContain('name="theme-color" content="#1d242e"');
    }
    for (const html of pages({ lang: "en", theme: "light" })) {
      expect(html).toContain('<html lang="en" data-theme="light">');
      expect(html).toContain('name="theme-color" content="#ece6d9"');
    }
  });
});

describe("safe Markdown renderer", () => {
  it("escapes XSS vectors and blocks javascript:/data: links", () => {
    const xss = renderMarkdown(
      "<script>alert(1)</script><img src=x onerror=alert(2)> [click](javascript:alert(3)) [d](data:text/html,hi)",
    );
    expect(xss).not.toContain("<script>");
    expect(xss).not.toContain("<img");
    expect(xss).not.toContain("<a ");
    expect(xss).not.toContain("href=");
    expect(xss).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("renders headings, lists, bold, code fences, inline code, and safe https links", () => {
    const md = [
      "# Summary",
      "",
      "Check **important** `T-1` at [docs](https://example.com/docs) or https://example.com/raw.",
      "",
      "- first item",
      "- second item",
      "",
      "1. step one",
      "",
      "```ts",
      "const x = a < b;",
      "```",
    ].join("\n");

    const html = renderMarkdown(md);
    expect(html).toContain('<h3 class="md-h md-h1">Summary</h3>');
    expect(html).toContain("<strong>important</strong>");
    expect(html).toContain('<code class="md-code">T-1</code>');
    expect(html).toContain(
      '<a class="md-link" href="https://example.com/docs" target="_blank" rel="noopener noreferrer">docs</a>',
    );
    expect(html).toContain(
      '<a class="md-link" href="https://example.com/raw" target="_blank" rel="noopener noreferrer">https://example.com/raw</a>.',
    );
    expect(html).toContain('<ul class="md-list"><li>first item</li><li>second item</li></ul>');
    expect(html).toContain('<ol class="md-list"><li>step one</li></ol>');
    expect(html).toContain('<span class="md-lang">ts</span><code>const x = a &lt; b;</code>');
  });

  it("strips Markdown formatting into plain summary text", () => {
    expect(plainSummary("# Heading\n**Bold** [link](https://a.test) `code`\n```js\n1\n```")).toBe(
      "Heading Bold link code [code]",
    );
  });
});

describe("solo OAuth pages and strict CSP", () => {
  it("builds strict CSP headers with nonce support and without form-action restriction", () => {
    const soloCsp = buildSoloCsp("abc123");
    expect(soloCsp).toBe("default-src 'none'; style-src 'nonce-abc123'; frame-ancestors 'none'");
    expect(soloCsp).not.toContain("form-action");

    const soloHeaders = buildSoloHeaders("abc123");
    expect(soloHeaders["Content-Security-Policy"]).toBe(soloCsp);
    expect(soloHeaders["X-Frame-Options"]).toBe("DENY");
    expect(soloHeaders["X-Content-Type-Options"]).toBe("nosniff");
    expect(soloHeaders["Cache-Control"]).toBe("no-store");

    const dashCsp = buildDashboardCsp("xyz789");
    expect(dashCsp).toContain("script-src 'nonce-xyz789'");
    expect(dashCsp).toContain("style-src 'unsafe-inline'");
    expect(buildDashboardHeaders("xyz789")["Content-Security-Policy"]).toBe(dashCsp);
  });

  it("renders solo login, consent, and error pages with zero scripts, zero inline handlers, and style nonce", () => {
    const loginHtml = renderLoginPage({ lang: "en", error: "wrong", cspNonce: "solo-n1" });
    const consentHtml = renderConsentPage({
      lang: "zh",
      clientName: "Gemini <Agent>",
      redirectUri: "http://127.0.0.1:4321/callback",
      scope: "mcp:tools",
      fields: { csrf: "csrf-val", state: "st-1" },
      error: "wrong",
      cspNonce: "solo-n2",
      returnTo: "/oauth/authorize?client_id=abc",
    });
    const errorHtml = renderErrorPage({
      lang: "en",
      kind: "expired_form",
      reason: "CSRF token expired",
      cspNonce: "solo-n3",
    });

    for (const [html, nonce] of [
      [loginHtml, "solo-n1"],
      [consentHtml, "solo-n2"],
      [errorHtml, "solo-n3"],
    ] as const) {
      expect(html).not.toContain("<script");
      expect(html).not.toMatch(/\son(?:click|submit|input|change)=/i);
      expect(html).not.toMatch(/\sstyle="/i);
      expect(html).toContain(`<style nonce="${nonce}">`);
      expect(html).not.toContain('rel="icon"');
      expect(html).toContain('action="/prefs"');
    }

    expect(loginHtml).toContain("The password is wrong.");
    expect(consentHtml).toContain("Gemini &lt;Agent&gt;");
    expect(consentHtml).toContain("http://127.0.0.1:4321/callback");
    expect(consentHtml).toContain('name="csrf" value="csrf-val"');
    expect(consentHtml).toContain("审批密码不正确");

    // Allow button must precede Deny button so pressing Enter approves.
    const approveIdx = consentHtml.indexOf('value="approve"');
    const denyIdx = consentHtml.indexOf('value="deny"');
    expect(approveIdx).toBeGreaterThan(-1);
    expect(denyIdx).toBeGreaterThan(approveIdx);
    expect(consentHtml).toContain('value="deny" formnovalidate');

    expect(errorHtml).toContain("Authorization form expired");
    expect(errorHtml).toContain("CSRF token expired");
  });
});

describe("dashboard SSR, zero-JS baseline, and anti-AI-slop rules", () => {
  it("renders initial board, columns, tasks, messages, and noscript notice directly in HTML", () => {
    const html = renderDashboardPage({
      lang: "en",
      theme: "light",
      initial: SAMPLE_INITIAL,
      cspNonce: "dash-nonce",
    });

    expect(html).toContain("Release v2 Board");
    expect(html).toContain("Ship redesigned workbench with zero regressions.");
    expect(html).toContain("Draft design tokens");
    expect(html).toContain("Build dashboard SSR");
    expect(html).toContain("Verify SMTP trigger");
    expect(html).toContain("Started <strong>SSR</strong> work.");
    expect(html).toContain("<noscript>");
    expect(html).toContain('<script nonce="dash-nonce">');
    expect(html).toContain('<script type="application/json" id="swarm-boot" nonce="dash-nonce">');
    // Style tag omits nonce on dashboard so runtime FLIP/Play style.transform stays CSP-clean.
    expect(html).toContain("<style>");
    expect(html).not.toMatch(/\son(?:click|submit|input|change)=/i);
    expect(html).not.toMatch(/(?:src|href)="(?:https?:)?\/\//);
  });

  it("safely serializes script boot JSON against closing script tag breakout", () => {
    const evil = jsonForScript({ title: "</script><script>alert(1)</script>" });
    expect(evil).not.toContain("</script>");
    expect(JSON.parse(evil).title).toBe("</script><script>alert(1)</script>");
    expect(escapeHtml(`"a" & 'b' <c>`)).toBe("&quot;a&quot; &amp; &#39;b&#39; &lt;c&gt;");
  });

  it("enforces anti-AI-slop rules across all stylesheets and rendered markup", () => {
    const allCss = `${DASHBOARD_CSS}\n${SOLO_CSS}\n${PLAY_CSS}`;
    const forbiddenIndigo = [
      "#6366f1",
      "#4f46e5",
      "#4338ca",
      "#3730a3",
      "#8b5cf6",
      "#7c3aed",
      "#a855f7",
    ];
    for (const hex of forbiddenIndigo) {
      expect(allCss.toLowerCase()).not.toContain(hex);
    }
    expect(allCss).not.toMatch(/radial-gradient|linear-gradient|backdrop-filter/i);
    expect(allCss).not.toMatch(/border-left:\s*3px/i);
    expect(allCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(allCss).toContain(':root[data-motion="paused"]');
    expect(DASHBOARD_CSS).toContain("dialog.modal:not([open])");
    expect(DASHBOARD_CSS).toMatch(/\.perch-wrap\s*\{[^}]*padding:[^;]*2\.25rem/);
    expect(DASHBOARD_CSS).toMatch(/\.st-btn\s*\{[^}]*white-space:\s*nowrap/);
    expect(DASHBOARD_CSS).toMatch(/\.chip\s*\{[^}]*white-space:\s*nowrap/);
    expect(DASHBOARD_CSS).toMatch(/\.perch-btn\s*\{[^}]*white-space:\s*nowrap/);
    expect(DASHBOARD_CSS).toMatch(/\.msg-task\s*\{[^}]*white-space:\s*nowrap/);
    expect(DASHBOARD_CSS).toMatch(/\.tag-chip\s*\{[^}]*white-space:\s*nowrap/);
    expect(DASHBOARD_CSS).toMatch(/\.composer-to\s*\{[^}]*height:\s*2\.25rem/);
    expect(DASHBOARD_CSS).toMatch(/\.composer-to\s*\{[^}]*text-overflow:\s*ellipsis/);
    expect(DASHBOARD_CSS).toMatch(/\.composer-text\s*\{[^}]*height:\s*2\.25rem/);
    expect(DASHBOARD_CSS).toMatch(/\.composer-text\s*\{[^}]*width:\s*auto/);
    expect(DASHBOARD_CSS).toMatch(/\.composer-text\s*\{[^}]*overflow:\s*hidden/);
    expect(DASHBOARD_CSS).toMatch(/\.composer-text\s*\{[^}]*text-overflow:\s*ellipsis/);
    expect(DASHBOARD_CSS).toMatch(/\.composer\s+\.btn\s*\{[^}]*height:\s*2\.25rem/);
    expect(DASHBOARD_CSS).toMatch(
      /\.combo-popover\s*\{[^}]*bottom:\s*100%;[^}]*margin-bottom:\s*6px/,
    );
  });

  it("renders searchable @ recipient combobox markup with ARIA and SSR live status options", () => {
    const html = renderDashboardPage({
      lang: "en",
      theme: "light",
      initial: SAMPLE_INITIAL,
      cspNonce: "dash-combo",
    });

    expect(html).toContain('id="msgToCombo"');
    expect(html).toContain('id="msgTo"');
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="msgToListbox"');
    expect(html).toContain('id="msgToListbox"');
    expect(html).toContain('role="listbox"');
    expect(html).toContain('role="option"');
    expect(html).toContain('data-combo-value="@all"');
    expect(html).toContain('data-combo-value="@human"');
    expect(html).toContain('data-combo-value="@ui"');
    expect(html).toContain("Working on T-2");
    expect(html).toContain('data-combo-value="@backend"');
    expect(html).toContain("Blocked on T-3");
    expect(html).toContain('id="swarm-bee-ledge"');
    expect(html).not.toContain("swarm-magpie");
  });
});

describe("multi-bee agent state mapping and SSR ledge", () => {
  it("maps agent live states with priority blocked > in_progress > claimed > review > resting", () => {
    const agents = [
      {
        name: "@lead",
        role: "lead",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:00:00Z",
      },
      {
        name: "@ui",
        role: "ui",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:00:00Z",
      },
      {
        name: "@reviewer",
        role: "reviewer",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:00:00Z",
      },
      {
        name: "@idle",
        role: "ops",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T08:00:00Z",
      },
    ];
    const tasks = [
      {
        ...SAMPLE_SNAPSHOT.tasks[0],
        id: "T-10",
        status: "in_progress" as const,
        assignee: "@lead",
        updated_at: "2026-05-01T09:05:00Z",
      },
      {
        ...SAMPLE_SNAPSHOT.tasks[0],
        id: "T-11",
        status: "blocked" as const,
        assignee: "@lead",
        updated_at: "2026-05-01T09:01:00Z",
      },
      {
        ...SAMPLE_SNAPSHOT.tasks[0],
        id: "T-12",
        status: "claimed" as const,
        assignee: "ui",
        updated_at: "2026-05-01T09:02:00Z",
      },
      {
        ...SAMPLE_SNAPSHOT.tasks[0],
        id: "T-13",
        status: "review" as const,
        assignee: "@reviewer",
        updated_at: "2026-05-01T09:03:00Z",
      },
      {
        ...SAMPLE_SNAPSHOT.tasks[0],
        id: "T-14",
        status: "done" as const,
        assignee: "@idle",
        updated_at: "2026-05-01T09:04:00Z",
      },
    ];

    const statuses = resolveAgentBeeStatuses(agents, tasks);
    expect(statuses).toHaveLength(4);
    expect(statuses[0]).toMatchObject({ agentName: "@lead", state: "blocked", taskId: "T-11" });
    expect(statuses[1]).toMatchObject({ agentName: "@ui", state: "working", taskId: "T-12" });
    expect(statuses[2]).toMatchObject({ agentName: "@reviewer", state: "review", taskId: "T-13" });
    expect(statuses[3]).toMatchObject({ agentName: "@idle", state: "resting", taskId: null });
    for (const s of statuses) {
      expect(s.paletteIndex).toBeGreaterThanOrEqual(0);
      expect(s.paletteIndex).toBeLessThan(6);
      expect(s.paletteIndex).toBe(beePaletteIndex(s.agentName, s.role));
    }

    const ledgeHtml = renderSsrBeeLedge(agents, tasks);
    expect(ledgeHtml).toContain('id="swarm-bee-ledge"');
    expect(ledgeHtml).toContain('aria-hidden="true"');
    expect(ledgeHtml).toContain('data-bee-agent="@lead"');
    expect(ledgeHtml).toContain('data-bee-state="blocked"');
    expect(ledgeHtml).toContain('data-bee-agent="@ui"');
    expect(ledgeHtml).toContain('data-bee-state="working"');
    expect(ledgeHtml).toContain('data-bee-agent="@reviewer"');
    expect(ledgeHtml).toContain('data-bee-state="review"');
    expect(ledgeHtml).toContain('data-bee-agent="@idle"');
    expect(ledgeHtml).toContain('data-bee-state="resting"');
  });
});

describe("Play layer invariants and client scripts", () => {
  it("parses both browser scripts cleanly and verifies every DOM ID and template exists", () => {
    for (const script of [DASHBOARD_CLIENT, PLAY_CLIENT]) {
      expect(() => new vm.Script(script)).not.toThrow();
      expect(script).not.toMatch(/<\/script|`|\$\{/i);
    }

    const html = renderDashboardPage({ initial: SAMPLE_INITIAL, cspNonce: "n" });
    const ids = [...DASHBOARD_CLIENT.matchAll(/\$\("([a-zA-Z0-9_-]+)"\)/g)].map((m) => m[1] ?? "");
    const dynamicDrawerIds = new Set([
      "drawerDispatchBtn",
      "notesEditor",
      "drawerAssigneeForm",
      "drawerAssigneeInput",
    ]);
    for (const id of ids) {
      if (dynamicDrawerIds.has(id)) continue;
      expect(html, `missing id="${id}"`).toContain(`id="${id}"`);
    }

    const templateRefs = [...PLAY_CLIENT.matchAll(/\btpl\("\.([a-z-]+)"\)/g)].map(
      (m) => m[1] ?? "",
    );
    expect(templateRefs.length).toBeGreaterThan(0);
    for (const cls of templateRefs) {
      expect(PLAY_TEMPLATES).toContain(`class="${cls}"`);
    }
  });

  it("keeps Play cues aria-hidden, pointer-events: none, and reduced-motion safe", () => {
    expect(PLAY_TEMPLATES).toContain('class="bee"');
    expect(PLAY_TEMPLATES).toContain('class="play-dot"');
    expect(PLAY_TEMPLATES).toContain('class="play-pollen"');
    expect(PLAY_TEMPLATES).toContain('class="play-puff"');
    expect(PLAY_TEMPLATES).toContain('class="play-confetti"');
    expect(PLAY_TEMPLATES).toContain('aria-hidden="true"');
    expect(PLAY_CSS).toContain("pointer-events: none;");
    expect(PLAY_CSS).toContain("@media (prefers-reduced-motion: reduce)");
    expect(PLAY_CSS).toContain(':root[data-motion="paused"]');
  });

  it("runs PLAY_CLIENT in a sandbox and obeys multi-bee choreography, drag threshold, pollen cap, and motion guards", () => {
    const runPlayHarness = (options: { reduced: boolean; paused: boolean }) => {
      const docListeners = new Map<string, Array<(ev: unknown) => void>>();
      const winListeners = new Map<string, Array<(ev: unknown) => void>>();
      const animateCalls: Array<{ target: string; frames: unknown }> = [];
      const fxChildren: Array<{ className: string }> = [];
      const beeNodes: Array<ReturnType<typeof makeNode>> = [];
      const filterEvents: Array<Record<string, unknown>> = [];

      const makeAnim = () => ({
        onfinish: null as (() => void) | null,
        oncancel: null as (() => void) | null,
        cancel: () => {},
      });

      const makeNode = (id: string, cls = "") => {
        const listeners = new Map<string, Array<(ev: unknown) => void>>();
        const classes = new Set<string>(cls ? cls.split(/\s+/).filter(Boolean) : []);
        const tipNode = { textContent: "" };
        const node = {
          id,
          get className() {
            return [...classes].join(" ");
          },
          set className(v: string) {
            classes.clear();
            for (const p of v.split(/\s+/).filter(Boolean)) classes.add(p);
          },
          dataset: {} as Record<string, string>,
          attrs: {} as Record<string, string>,
          style: { transform: "" },
          textContent: "",
          classList: {
            add: (c: string) => classes.add(c),
            remove: (c: string) => classes.delete(c),
            contains: (c: string) => classes.has(c),
          },
          parentNode: null as { removeChild: (c: unknown) => void } | null,
          setAttribute: (k: string, v: string) => {
            node.attrs[k] = v;
          },
          getBoundingClientRect: () => ({
            left: 120,
            top: 180,
            width: 200,
            height: 96,
            right: 320,
            bottom: 276,
          }),
          querySelector: (sel: string) => (sel === ".bee-tip" ? tipNode : null),
          querySelectorAll: () => [] as Array<ReturnType<typeof makeNode>>,
          cloneNode: () => makeNode(`${id}-clone`, node.className),
          addEventListener: (name: string, fn: (ev: unknown) => void) => {
            const list = listeners.get(name) ?? [];
            list.push(fn);
            listeners.set(name, list);
          },
          removeEventListener: (name: string, fn: (ev: unknown) => void) => {
            const list = listeners.get(name) ?? [];
            listeners.set(
              name,
              list.filter((item) => item !== fn),
            );
          },
          dispatch: (name: string, ev: unknown) => {
            for (const fn of listeners.get(name) ?? []) fn(ev);
          },
          animate: (frames: unknown) => {
            animateCalls.push({ target: id, frames });
            return makeAnim();
          },
          appendChild: (child: ReturnType<typeof makeNode>) => {
            child.parentNode = node;
            if (node.id === "swarm-fx") fxChildren.push({ className: child.className });
            if (node.id === "swarm-bees") beeNodes.push(child);
            return child;
          },
          removeChild: () => {},
          tipNode,
        };
        return node;
      };

      const perchWrap = makeNode("perch-wrap");
      perchWrap.getBoundingClientRect = () => ({
        left: 0,
        top: 50,
        width: 1000,
        height: 64,
        right: 1000,
        bottom: 114,
      });
      const agentUiBtn = makeNode("agent-ui");
      agentUiBtn.dataset.agentName = "@ui";
      const agentBeBtn = makeNode("agent-backend");
      agentBeBtn.dataset.agentName = "@backend";
      perchWrap.querySelectorAll = () => [agentUiBtn, agentBeBtn];

      const kanban = makeNode("kanban");
      kanban.getBoundingClientRect = () => ({
        left: 0,
        top: 140,
        width: 840,
        height: 640,
        right: 840,
        bottom: 780,
      });
      const cardT2 = makeNode("card-T-2");
      cardT2.dataset.taskId = "T-2";
      cardT2.getBoundingClientRect = () => ({
        left: 260,
        top: 190,
        width: 190,
        height: 110,
        right: 450,
        bottom: 300,
      });
      const cardT3 = makeNode("card-T-3");
      cardT3.dataset.taskId = "T-3";
      cardT3.getBoundingClientRect = () => ({
        left: 660,
        top: 190,
        width: 190,
        height: 110,
        right: 850,
        bottom: 300,
      });
      kanban.querySelectorAll = () => [cardT2, cardT3];

      const busHead = makeNode("sidebar-head");
      const wallBand = makeNode("wall-band");
      const beeLedge = makeNode("swarm-bee-ledge", "bee-ledge");
      const tplMap: Record<string, ReturnType<typeof makeNode>> = {
        ".bee": makeNode("tpl-bee", "bee"),
        ".play-dot": makeNode("tpl-dot", "play-dot"),
        ".play-pollen": makeNode("tpl-pollen", "play-pollen"),
        ".play-puff": makeNode("tpl-puff", "play-puff"),
        ".play-confetti": makeNode("tpl-confetti", "play-confetti"),
      };
      const templateHost = {
        content: {
          querySelector: (sel: string) => tplMap[sel] ?? null,
        },
      };

      const createdBodies: Array<ReturnType<typeof makeNode>> = [];
      const doc = {
        hidden: false,
        documentElement: {
          dataset: options.paused ? { motion: "paused" } : ({} as Record<string, string>),
          animate: () => makeAnim(),
        },
        body: {
          appendChild: (child: ReturnType<typeof makeNode>) => {
            createdBodies.push(child);
            return child;
          },
        },
        createElement: (tag: string) => makeNode(tag),
        getElementById: (id: string) => {
          if (id === "swarm-play-templates") return templateHost;
          if (id === "swarm-bee-ledge") return beeLedge;
          if (id === "kanban") return kanban;
          return null;
        },
        querySelector: (sel: string) => {
          if (sel === ".perch-wrap") return perchWrap;
          if (sel === ".sidebar-head") return busHead;
          if (sel === ".wall-band") return wallBand;
          return null;
        },
        querySelectorAll: () => [],
        addEventListener: (name: string, fn: (ev: unknown) => void) => {
          const list = docListeners.get(name) ?? [];
          list.push(fn);
          docListeners.set(name, list);
        },
        dispatchEvent: (ev: { type: string; detail?: Record<string, unknown> }) => {
          if (ev.type === "swarm:bee-filter" && ev.detail) filterEvents.push(ev.detail);
          return true;
        },
      };

      const win = {
        innerWidth: 1200,
        innerHeight: 800,
        matchMedia: () => ({ matches: options.reduced }),
        addEventListener: (name: string, fn: (ev: unknown) => void) => {
          const list = winListeners.get(name) ?? [];
          list.push(fn);
          winListeners.set(name, list);
        },
        removeEventListener: (name: string, fn: (ev: unknown) => void) => {
          const list = winListeners.get(name) ?? [];
          winListeners.set(
            name,
            list.filter((item) => item !== fn),
          );
        },
      };

      vm.runInNewContext(PLAY_CLIENT, {
        document: doc,
        window: win,
        Date,
        Math,
        Promise,
        JSON,
        Number,
        String,
        Array,
        Object,
        Boolean,
        isFinite,
      });

      const dispatch = (detail: Record<string, unknown>) => {
        for (const fn of docListeners.get("swarm:play") ?? []) fn({ detail });
      };

      dispatch({
        kind: "swarm_sync",
        agents: SAMPLE_SNAPSHOT.agents,
        tasks: SAMPLE_SNAPSHOT.tasks,
        activeAgent: "",
      });
      dispatch({ kind: "task_claimed", taskId: "T-2", assignee: "@ui" });
      dispatch({
        kind: "task_moved",
        taskId: "T-3",
        fromStatus: "in_progress",
        toStatus: "blocked",
        assignee: "@backend",
      });
      // Dispatch 6 targeted messages at once; cap must keep concurrent pollen particles <= 4.
      for (let i = 0; i < 6; i++) {
        dispatch({ kind: "message_sent", from: "@ui", to: "@backend", taskId: "T-2" });
      }
      dispatch({ kind: "board_completed", boardId: "b_1", taskCount: 3 });

      // Click on first bee triggers filter event; drag > 8px suppresses click.
      const firstBee = beeNodes[0];
      if (firstBee) {
        firstBee.dispatch("click", { preventDefault: () => {}, stopPropagation: () => {} });
        firstBee.dispatch("pointerdown", { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
        for (const fn of winListeners.get("pointermove") ?? []) fn({ clientX: 120, clientY: 112 });
        for (const fn of winListeners.get("pointerup") ?? []) fn({});
        firstBee.dispatch("click", { preventDefault: () => {}, stopPropagation: () => {} });
      }

      const fxElement = createdBodies.find((n) => n.id === "swarm-fx") ?? null;
      const beesElement = createdBodies.find((n) => n.id === "swarm-bees") ?? null;
      return { fxElement, beesElement, beeNodes, animateCalls, fxChildren, filterEvents, beeLedge };
    };

    const active = runPlayHarness({ reduced: false, paused: false });
    expect(active.fxElement?.attrs["aria-hidden"]).toBe("true");
    expect(active.beesElement?.attrs["aria-hidden"]).toBe("true");
    expect(active.beeLedge.classList.contains("hydrated")).toBe(true);
    expect(active.beeNodes).toHaveLength(2);
    expect(active.beeNodes[0]?.tipNode.textContent).toContain("Working on T-2");
    expect(active.beeNodes[1]?.tipNode.textContent).toContain("Blocked on T-3");
    expect(active.animateCalls.length).toBeGreaterThan(5);
    const pollenCount = active.fxChildren.filter((c) => c.className.includes("play-pollen")).length;
    expect(pollenCount).toBe(4);
    const confettiCount = active.fxChildren.filter((c) =>
      c.className.includes("play-confetti"),
    ).length;
    expect(confettiCount).toBe(24);
    expect(active.filterEvents).toEqual([{ agentName: "@ui" }]);

    const reduced = runPlayHarness({ reduced: true, paused: false });
    expect(reduced.animateCalls).toHaveLength(0);
    expect(reduced.beeNodes).toHaveLength(2);

    const paused = runPlayHarness({ reduced: false, paused: true });
    expect(paused.animateCalls).toHaveLength(0);
    expect(paused.beeNodes).toHaveLength(2);
  });

  it("runs DASHBOARD_CLIENT in a sandbox for filtering, drawer open, and swarm:play events", async () => {
    const html = renderDashboardPage({ lang: "en", initial: SAMPLE_INITIAL, cspNonce: "n" });
    const bootJson = /id="swarm-boot"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "{}";

    const byId = new Map<string, ReturnType<typeof makeEl>>();
    const docListeners = new Map<string, Array<(ev: unknown) => void>>();
    const emittedPlay: Array<Record<string, unknown>> = [];
    let sseHandler: (() => void) | null = null;

    const makeEl = (id: string) => {
      const listeners = new Map<string, Array<(ev: unknown) => void>>();
      const classes = new Set<string>();
      const attrs = new Map<string, string>();
      const node = {
        id,
        textContent: id === "swarm-boot" ? bootJson : "",
        innerHTML: "",
        value: "",
        hidden: false,
        disabled: false,
        scrollHeight: 200,
        scrollTop: 180,
        clientHeight: 20,
        dataset: {} as Record<string, string>,
        style: {} as Record<string, string>,
        classList: {
          add: (c: string) => classes.add(c),
          remove: (c: string) => classes.delete(c),
          contains: (c: string) => classes.has(c),
        },
        setAttribute: (k: string, v: string) => attrs.set(k, v),
        removeAttribute: (k: string) => attrs.delete(k),
        getAttribute: (k: string) => attrs.get(k) ?? null,
        contains: (other: unknown) => other === node,
        addEventListener: (name: string, fn: (ev: unknown) => void) => {
          const list = listeners.get(name) ?? [];
          list.push(fn);
          listeners.set(name, list);
        },
        dispatch: (name: string, ev: unknown) => {
          for (const fn of listeners.get(name) ?? []) fn(ev);
        },
        querySelector: () => null,
        querySelectorAll: () => [],
        closest: () => null,
        getBoundingClientRect: () => ({ left: 10, top: 10, width: 100, height: 40 }),
        showModal: () => {},
        close: () => {},
        focus: () => {},
      };
      byId.set(id, node);
      return node;
    };

    for (const id of [
      "swarm-boot",
      "boardSelect",
      "newBoardBtn",
      "newTaskBtn",
      "themeToggleBtn",
      "moreMenu",
      "menuBoardId",
      "menuMcpEndpoint",
      "copyMcpBtn",
      "motionToggleBtn",
      "boardTitle",
      "boardGoal",
      "connNotice",
      "perchRail",
      "searchInput",
      "roleFilters",
      "clearFiltersBtn",
      "mobileTabs",
      "mobMsgCount",
      "kanban",
      "agentCount",
      "msgList",
      "msgForm",
      "msgToCombo",
      "msgTo",
      "msgToListbox",
      "msgText",
      "drawerBackdrop",
      "drawer",
      "drawerHead",
      "drawerBody",
      "boardDlg",
      "boardForm",
      "boardCancelBtn",
      "bTitle",
      "bGoal",
      "dispatchDlg",
      "dispatchForm",
      "dispatchCancelBtn",
      "dispatchSubmitBtn",
      "tTitle",
      "tRole",
      "tDesc",
      "tSendMail",
      "toast",
    ]) {
      makeEl(id);
    }

    const updatedSnapshot: BoardSnapshot = {
      ...SAMPLE_SNAPSHOT,
      tasks: SAMPLE_SNAPSHOT.tasks.map((tk) => ({ ...tk, status: "done", assignee: "@ui" })),
    };

    const mockFetch = async (url: string) => {
      if (url === "/api/boards") {
        return { ok: true, status: 200, json: async () => ({ boards: [SAMPLE_BOARD] }) };
      }
      if (url.startsWith("/api/boards/")) {
        return { ok: true, status: 200, json: async () => updatedSnapshot };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    };

    const doc = {
      documentElement: { dataset: {} as Record<string, string> },
      body: { dataset: {} as Record<string, string> },
      getElementById: (id: string) => byId.get(id) ?? null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: (name: string, fn: (ev: unknown) => void) => {
        const list = docListeners.get(name) ?? [];
        list.push(fn);
        docListeners.set(name, list);
      },
      dispatchEvent: (ev: { type: string; detail?: Record<string, unknown> }) => {
        if (ev.type === "swarm:play" && ev.detail) emittedPlay.push(ev.detail);
        return true;
      },
    };

    class MockEventSource {
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set onmessage(fn: (() => void) | null) {
        sseHandler = fn;
      }
    }

    class MockCustomEvent {
      type: string;
      detail: unknown;
      constructor(type: string, init?: { detail?: unknown }) {
        this.type = type;
        this.detail = init?.detail;
      }
    }

    const win = {
      innerWidth: 1200,
      innerHeight: 800,
      location: { href: "/" },
      matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    };

    vm.runInNewContext(DASHBOARD_CLIENT, {
      document: doc,
      window: win,
      fetch: mockFetch,
      EventSource: MockEventSource,
      CustomEvent: MockCustomEvent,
      localStorage: { getItem: () => null, setItem: () => {} },
      setTimeout,
      clearTimeout,
      Date,
      Map,
      Set,
      Math,
      JSON,
      encodeURIComponent,
    });

    expect(byId.get("kanban")?.innerHTML).toContain("Draft design tokens");
    expect(emittedPlay.some((e) => e.kind === "swarm_sync")).toBe(true);

    // Searchable @ combobox opens on focus, filters on input, and supports ArrowDown + Enter + Escape
    const msgTo = byId.get("msgTo");
    const msgToListbox = byId.get("msgToListbox");
    if (msgTo) msgTo.value = "@all";
    msgTo?.dispatch("focus", {});
    expect(msgTo?.getAttribute("aria-expanded")).toBe("true");
    expect(msgToListbox?.hidden).toBe(false);
    expect(msgToListbox?.innerHTML).toContain("@all");
    expect(msgToListbox?.innerHTML).toContain("@human");
    expect(msgToListbox?.innerHTML).toContain("@ui");
    expect(msgToListbox?.innerHTML).toContain("Working on T-2");
    expect(msgToListbox?.innerHTML).toContain("@backend");
    expect(msgToListbox?.innerHTML).toContain("Blocked on T-3");

    if (msgTo) msgTo.value = "back";
    msgTo?.dispatch("input", { target: { value: "back" } });
    expect(msgToListbox?.innerHTML).toContain("@backend");
    expect(msgToListbox?.innerHTML).not.toContain('data-combo-value="@all"');

    let enterPrevented = false;
    msgTo?.dispatch("keydown", {
      key: "Enter",
      preventDefault: () => {
        enterPrevented = true;
      },
      stopPropagation: () => {},
    });
    expect(enterPrevented).toBe(true);
    expect(msgTo?.value).toBe("@backend");
    expect(msgTo?.getAttribute("aria-expanded")).toBe("false");
    expect(msgToListbox?.hidden).toBe(true);

    // Bee click custom event toggles agent filter
    for (const fn of docListeners.get("swarm:bee-filter") ?? []) {
      fn({ detail: { agentName: "@ui" } });
    }
    expect(byId.get("kanban")?.innerHTML).toContain("Build dashboard SSR");
    expect(byId.get("kanban")?.innerHTML).not.toContain("Verify SMTP trigger");
    for (const fn of docListeners.get("swarm:bee-filter") ?? []) {
      fn({ detail: { agentName: "@ui" } });
    }

    // Search filters visible tasks
    byId.get("searchInput")?.dispatch("input", { target: { value: "SMTP" } });
    expect(byId.get("kanban")?.innerHTML).toContain("Verify SMTP trigger");
    expect(byId.get("kanban")?.innerHTML).not.toContain("Draft design tokens");

    // Clicking a task card opens the detail drawer
    byId.get("kanban")?.dispatch("click", {
      target: {
        closest: (sel: string) =>
          sel === "[data-task-id]" ? { dataset: { taskId: "T-2" } } : null,
      },
    });
    expect(byId.get("drawer")?.classList.contains("open")).toBe(true);
    expect(byId.get("drawerHead")?.innerHTML).toContain("Build dashboard SSR");
    expect(byId.get("drawerBody")?.innerHTML).toContain("https://example.com/spec");

    // SSE refresh transitioning all tasks to done emits task_claimed, task_moved, and board_completed
    expect(sseHandler).not.toBeNull();
    sseHandler?.();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(emittedPlay.some((e) => e.kind === "task_claimed")).toBe(true);
    expect(emittedPlay.some((e) => e.kind === "task_moved" && e.toStatus === "done")).toBe(true);
    expect(emittedPlay.some((e) => e.kind === "board_completed" && e.taskCount === 3)).toBe(true);
  });

  it("enforces TypeScript code rules across src/ui/*", () => {
    const uiDir = path.resolve(process.cwd(), "src/ui");
    const files = fs.readdirSync(uiDir).filter((f) => f.endsWith(".ts"));
    for (const file of files) {
      const content = fs.readFileSync(path.join(uiDir, file), "utf8");
      expect(content, `${file} must not use export default`).not.toMatch(/\bexport\s+default\b/);
    }
    const indexContent = fs.readFileSync(path.join(uiDir, "index.ts"), "utf8");
    const nonExportLines = indexContent
      .split("\n")
      .map((l) => l.trim())
      .filter(
        (l) =>
          l !== "" && !l.startsWith("export") && !l.startsWith("}") && !/^[A-Za-z_,\s]+$/.test(l),
      );
    expect(nonExportLines).toEqual([]);
  });
});
