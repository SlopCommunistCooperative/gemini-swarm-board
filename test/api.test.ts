import fs from "node:fs";
import type http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getMailerConfig, sendTriggerEmail } from "../src/infra/index.js";
import { createSwarmServer, type SwarmServerInstance } from "../src/server.js";

function getBoundPort(server: http.Server): number {
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("Expected bound TCP port");
  return addr.port;
}

describe("REST API, session auth, prefs cookies, SSE, and email dispatch", () => {
  let stateDir: string;
  let instance: SwarmServerInstance;
  let baseUrl: string;
  let sentEmails: Array<{ subject: string; text: string }>;
  const password = "api-test-password";

  beforeEach(async () => {
    stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "swarm-api-test-"));
    sentEmails = [];
    instance = createSwarmServer({
      env: {
        SWARM_HOST: "127.0.0.1",
        SWARM_PORT: "0",
        SWARM_STATE_DIR: stateDir,
        SWARM_PASSWORD: password,
      },
      sendTriggerEmail: async ({ subject, text }) => {
        sentEmails.push({ subject, text });
        return { ok: true, to: "ops@example.com", subject };
      },
    });
    await new Promise<void>((resolve) => {
      instance.server.listen(0, "127.0.0.1", () => resolve());
    });
    baseUrl = `http://127.0.0.1:${getBoundPort(instance.server)}`;
  });

  afterEach(async () => {
    await instance.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  });

  async function login(): Promise<string> {
    const res = await fetch(`${baseUrl}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({ password }),
    });
    expect(res.status).toBe(302);
    const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    expect(cookie.startsWith("swarm_sid=")).toBe(true);
    return cookie;
  }

  it("exposes /health, enforces login auth, and supports /logout", async () => {
    const healthRes = await fetch(`${baseUrl}/health`);
    expect(healthRes.status).toBe(200);
    const health = await healthRes.json();
    expect(health.ok).toBe(true);
    expect(health.service).toBe("gemini-swarm-board");
    expect(health.boards).toBe(0);
    expect(health.oauth.enabled).toBe(true);

    // Unauthenticated / redirects to /login, /api/* returns 401
    const homeUnauth = await fetch(`${baseUrl}/`, { redirect: "manual" });
    expect(homeUnauth.status).toBe(302);
    expect(homeUnauth.headers.get("location")).toBe("/login");

    const apiUnauth = await fetch(`${baseUrl}/api/boards`);
    expect(apiUnauth.status).toBe(401);

    // GET /login renders solo page with strict CSP and /login prefs redirect
    const loginGet = await fetch(`${baseUrl}/login`);
    expect(loginGet.status).toBe(200);
    expect(loginGet.headers.get("content-security-policy")).toContain("default-src 'none'");
    const loginGetHtml = await loginGet.text();
    expect(loginGetHtml).toContain('name="redirect" value="/login"');

    // Wrong password -> 403 and preserves /login prefs redirect
    const badLogin = await fetch(`${baseUrl}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ password: "nope" }),
    });
    expect(badLogin.status).toBe(403);
    const badLoginHtml = await badLogin.text();
    expect(badLoginHtml).toContain('name="redirect" value="/login"');

    // Correct login -> dashboard loads with CSP nonce
    const cookie = await login();
    const dashRes = await fetch(`${baseUrl}/`, { headers: { Cookie: cookie } });
    expect(dashRes.status).toBe(200);
    expect(dashRes.headers.get("content-security-policy")).toContain("script-src 'nonce-");

    // POST /logout invalidates session
    const logoutRes = await fetch(`${baseUrl}/logout`, {
      method: "POST",
      headers: { Cookie: cookie },
      redirect: "manual",
    });
    expect(logoutRes.status).toBe(303);
    expect(logoutRes.headers.get("location")).toBe("/login");

    const afterLogout = await fetch(`${baseUrl}/api/boards`, { headers: { Cookie: cookie } });
    expect(afterLogout.status).toBe(401);
  });

  it("handles POST /prefs for form redirects and JSON updates safely", async () => {
    // Form POST sets cookies and sanitizes open-redirect targets
    const formRes = await fetch(`${baseUrl}/prefs`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({
        lang: "zh",
        theme: "dark",
        redirect: "https://evil.example.com/phish",
      }),
    });
    expect(formRes.status).toBe(303);
    expect(formRes.headers.get("location")).toBe("/");
    const setCookies = formRes.headers.getSetCookie();
    expect(setCookies.some((c) => c.startsWith("swarm_lang=zh;"))).toBe(true);
    expect(setCookies.some((c) => c.startsWith("swarm_theme=dark;"))).toBe(true);

    // JSON POST returns 204 and clears theme cookie when set to system
    const jsonRes = await fetch(`${baseUrl}/prefs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang: "en", theme: "system" }),
    });
    expect(jsonRes.status).toBe(204);
    const jsonCookies = jsonRes.headers.getSetCookie();
    expect(jsonCookies.some((c) => c.startsWith("swarm_lang=en;"))).toBe(true);
    expect(jsonCookies.some((c) => c.includes("swarm_theme=;") && c.includes("Max-Age=0"))).toBe(
      true,
    );
  });

  it("handles boards, messages, task PATCH/PUT, dispatch email, and SSE /api/events", async () => {
    const cookie = await login();

    // Create board
    const createRes = await fetch(`${baseUrl}/api/boards`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ title: "Release 1.0", goal: "Zero regressions" }),
    });
    expect(createRes.status).toBe(201);
    const board = await createRes.json();

    // Open SSE stream before mutating state
    const sseController = new AbortController();
    const sseRes = await fetch(`${baseUrl}/api/events`, {
      headers: { Cookie: cookie },
      signal: sseController.signal,
    });
    expect(sseRes.status).toBe(200);
    const reader = sseRes.body?.getReader();
    expect(reader).toBeTruthy();

    // Dispatch task without email
    const dispatchNoEmail = await fetch(
      `${baseUrl}/api/boards/${encodeURIComponent(board.id)}/dispatch`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
          title: "Write release notes",
          description: "Cover all breaking changes",
          role: "docs",
          send_email: false,
        }),
      },
    );
    expect(dispatchNoEmail.status).toBe(201);
    const d1 = await dispatchNoEmail.json();
    expect(d1.ok).toBe(true);
    expect(d1.email_sent).toBe(false);
    expect(sentEmails).toHaveLength(0);

    // Read SSE stream chunks and confirm live task_added event arrived
    let sseText = "";
    const decoder = new TextDecoder();
    while (!sseText.includes("task_added") && reader) {
      const chunk = await reader.read();
      if (chunk.done) break;
      sseText += decoder.decode(chunk.value, { stream: true });
    }
    sseController.abort();
    expect(sseText).toContain("task_added");

    // Dispatch task WITH email
    const dispatchWithEmail = await fetch(
      `${baseUrl}/api/boards/${encodeURIComponent(board.id)}/dispatch`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
          title: "Verify production health",
          description: "Check /health",
          role: "ops",
          send_email: true,
        }),
      },
    );
    expect(dispatchWithEmail.status).toBe(201);
    const d2 = await dispatchWithEmail.json();
    expect(d2.email_sent).toBe(true);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.subject).toBe(
      `[SWARM-TASK] ${board.id} ${d2.task.id} Verify production health`,
    );

    // PATCH & PUT /api/tasks/:id
    const patchRes = await fetch(`${baseUrl}/api/tasks/${encodeURIComponent(d1.task.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        status: "review",
        notes: "**Ready** for QA",
        artifacts: ["CHANGELOG.md"],
      }),
    });
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.ok).toBe(true);
    expect(patched.task.status).toBe("review");
    expect(patched.task.notes).toBe("**Ready** for QA");
    expect(patched.task.artifacts).toEqual(["CHANGELOG.md"]);

    const putRes = await fetch(`${baseUrl}/api/tasks/${encodeURIComponent(d1.task.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "done" }),
    });
    expect(putRes.status).toBe(200);
    expect((await putRes.json()).task.status).toBe("done");

    // Re-dispatch existing task via email
    const redispatch = await fetch(
      `${baseUrl}/api/tasks/${encodeURIComponent(d2.task.id)}/dispatch`,
      {
        method: "POST",
        headers: { Cookie: cookie },
      },
    );
    expect(redispatch.status).toBe(200);
    expect((await redispatch.json()).email_sent).toBe(true);
    expect(sentEmails).toHaveLength(2);

    // Post message and verify snapshot
    const msgRes = await fetch(`${baseUrl}/api/boards/${encodeURIComponent(board.id)}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ from: "@human", to: "@all", content: "Ship it" }),
    });
    expect(msgRes.status).toBe(201);

    const snapRes = await fetch(`${baseUrl}/api/boards/${encodeURIComponent(board.id)}`, {
      headers: { Cookie: cookie },
    });
    expect(snapRes.status).toBe(200);
    const snap = await snapRes.json();
    expect(snap.tasks).toHaveLength(2);
    expect(snap.messages.some((m: { content: string }) => m.content === "Ship it")).toBe(true);
  });

  it("reports unconfigured mailer cleanly", async () => {
    const cfg = getMailerConfig({});
    expect(cfg.configured).toBe(false);
    expect(cfg.host).toBe("smtp.gmail.com");
    expect(cfg.port).toBe(465);

    await expect(sendTriggerEmail({ subject: "test", text: "body", env: {} })).rejects.toThrow(
      /SMTP is not configured/,
    );
  });
});
