import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_CORE_PATH,
    "playwright-core",
    "/tmp/pw/node_modules/playwright-core",
  ].filter(Boolean);
  for (const target of candidates) {
    try {
      return require(target);
    } catch {}
  }
  throw new Error("Could not load playwright-core. Set PLAYWRIGHT_CORE_PATH.");
}

function findChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/home/ubuntu/.cache/ms-playwright/chromium-1228/chrome-linux/chrome",
    "/home/ubuntu/.cache/ms-playwright/chromium-1243/chrome-linux-arm64/chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close(() => reject(new Error("Could not allocate TCP port")));
        return;
      }
      const port = addr.port;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

async function waitForHealth(baseUrl, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Timed out waiting for ${baseUrl}/health`);
}

function seedStateDir(stateDir) {
  const now = Date.now();
  const minsAgo = (m) => new Date(now - m * 60_000).toISOString();
  const boardId = "b_verify01";
  const crowdedBoardId = "b_crowd02";

  const mainAgents = [
    { name: "ada", role: "backend", board_id: boardId, status: "active", last_seen: minsAgo(0) },
    { name: "bo", role: "frontend", board_id: boardId, status: "active", last_seen: minsAgo(1) },
    { name: "cy", role: "reviewer", board_id: boardId, status: "active", last_seen: minsAgo(0) },
    { name: "dee", role: "qa", board_id: boardId, status: "active", last_seen: minsAgo(2) },
    { name: "eli", role: "docs", board_id: boardId, status: "active", last_seen: minsAgo(4) },
    { name: "fay", role: "devops", board_id: boardId, status: "active", last_seen: minsAgo(6) },
    { name: "gus", role: "research", board_id: boardId, status: "active", last_seen: minsAgo(42) },
  ];

  const crowdedAgents = Array.from({ length: 12 }, (_, idx) => ({
    name: `worker-${idx + 1}`,
    role: idx % 2 === 0 ? "backend" : "frontend",
    board_id: crowdedBoardId,
    status: "active",
    last_seen: minsAgo(idx > 10 ? 35 : 1),
  }));

  const agentsRecord = {};
  for (const agent of [...mainAgents, ...crowdedAgents]) {
    agentsRecord[`${agent.board_id}:${agent.name}`] = agent;
  }

  const tasks = [
    {
      id: "T-1",
      board_id: boardId,
      title: "Draft webhook retry policy",
      description: "Exponential backoff with jitter, capped at five minutes.",
      role: "backend",
      status: "done",
      assignee: "ada",
      depends_on: [],
      artifacts: ["docs/retry-policy.md"],
      notes: "Policy approved.",
      created_by: "@human",
      created_at: minsAgo(200),
      updated_at: minsAgo(180),
    },
    {
      id: "T-2",
      board_id: boardId,
      title: "Payment state diagram",
      description: "Settled, failed and refunded are terminal states.",
      role: "reviewer",
      status: "done",
      assignee: "cy",
      depends_on: [],
      artifacts: ["docs/payment-states.md"],
      notes: "",
      created_by: "@human",
      created_at: minsAgo(190),
      updated_at: minsAgo(150),
    },
    {
      id: "T-3",
      board_id: boardId,
      title: "Wire payment webhook retries",
      description:
        "Implement the retry worker described in T-1.\n\n- Back off with jitter, cap at `5m`\n- Park failures in `webhook_dlq`",
      role: "backend",
      status: "in_progress",
      assignee: "ada",
      depends_on: ["T-1"],
      artifacts: ["src/payments/retry-worker.ts", "docs/adr/0042-webhook-retries.md"],
      notes: "Worker merged behind `RETRY_V2`. DLQ handler next.",
      created_by: "@human",
      created_at: minsAgo(90),
      updated_at: minsAgo(12),
    },
    {
      id: "T-4",
      board_id: boardId,
      title: "Checkout error states",
      description: "Declined, expired card and network failure in both languages.",
      role: "frontend",
      status: "in_progress",
      assignee: "bo",
      depends_on: ["T-2"],
      artifacts: [],
      notes: "",
      created_by: "@human",
      created_at: minsAgo(80),
      updated_at: minsAgo(6),
    },
    {
      id: "T-5",
      board_id: boardId,
      title: "Review refund idempotency keys",
      description: "Keys are scoped per merchant; check the header names.",
      role: "reviewer",
      status: "review",
      assignee: "cy",
      depends_on: [],
      artifacts: ["src/payments/idempotency.ts"],
      notes: "",
      created_by: "@human",
      created_at: minsAgo(75),
      updated_at: minsAgo(3),
    },
    {
      id: "T-6",
      board_id: boardId,
      title: "Load test the callback endpoint",
      description: "200 rps against staging for ten minutes.",
      role: "qa",
      status: "claimed",
      assignee: "dee",
      depends_on: [],
      artifacts: [],
      notes: "",
      created_by: "@human",
      created_at: minsAgo(60),
      updated_at: minsAgo(2),
    },
    {
      id: "T-7",
      board_id: boardId,
      title: "Rotate sandbox API keys",
      description: "Old keys expire tonight at 23:00.",
      role: "devops",
      status: "blocked",
      assignee: "fay",
      depends_on: [],
      artifacts: [],
      notes: "Waiting on the vendor to re-issue keys.",
      created_by: "@human",
      created_at: minsAgo(55),
      updated_at: minsAgo(25),
    },
    {
      id: "T-8",
      board_id: boardId,
      title: "Migration notes for v2 API",
      description: "What changes for integrators, with before and after payloads.",
      role: "docs",
      status: "todo",
      assignee: null,
      depends_on: [],
      artifacts: [],
      notes: "",
      created_by: "@human",
      created_at: minsAgo(50),
      updated_at: minsAgo(40),
    },
    {
      id: "T-9",
      board_id: boardId,
      title: "Retry metrics on the ops dashboard",
      description: "Attempts, DLQ depth and oldest parked event.",
      role: "devops",
      status: "todo",
      assignee: null,
      depends_on: ["T-3"],
      artifacts: [],
      notes: "",
      created_by: "@human",
      created_at: minsAgo(45),
      updated_at: minsAgo(35),
    },
    {
      id: "T-10",
      board_id: boardId,
      title: "Audit PCI log redaction",
      description: "Make sure PANs never reach the request log.",
      role: "security",
      status: "todo",
      assignee: null,
      depends_on: [],
      artifacts: [],
      notes: "",
      created_by: "@human",
      created_at: minsAgo(40),
      updated_at: minsAgo(30),
    },
    {
      id: "T-11",
      board_id: boardId,
      title: "Publish changelog draft",
      description: "Draft is in the docs repo for review.",
      role: "docs",
      status: "done",
      assignee: "eli",
      depends_on: [],
      artifacts: ["CHANGELOG.md"],
      notes: "",
      created_by: "@human",
      created_at: minsAgo(35),
      updated_at: minsAgo(20),
    },
    {
      id: "T-12",
      board_id: crowdedBoardId,
      title: "Verify overflow cabinet",
      description: "Board with 12 registered agents.",
      role: "backend",
      status: "in_progress",
      assignee: "worker-1",
      depends_on: [],
      artifacts: [],
      notes: "",
      created_by: "@human",
      created_at: minsAgo(15),
      updated_at: minsAgo(5),
    },
  ];

  const messages = [
    {
      id: 1,
      board_id: boardId,
      from: "ada",
      to: "@all",
      task_id: "T-3",
      content: "Retry worker is in. Backoff caps at `5m`; the DLQ handler is next.",
      ts: minsAgo(34),
    },
    {
      id: 2,
      board_id: boardId,
      from: "fay",
      to: "@human",
      task_id: "T-7",
      content: "Sandbox keys expire tonight and the vendor has not re-issued them.",
      ts: minsAgo(25),
    },
    {
      id: 3,
      board_id: boardId,
      from: "@human",
      to: "@fay",
      task_id: "T-7",
      content: "Pinged support, ticket 4821.",
      ts: minsAgo(20),
    },
    {
      id: 4,
      board_id: boardId,
      from: "cy",
      to: "@bo",
      task_id: "T-5",
      content: "Refund keys look right. Two nits on the retry header names.",
      ts: minsAgo(2),
    },
  ];

  const state = {
    boards: [
      {
        id: boardId,
        title: "Payments revamp",
        goal: "Ship webhook retries, idempotency review, and key rotation.",
        status: "active",
        created_at: minsAgo(240),
        updated_at: minsAgo(1),
      },
      {
        id: crowdedBoardId,
        title: "Crowded swarm board",
        goal: "Verify +N cabinet with 12 agents.",
        status: "active",
        created_at: minsAgo(120),
        updated_at: minsAgo(5),
      },
    ],
    tasks,
    messages,
    agents: agentsRecord,
    nextMsgId: 5,
    nextTaskSeq: 13,
  };

  fs.writeFileSync(path.join(stateDir, "board-state.json"), JSON.stringify(state, null, 2));
}

async function loginCookie(baseUrl, password) {
  const res = await fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    redirect: "manual",
    body: new URLSearchParams({ password }),
  });
  if (res.status !== 302) {
    throw new Error(`Login failed with HTTP ${res.status}`);
  }
  const cookieHeader = res.headers.get("set-cookie") ?? "";
  const match = cookieHeader.match(/swarm_sid=([^;]+)/);
  if (!match?.[1]) throw new Error("Missing swarm_sid cookie");
  return match[1];
}

async function run() {
  const { chromium } = loadPlaywright();
  const chromePath = findChromePath();
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "swarm-e2e-"));
  const screenshotDir = process.env.SCREENSHOT_DIR || "";
  if (screenshotDir) fs.mkdirSync(screenshotDir, { recursive: true });

  seedStateDir(stateDir);
  const port = await findFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const password = "e2e-verify-password";

  const serverProc = spawn(process.execPath, [path.resolve("dist/cli.js")], {
    env: {
      ...process.env,
      SWARM_HOST: "127.0.0.1",
      SWARM_PORT: String(port),
      SWARM_STATE_DIR: stateDir,
      SWARM_PASSWORD: password,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let serverStderr = "";
  serverProc.stderr.on("data", (chunk) => {
    serverStderr += chunk.toString();
  });

  const checks = [];
  const record = (name, pass, detail) => {
    checks.push({ name, pass: Boolean(pass), detail });
    console.log(`${pass ? "PASS" : "FAIL"} ${name}${detail !== undefined ? `  ${JSON.stringify(detail)}` : ""}`);
  };

  let browser;
  try {
    await waitForHealth(baseUrl);
    const sid = await loginCookie(baseUrl, password);

    browser = await chromium.launch({
      executablePath: chromePath,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });

    const newAuthedPage = async (opts) => {
      const context = await browser.newContext({
        viewport: opts.viewport,
        reducedMotion: opts.reducedMotion,
        hasTouch: opts.hasTouch,
        isMobile: opts.isMobile,
      });
      const cookies = [{ name: "swarm_sid", value: sid, url: baseUrl }];
      if (opts.theme) cookies.push({ name: "swarm_theme", value: opts.theme, url: baseUrl });
      if (opts.lang) cookies.push({ name: "swarm_lang", value: opts.lang, url: baseUrl });
      await context.addCookies(cookies);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      });
      return { context, page, errors };
    };

    const relOffsets = (page) =>
      page.evaluate(() => {
        const out = {};
        document.querySelectorAll(".pad .bee[data-bee]").forEach((b) => {
          const card = b.closest(".card");
          if (!card) return;
          const c = card.getBoundingClientRect();
          const r = b.getBoundingClientRect();
          out[b.dataset.bee] = [Math.round(r.left - c.left), Math.round(r.top - c.top)];
        });
        document.querySelectorAll(".perch-slot .bee[data-bee]").forEach((b) => {
          const perch = b.closest(".perch");
          if (!perch) return;
          const c = perch.getBoundingClientRect();
          const r = b.getBoundingClientRect();
          out[b.dataset.bee] = [Math.round(r.left - c.left), Math.round(r.top - c.top)];
        });
        return out;
      });

    for (const cfg of [
      { w: 375, h: 667, theme: "light", mobile: true },
      { w: 390, h: 844, theme: "dark", mobile: true },
      { w: 1280, h: 800, theme: "light", mobile: false },
      { w: 1440, h: 900, theme: "dark", mobile: false },
    ]) {
      const { context, page, errors } = await newAuthedPage({
        viewport: { width: cfg.w, height: cfg.h },
        theme: cfg.theme,
        hasTouch: cfg.mobile,
        isMobile: cfg.mobile,
      });
      await page.goto(`${baseUrl}/`, { waitUntil: "load" });
      await page.waitForTimeout(250);

      if (screenshotDir) {
        await page.screenshot({
          path: path.join(screenshotDir, `dashboard-${cfg.w}x${cfg.h}-${cfg.theme}.png`),
        });
      }

      const before = await relOffsets(page);
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(200);
      await page.evaluate(() => {
        const shelf = document.getElementById("shelf");
        if (shelf) shelf.scrollLeft = 200;
      });
      await page.waitForTimeout(120);
      const after = await relOffsets(page);

      const drift = Object.keys(before).filter(
        (k) => !after[k] || before[k][0] !== after[k][0] || before[k][1] !== after[k][1],
      );
      const beeCount = Object.keys(before).length;
      const themeApplied = await page.evaluate(() => document.documentElement.dataset.theme);
      record(
        `drift ${cfg.w}x${cfg.h} (${cfg.theme})`,
        beeCount === 7 && drift.length === 0 && themeApplied === cfg.theme && errors.length === 0,
        { beeCount, drift, themeApplied, errors },
      );
      await context.close();
    }

    {
      const { context, page, errors } = await newAuthedPage({
        viewport: { width: 1280, height: 800 },
        theme: "light",
      });
      await page.goto(`${baseUrl}/`, { waitUntil: "load" });
      await page.waitForTimeout(200);

      await fetch(`${baseUrl}/api/tasks/T-8`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `swarm_sid=${sid}`,
        },
        body: JSON.stringify({ assignee: "eli", status: "claimed" }),
      });
      await page.waitForFunction(() => document.querySelectorAll("#fx > *").length > 0, null, {
        timeout: 4000,
      });
      const fxMid = await page.evaluate(() => document.querySelectorAll("#fx > *").length);
      await page.mouse.wheel(0, 140);
      await page.waitForTimeout(100);
      const afterScroll = await page.evaluate(() => ({
        fx: document.querySelectorAll("#fx > *").length,
        hidden: [...document.querySelectorAll(".bee[data-bee]")].filter(
          (b) => b.style.visibility === "hidden",
        ).length,
      }));
      record(
        "flight cleared cleanly on scroll",
        fxMid > 0 && afterScroll.fx === 0 && afterScroll.hidden === 0 && errors.length === 0,
        { fxMid, afterScroll, errors },
      );
      await context.close();
    }

    {
      const { context, page, errors } = await newAuthedPage({
        viewport: { width: 1280, height: 800 },
        theme: "light",
      });
      await page.goto(`${baseUrl}/`, { waitUntil: "load" });
      await page.waitForTimeout(250);

      await page.click("#msgTo");
      record("combo opens on focus", await page.isVisible("#msgToListbox"));
      await page.keyboard.type("fay");
      const comboOpts = await page.$$eval("#msgToListbox .opt .nm", (nodes) =>
        nodes.map((n) => n.textContent),
      );
      record("combo filters by name/role/status", comboOpts.includes("@fay"), comboOpts);
      await page.keyboard.press("Enter");
      record("enter picks @fay", (await page.inputValue("#msgTo")) === "@fay");
      record(
        "to-row live status shows Blocked on T-7",
        (await page.textContent("#toStatus")) === "Blocked on T-7",
        await page.textContent("#toStatus"),
      );
      record(
        "focus moves to message textarea",
        await page.evaluate(() => document.activeElement?.id === "msgText"),
      );

      const msgsBefore = await page.$$eval("#msgList .msg", (n) => n.length);
      await page.keyboard.type("Forwarded keys for T-7.");
      await page.keyboard.press("Enter");
      await page.waitForFunction(
        (expected) => document.querySelectorAll("#msgList .msg").length >= expected,
        msgsBefore + 1,
        { timeout: 4000 },
      );
      record(
        "2-row composer sends message",
        (await page.$$eval("#msgList .msg", (n) => n.length)) >= msgsBefore + 1,
      );

      await page.click('.card[data-task-id="T-3"] .card-open');
      await page.waitForTimeout(250);
      if (screenshotDir) {
        await page.screenshot({ path: path.join(screenshotDir, "dashboard-1280x800-drawer.png") });
      }
      record(
        "drawer opens",
        await page.evaluate(() => document.getElementById("drawer")?.classList.contains("open")),
      );
      await page.keyboard.press("Escape");
      await page.waitForTimeout(320);
      record(
        "esc closes drawer",
        await page.evaluate(() => document.getElementById("drawer")?.hidden === true),
      );

      await page.click('.pad .bee[data-bee="ada"]');
      record(
        "click bee activates focus filter",
        await page.evaluate(
          () => document.querySelector('.perch[data-agent="ada"]')?.getAttribute("aria-pressed") === "true",
        ),
      );
      record("non-matching cards dimmed", (await page.$$eval(".card.dim", (n) => n.length)) > 0);
      await page.keyboard.press("Escape");
      record("esc clears focus dimming", (await page.$$eval(".card.dim", (n) => n.length)) === 0);

      const box = await page.locator('.pad .bee[data-bee="bo"]').boundingBox();
      await page.mouse.move(box.x + 15, box.y + 10);
      await page.mouse.down();
      await page.mouse.move(box.x + 18, box.y + 12);
      const underThreshold = await page.evaluate(
        () => document.querySelector('.bee[data-bee="bo"]')?.classList.contains("held") === true,
      );
      await page.mouse.move(box.x + 120, box.y + 85, { steps: 6 });
      const overThreshold = await page.evaluate(
        () => document.querySelector('.bee[data-bee="bo"]')?.classList.contains("held") === true,
      );
      await page.mouse.up();
      await page.waitForTimeout(900);
      const focusAfterDrag = await page.evaluate(
        () => document.querySelector('.perch[data-agent="bo"]')?.getAttribute("aria-pressed"),
      );
      record(
        "drag >8px threshold and no focus misfire",
        !underThreshold && overThreshold && focusAfterDrag === "false",
        { underThreshold, overThreshold, focusAfterDrag },
      );

      await page.selectOption("#boardSelect", "b_crowd02");
      await page.waitForSelector("#cabinetBtn", { timeout: 4000 });
      await page.click("#cabinetBtn");
      record("cabinet +N opens overflow list", await page.isVisible("#cabinetPop"));
      await page.keyboard.press("Escape");
      record("esc closes cabinet", !(await page.isVisible("#cabinetPop")));

      await page.click("#motionToggleBtn");
      record(
        "pause motion sets data-motion=paused",
        await page.evaluate(() => document.documentElement.dataset.motion === "paused"),
      );
      await page.click("#motionToggleBtn");

      await page.click("#themeToggleBtn");
      await page.waitForTimeout(500);
      record(
        "theme toggles to dark",
        await page.evaluate(() => document.documentElement.dataset.theme === "dark"),
      );
      await page.click('header.bar form[action="/prefs"] button[lang="zh-Hans"]');
      await page.waitForLoadState("load");
      record(
        "lang switches to zh-Hans",
        await page.evaluate(() => document.documentElement.lang === "zh-Hans"),
      );
      record("desktop zero console/page errors", errors.length === 0, errors);
      await context.close();
    }

    {
      const { context, page, errors } = await newAuthedPage({
        viewport: { width: 390, height: 844 },
        theme: "light",
        hasTouch: true,
        isMobile: true,
      });
      await page.goto(`${baseUrl}/`, { waitUntil: "load" });
      await page.waitForTimeout(250);

      record(
        "mobile done lane collapsed by default",
        await page.evaluate(() => document.querySelector('[data-lane="done"]')?.open === false),
      );
      await page.tap('[data-lane="in_progress"] > summary');
      record(
        "mobile lane header toggles collapse",
        await page.evaluate(
          () => document.querySelector('[data-lane="in_progress"]')?.open === false,
        ),
      );

      await page.tap('.card[data-task-id="T-8"] .card-open');
      await page.waitForTimeout(260);
      if (screenshotDir) {
        await page.screenshot({ path: path.join(screenshotDir, "mobile-390x844-sheet.png") });
      }
      record(
        "mobile bottom sheet opens",
        await page.evaluate(() => document.getElementById("drawer")?.classList.contains("open")),
      );
      await page.tap("#drawerClose");
      await page.waitForTimeout(300);

      await page.tap('.seg [data-view="messages"]');
      await page.waitForTimeout(200);
      if (screenshotDir) {
        await page.screenshot({ path: path.join(screenshotDir, "mobile-390x844-messages.png") });
      }
      const comp = await page.locator("#msgForm").boundingBox();
      record(
        "mobile messages view + sticky composer",
        (await page.evaluate(() => document.body.dataset.view === "messages")) &&
          Math.abs(comp.y + comp.height - 844) < 3,
        comp,
      );
      const beeTouchAction = await page.evaluate(() => {
        const bee = document.querySelector(".bee");
        return bee ? getComputedStyle(bee).touchAction : null;
      });
      record("mobile bee has no touch-action: none", beeTouchAction !== "none", beeTouchAction);
      record("mobile zero console/page errors", errors.length === 0, errors);
      await context.close();
    }

    {
      const { context, page, errors } = await newAuthedPage({
        viewport: { width: 1280, height: 800 },
        theme: "light",
        reducedMotion: "reduce",
      });
      await page.goto(`${baseUrl}/`, { waitUntil: "load" });
      await page.waitForTimeout(200);
      const running = await page.evaluate(
        () => document.getAnimations().filter((a) => a.playState === "running").length,
      );
      record(
        "reduced-motion has 0 running animations",
        running === 0 && errors.length === 0,
        { running, errors },
      );
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      const loginRes = await page.goto(`${baseUrl}/login`, { waitUntil: "load" });
      const loginRawHtml = (await loginRes?.text()) ?? "";
      const loginCsp = loginRes?.headers()["content-security-policy"] ?? "";
      if (screenshotDir) {
        await page.screenshot({ path: path.join(screenshotDir, "solo-login-1280x800-light.png") });
      }
      const loginInfo = await page.evaluate(() => ({
        scripts: document.querySelectorAll("script").length,
        hasBee: Boolean(document.querySelector(".perched.bee[data-state='resting']")),
        hasLedge: Boolean(document.querySelector(".ledge")),
      }));
      const loginInlineStyleInHtml = /\sstyle=/i.test(loginRawHtml);
      record(
        "solo /login zero scripts, strict CSP & perched bee",
        loginInfo.scripts === 0 &&
          !loginInlineStyleInHtml &&
          loginCsp.includes("default-src 'none'") &&
          loginCsp.includes("style-src 'nonce-") &&
          loginInfo.hasBee &&
          loginInfo.hasLedge &&
          errors.length === 0,
        { loginInfo, loginInlineStyleInHtml, loginCsp, errors },
      );

      const regRes = await fetch(`${baseUrl}/oauth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_name: "Claude Desktop",
          redirect_uris: ["http://127.0.0.1:53682/oauth/callback"],
          token_endpoint_auth_method: "none",
        }),
      });
      const regClient = await regRes.json();
      const authUrl = new URL(`${baseUrl}/oauth/authorize`);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("client_id", regClient.client_id);
      authUrl.searchParams.set("redirect_uri", "http://127.0.0.1:53682/oauth/callback");
      authUrl.searchParams.set("code_challenge", "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
      authUrl.searchParams.set("code_challenge_method", "S256");
      authUrl.searchParams.set("state", "verify-1");
      const consentRes = await page.goto(authUrl.toString(), { waitUntil: "load" });
      const consentRawHtml = (await consentRes?.text()) ?? "";
      const consentCsp = consentRes?.headers()["content-security-policy"] ?? "";
      if (screenshotDir) {
        await page.screenshot({ path: path.join(screenshotDir, "solo-consent-1280x800-light.png") });
      }
      const consentInfo = await page.evaluate(() => ({
        scripts: document.querySelectorAll("script").length,
        hasBee: Boolean(document.querySelector(".perched.bee[data-state='resting']")),
        hasLedge: Boolean(document.querySelector(".ledge")),
        hasFacts: Boolean(document.querySelector("dl.facts")),
      }));
      const consentInlineStyleInHtml = /\sstyle=/i.test(consentRawHtml);
      record(
        "solo /oauth/authorize zero scripts, strict CSP & perched bee",
        consentInfo.scripts === 0 &&
          !consentInlineStyleInHtml &&
          consentCsp.includes("default-src 'none'") &&
          consentCsp.includes("style-src 'nonce-") &&
          consentInfo.hasBee &&
          consentInfo.hasLedge &&
          consentInfo.hasFacts &&
          errors.length === 0,
        { consentInfo, consentInlineStyleInHtml, consentCsp, errors },
      );
      await context.close();
    }

    const failed = checks.filter((c) => !c.pass);
    console.log(`\nSummary: ${checks.length - failed.length}/${checks.length} passed`);
    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) await browser.close();
    serverProc.kill("SIGTERM");
    fs.rmSync(stateDir, { recursive: true, force: true });
    if (serverStderr.trim()) {
      console.error("Server stderr:", serverStderr.trim());
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
