import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import type { BoardSnapshot, BoardSummary } from "../src/types.js";
import * as ui from "../src/ui/index.js";
import {
  BEE_CSS,
  BEE_SVG,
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
  HIVE_SVG,
  HUMAN_SVG,
  isBeeHome,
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
  renderBee,
  renderConsentPage,
  renderDashboardPage,
  renderErrorPage,
  renderLoginPage,
  renderMarkdown,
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
    expect(allCss).not.toContain("#swarm-bees");
    expect(allCss).not.toMatch(/body\s*\{[^}]*height:\s*100vh/);
    expect(allCss).not.toMatch(/\.bee[^{]*\{[^}]*touch-action:\s*none/);
    expect(allCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(allCss).toContain(':root[data-motion="paused"]');
    expect(DASHBOARD_CSS).toContain(".modal:not([open])");
    expect(DASHBOARD_CSS).toContain(".compose");
    expect(DASHBOARD_CSS).toContain(".to-row");
    expect(DASHBOARD_CSS).toContain(".text-row");
    expect(DASHBOARD_CSS).toContain(".combo-pop");
    expect(DASHBOARD_CSS).toContain(".pad");
    expect(DASHBOARD_CSS).toContain(".perch-slot");
    expect(DASHBOARD_CSS).toContain(".cabinet-pop");
    expect(SOLO_CSS).toContain(".sheet");
    expect(SOLO_CSS).toContain(".ledge");
    expect(SOLO_CSS).toContain(".perched");
    expect(BEE_CSS).toContain('.bee[data-state="claimed"]');
    expect(BEE_CSS).toContain('.bee[data-state="offline"]');
  });

  it("renders searchable @ recipient combobox, resident SSR bees, and +N cabinet overflow", () => {
    const html = renderDashboardPage({
      lang: "en",
      theme: "light",
      initial: SAMPLE_INITIAL,
      cspNonce: "dash-combo",
    });

    expect(html).toContain('id="msgToCombo"');
    expect(html).toContain('id="msgTo"');
    expect(html).toContain('id="toStatus"');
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
    expect(html).toContain('<span class="pad"><span class="bee bee-p0" data-bee="@ui"');
    expect(html).toContain('<span class="pad"><span class="bee bee-p1" data-bee="@backend"');
    expect(html).toContain('id="fx" aria-hidden="true"');
    expect(html).not.toContain('id="swarm-bee-ledge"');
    expect(html).not.toContain('id="swarm-bees"');
    expect(html).not.toContain("swarm-magpie");

    const manyAgents = Array.from({ length: 12 }, (_, idx) => ({
      name: `agent-${idx + 1}`,
      role: "worker",
      board_id: SAMPLE_BOARD.id,
      status: "active",
      last_seen: new Date().toISOString(),
    }));
    const crowdedHtml = renderDashboardPage({
      lang: "en",
      theme: "light",
      initial: {
        ...SAMPLE_INITIAL,
        snapshot: { ...SAMPLE_SNAPSHOT, agents: manyAgents },
      },
      cspNonce: "dash-cabinet",
    });
    expect(crowdedHtml).toContain('id="cabinetWrap"');
    expect(crowdedHtml).toContain('id="cabinetBtn"');
    expect(crowdedHtml).toContain('id="cabinetPop"');
    expect(crowdedHtml).toContain("+4 more");
    expect(crowdedHtml).toContain('data-agent="agent-1"');
    expect(crowdedHtml).toContain('data-agent="agent-8"');
    expect(crowdedHtml).toContain('data-agent="agent-12"');
  });
});

describe("multi-bee 6-state model and join-order palette", () => {
  it("maps 6 live states with priority blocked > in_progress > claimed > review > resting/offline and join-order palette", () => {
    const nowMs = Date.parse("2026-05-01T10:00:00Z");
    const agents = [
      {
        name: "@lead",
        role: "lead",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:59:00Z",
      },
      {
        name: "@ui",
        role: "ui",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:58:00Z",
      },
      {
        name: "@qa",
        role: "qa",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:57:00Z",
      },
      {
        name: "@reviewer",
        role: "reviewer",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:56:00Z",
      },
      {
        name: "@idle",
        role: "ops",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:55:00Z",
      },
      {
        name: "@away",
        role: "research",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:00:00Z",
      },
      {
        name: "@extra",
        role: "docs",
        board_id: "b1",
        status: "active",
        last_seen: "2026-05-01T09:59:00Z",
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
        status: "in_progress" as const,
        assignee: "ui",
        updated_at: "2026-05-01T09:02:00Z",
      },
      {
        ...SAMPLE_SNAPSHOT.tasks[0],
        id: "T-15",
        status: "claimed" as const,
        assignee: "@qa",
        updated_at: "2026-05-01T09:02:30Z",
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

    const statuses = resolveAgentBeeStatuses(agents, tasks, nowMs);
    expect(statuses).toHaveLength(7);
    expect(statuses[0]).toMatchObject({
      agentName: "@lead",
      state: "blocked",
      taskId: "T-11",
      paletteIndex: 0,
    });
    expect(statuses[1]).toMatchObject({
      agentName: "@ui",
      state: "working",
      taskId: "T-12",
      paletteIndex: 1,
    });
    expect(statuses[2]).toMatchObject({
      agentName: "@qa",
      state: "claimed",
      taskId: "T-15",
      paletteIndex: 2,
    });
    expect(statuses[3]).toMatchObject({
      agentName: "@reviewer",
      state: "review",
      taskId: "T-13",
      paletteIndex: 3,
    });
    expect(statuses[4]).toMatchObject({
      agentName: "@idle",
      state: "resting",
      taskId: null,
      paletteIndex: 4,
    });
    expect(statuses[5]).toMatchObject({
      agentName: "@away",
      state: "offline",
      taskId: null,
      paletteIndex: 5,
      seenMinutes: 60,
    });
    expect(statuses[6]).toMatchObject({
      agentName: "@extra",
      state: "resting",
      taskId: null,
      paletteIndex: 0,
    });
    expect(statuses.map((s) => s.paletteIndex)).toEqual([0, 1, 2, 3, 4, 5, 0]);
    expect(beePaletteIndex(7)).toBe(1);
    expect(isBeeHome("resting")).toBe(true);
    expect(isBeeHome("offline")).toBe(true);
    expect(isBeeHome("claimed")).toBe(false);
    expect(isBeeHome("working")).toBe(false);

    const soloBeeHtml = renderBee({ state: "resting", paletteIndex: 0, extraClass: "perched" });
    expect(soloBeeHtml).toContain('data-state="resting"');
    expect(soloBeeHtml).toContain("bee-p0 perched");
    expect(soloBeeHtml).not.toContain('style="');
    expect(BEE_SVG).toContain('viewBox="0 0 44 34"');
    expect(HIVE_SVG).toContain('class="hive"');
    expect(HUMAN_SVG).toContain('class="human"');
  });
});

describe("Play layer invariants and client scripts", () => {
  it("parses both browser scripts cleanly and verifies every DOM ID and template exists", () => {
    for (const script of [DASHBOARD_CLIENT, PLAY_CLIENT]) {
      expect(() => new vm.Script(script)).not.toThrow();
      expect(script).not.toMatch(/<\/script|`|\$\{/i);
    }
    expect(PLAY_CLIENT).not.toMatch(/computeAnchors|reanchorBees|bindKanbanScroll|#swarm-bees/);

    const html = renderDashboardPage({ initial: SAMPLE_INITIAL, cspNonce: "n" });
    const ids = [...DASHBOARD_CLIENT.matchAll(/\$\("([a-zA-Z0-9_-]+)"\)/g)].map((m) => m[1] ?? "");
    const dynamicIds = new Set([
      "drawerClose",
      "drawerDispatchBtn",
      "notesEditor",
      "drawerAssigneeForm",
      "drawerAssigneeInput",
      "clearFocus",
      "cabinetWrap",
      "cabinetBtn",
      "cabinetPop",
    ]);
    for (const id of ids) {
      if (dynamicIds.has(id)) continue;
      expect(html, `missing id="${id}"`).toContain(`id="${id}"`);
    }

    expect(PLAY_TEMPLATES).toContain('class="bee"');
    expect(PLAY_TEMPLATES).toContain('class="tpl-hive"');
    expect(PLAY_TEMPLATES).toContain('class="tpl-human"');
  });

  it("keeps Play cues aria-hidden, pointer-events: none, and reduced-motion safe", () => {
    expect(PLAY_TEMPLATES).toContain('id="swarm-play-templates"');
    expect(PLAY_TEMPLATES).toContain('aria-hidden="true"');
    expect(PLAY_CSS).toContain("#fx");
    expect(PLAY_CSS).toContain("pointer-events: none;");
    expect(PLAY_CSS).toContain(".bee-card");
    expect(PLAY_CSS).toContain("@media (prefers-reduced-motion: reduce)");
    expect(PLAY_CSS).toContain(':root[data-motion="paused"]');
    expect(PLAY_CSS).not.toContain("#swarm-bees");
  });

  it("runs PLAY_CLIENT in a sandbox and obeys transient flights, scroll cancellation, particle cap, confetti, drag rules, and motion guards", () => {
    const runPlayHarness = (options: { reduced: boolean; paused: boolean }) => {
      const docListeners = new Map<string, Array<(ev: unknown) => void>>();
      const winListeners = new Map<string, Array<(ev: unknown) => void>>();
      const animateCalls: Array<{ target: string; frames: unknown }> = [];
      const fxChildren: Array<ReturnType<typeof makeNode>> = [];
      const dragEndEvents: number[] = [];

      const makeAnim = () => {
        const anim = {
          playState: "running",
          onfinish: null as (() => void) | null,
          oncancel: null as (() => void) | null,
          finish: () => {
            anim.playState = "finished";
            if (anim.onfinish) anim.onfinish();
          },
          cancel: () => {
            anim.playState = "idle";
            if (anim.oncancel) anim.oncancel();
          },
        };
        return anim;
      };

      const makeNode = (id: string, cls = "") => {
        const classes = new Set<string>(cls ? cls.split(/\s+/).filter(Boolean) : []);
        const children: Array<ReturnType<typeof makeNode>> = [];
        const node = {
          id,
          nodeType: 1,
          get className() {
            return [...classes].join(" ");
          },
          set className(v: string) {
            classes.clear();
            for (const p of v.split(/\s+/).filter(Boolean)) classes.add(p);
          },
          dataset: {} as Record<string, string>,
          attrs: {} as Record<string, string>,
          style: { transform: "", visibility: "" } as Record<string, string>,
          innerHTML: "",
          textContent: "",
          children,
          classList: {
            add: (c: string) => classes.add(c),
            remove: (c: string) => classes.delete(c),
            contains: (c: string) => classes.has(c),
            toggle: (c: string, force?: boolean) => {
              if (force === undefined) {
                if (classes.has(c)) classes.delete(c);
                else classes.add(c);
              } else if (force) classes.add(c);
              else classes.delete(c);
            },
          },
          parentNode: null as {
            removeChild: (c: unknown) => void;
            appendChild: (c: unknown) => unknown;
          } | null,
          setAttribute: (k: string, v: string) => {
            node.attrs[k] = v;
          },
          getAttribute: (k: string) => node.attrs[k] ?? null,
          getBoundingClientRect: () => ({
            left: 120,
            top: 180,
            width: 34,
            height: 26,
            right: 154,
            bottom: 206,
          }),
          closest: (sel: string) => {
            if (sel.includes(".bee[data-bee]") && node.dataset.bee) return node;
            if (sel === ".card") return cardHost;
            return null;
          },
          contains: (other: unknown) => other === node,
          querySelector: () => null,
          querySelectorAll: () => [] as Array<ReturnType<typeof makeNode>>,
          cloneNode: () => makeNode(`${id}-clone`, node.className),
          animate: (frames: unknown) => {
            animateCalls.push({ target: node.className || id, frames });
            return makeAnim();
          },
          appendChild: (child: ReturnType<typeof makeNode>) => {
            child.parentNode = node;
            children.push(child);
            if (node.id === "fx") fxChildren.push(child);
            return child;
          },
          removeChild: (child: ReturnType<typeof makeNode>) => {
            const idx = children.indexOf(child);
            if (idx >= 0) children.splice(idx, 1);
            if (node.id === "fx") {
              const fxIdx = fxChildren.indexOf(child);
              if (fxIdx >= 0) fxChildren.splice(fxIdx, 1);
            }
          },
          remove: () => {
            node.parentNode?.removeChild(node);
          },
        };
        return node;
      };

      const fxNode = makeNode("fx");
      fxNode.setAttribute("aria-hidden", "true");
      const wallNode = makeNode("wall", "wall");
      wallNode.getBoundingClientRect = () => ({
        left: 0,
        top: 0,
        width: 900,
        height: 180,
        right: 900,
        bottom: 180,
      });
      const shelfNode = makeNode("shelf", "shelf");
      shelfNode.getBoundingClientRect = () => ({
        left: 0,
        top: 180,
        width: 900,
        height: 80,
        right: 900,
        bottom: 260,
      });
      const cardHost = makeNode("card-T-2", "card");
      const sendBtn = makeNode("sendBtn", "btn primary send");
      const beeUi = makeNode("bee-ui", "bee bee-p0");
      beeUi.dataset.bee = "@ui";
      beeUi.dataset.state = "working";
      beeUi.style.visibility = "hidden";
      const beeBe = makeNode("bee-be", "bee bee-p1");
      beeBe.dataset.bee = "@backend";
      beeBe.dataset.state = "blocked";
      const beeHome = makeNode("bee-home", "bee bee-p2");
      beeHome.dataset.bee = "@ops";
      beeHome.dataset.state = "resting";

      const tplBee = makeNode("tpl-bee", "bee");
      const templateHost = {
        content: {
          querySelector: (sel: string) => (sel === ".bee" ? tplBee : null),
        },
      };

      const doc = {
        hidden: false,
        documentElement: {
          dataset: options.paused ? { motion: "paused" } : ({} as Record<string, string>),
          classList: makeNode("html").classList,
          animate: () => makeAnim(),
        },
        body: {
          appendChild: (child: ReturnType<typeof makeNode>) => child,
        },
        createElement: (tag: string) => makeNode(tag),
        getElementById: (id: string) => {
          if (id === "fx") return fxNode;
          if (id === "shelf") return shelfNode;
          if (id === "sendBtn") return sendBtn;
          if (id === "swarm-play-templates") return templateHost;
          return null;
        },
        querySelector: (sel: string) => {
          if (sel === ".wall") return wallNode;
          return null;
        },
        querySelectorAll: (sel: string) => {
          if (sel === ".perch-slot .bee") return [beeHome];
          if (sel.includes(".bee[data-bee]")) return [beeUi, beeBe, beeHome];
          if (sel.includes("#fx")) return [...fxChildren];
          return [];
        },
        addEventListener: (name: string, fn: (ev: unknown) => void) => {
          const list = docListeners.get(name) ?? [];
          list.push(fn);
          docListeners.set(name, list);
        },
        removeEventListener: (name: string, fn: (ev: unknown) => void) => {
          const list = docListeners.get(name) ?? [];
          docListeners.set(
            name,
            list.filter((item) => item !== fn),
          );
        },
        dispatchEvent: (ev: { type: string }) => {
          if (ev.type === "swarm:drag-end") dragEndEvents.push(1);
          return true;
        },
      };

      const win = {
        innerWidth: 1200,
        innerHeight: 800,
        matchMedia: (q: string) => ({
          matches: q.includes("reduced-motion") ? options.reduced : true,
        }),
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

      let timers: Array<() => void> = [];
      const fakeSetTimeout = (fn: () => void) => {
        timers.push(fn);
        return timers.length;
      };
      const fakeClearTimeout = () => {};

      vm.runInNewContext(PLAY_CLIENT, {
        document: doc,
        window: win,
        performance: { now: () => 5000 },
        setTimeout: fakeSetTimeout,
        clearTimeout: fakeClearTimeout,
        CustomEvent: class {
          type: string;
          constructor(type: string) {
            this.type = type;
          }
        },
        Date,
        Math,
        Promise,
        JSON,
        Number,
        String,
        Array,
        Object,
        Boolean,
        Set,
        Map,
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
        movers: ["@ui"],
        fromCenters: { "@ui": { x: 80, y: 120, w: 42, h: 32 } },
        targetCenters: { "@ui": { x: 420, y: 240, w: 33, h: 26 } },
      });
      const fxDuringFlight = fxChildren.length;
      for (const fn of docListeners.get("scroll") ?? []) fn({ target: doc });
      const fxAfterScroll = fxChildren.length;
      const hiddenAfterScroll = [beeUi, beeBe, beeHome].filter(
        (b) => b.style.visibility === "hidden",
      ).length;

      for (let i = 0; i < 6; i++) {
        dispatch({ kind: "message_sent", from: "@ui", to: "@backend", taskId: "T-2" });
      }
      const grainCount = fxChildren.filter((c) => c.className.includes("grain")).length;

      timers = [];
      dispatch({ kind: "board_completed", boardId: "b_1", taskCount: 3 });
      for (const fn of timers) fn();
      const confettiCount = fxChildren.filter((c) => c.className.includes("scrap")).length;

      for (const fn of docListeners.get("pointerdown") ?? []) {
        fn({ target: beeBe, button: 0, pointerType: "touch", clientX: 100, clientY: 100 });
      }
      for (const fn of winListeners.get("pointermove") ?? []) fn({ clientX: 150, clientY: 150 });
      const touchHeld = beeBe.classList.contains("held");

      for (const fn of docListeners.get("pointerdown") ?? []) {
        fn({ target: beeBe, button: 0, pointerType: "mouse", clientX: 100, clientY: 100 });
      }
      for (const fn of winListeners.get("pointermove") ?? []) fn({ clientX: 140, clientY: 125 });
      const mouseHeld = beeBe.classList.contains("held");
      for (const fn of winListeners.get("pointerup") ?? []) fn({});

      return {
        fxDuringFlight,
        fxAfterScroll,
        hiddenAfterScroll,
        grainCount,
        confettiCount,
        touchHeld,
        mouseHeld,
        animateCalls,
      };
    };

    const active = runPlayHarness({ reduced: false, paused: false });
    expect(active.fxDuringFlight).toBeGreaterThan(0);
    expect(active.fxAfterScroll).toBe(0);
    expect(active.hiddenAfterScroll).toBe(0);
    expect(active.grainCount).toBe(4);
    expect(active.confettiCount).toBe(64);
    expect(active.touchHeld).toBe(false);
    expect(active.mouseHeld).toBe(true);
    expect(active.animateCalls.length).toBeGreaterThan(10);

    const reduced = runPlayHarness({ reduced: true, paused: false });
    expect(reduced.animateCalls).toHaveLength(0);
    expect(reduced.fxDuringFlight).toBe(0);
    expect(reduced.hiddenAfterScroll).toBe(0);

    const paused = runPlayHarness({ reduced: false, paused: true });
    expect(paused.animateCalls).toHaveLength(0);
    expect(paused.fxDuringFlight).toBe(0);
    expect(paused.hiddenAfterScroll).toBe(0);
  });

  it("runs DASHBOARD_CLIENT in a sandbox for focus dimming, search filtering, 2-row combobox, drawer open, and swarm:play events", async () => {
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
          toggle: (c: string, force?: boolean) => {
            if (force === undefined) {
              if (classes.has(c)) classes.delete(c);
              else classes.add(c);
            } else if (force) classes.add(c);
            else classes.delete(c);
          },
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
        select: () => {},
      };
      byId.set(id, node);
      return node;
    };

    for (const id of [
      "swarm-boot",
      "boardSelect",
      "motionToggleBtn",
      "motionToggleBtnM",
      "themeToggleBtn",
      "themeToggleBtnM",
      "moreMenu",
      "menuBoardId",
      "menuMcpEndpoint",
      "newBoardBtn",
      "copyMcpBtn",
      "newTaskBtn",
      "newTaskBtnM",
      "boardTitle",
      "boardSub",
      "boardGoal",
      "down",
      "connNotice",
      "shelf",
      "viewbar",
      "mobMsgCount",
      "tools",
      "searchInput",
      "roleFilters",
      "focusNote",
      "clearFiltersBtn",
      "kanban",
      "rail",
      "liveStatus",
      "msgList",
      "msgForm",
      "msgToCombo",
      "msgTo",
      "toStatus",
      "msgText",
      "sendBtn",
      "msgToListbox",
      "drawerBackdrop",
      "drawer",
      "drawerGrab",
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
      "said",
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
      documentElement: {
        dataset: {} as Record<string, string>,
        style: {} as Record<string, string>,
        classList: makeEl("html").classList,
      },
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
      innerWidth: 1280,
      innerHeight: 800,
      location: { href: "/" },
      matchMedia: (q: string) => ({
        matches: q.includes("min-width: 900px"),
        addEventListener: () => {},
      }),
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
      setInterval: () => 0,
      clearInterval: () => {},
      Date,
      Map,
      Set,
      Math,
      JSON,
      encodeURIComponent,
    });

    expect(byId.get("kanban")?.innerHTML).toContain("Draft design tokens");
    expect(emittedPlay.some((e) => e.kind === "swarm_sync")).toBe(true);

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
    expect(msgToListbox?.innerHTML).toContain("<mark>back</mark>");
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
    expect(byId.get("toStatus")?.textContent).toBe("Blocked on T-3");
    expect(msgTo?.getAttribute("aria-expanded")).toBe("false");
    expect(msgToListbox?.hidden).toBe(true);

    for (const fn of docListeners.get("swarm:bee-filter") ?? []) {
      fn({ detail: { agentName: "@ui" } });
    }
    expect(byId.get("kanban")?.innerHTML).toContain('class="card mine" data-task-id="T-2"');
    expect(byId.get("kanban")?.innerHTML).toContain('class="card dim" data-task-id="T-3"');
    expect(byId.get("focusNote")?.hidden).toBe(false);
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
          sel === ".card-open"
            ? { closest: () => ({ dataset: { taskId: "T-2" } }) }
            : sel === "[data-task-id]"
              ? { dataset: { taskId: "T-2" } }
              : null,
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
