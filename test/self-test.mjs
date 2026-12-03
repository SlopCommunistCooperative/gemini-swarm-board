import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(__dirname, "..");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

function b64url(buf) {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function waitForHealth(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`);
      if (r.ok) return r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Health check timed out");
}

async function run() {
  const port = await getFreePort();
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "swarm-board-test-"));
  const password = "test-swarm-password";
  const base = `http://127.0.0.1:${port}`;

  const proc = spawn(process.execPath, [path.join(REPO_DIR, "src", "server.mjs")], {
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      SWARM_HOST: "127.0.0.1",
      SWARM_PORT: String(port),
      SWARM_STATE_DIR: stateDir,
      SWARM_PUBLIC_URL: base,
      SWARM_PASSWORD: password,
    },
  });

  try {
    const health = await waitForHealth(port);
    assert.equal(health.ok, true);
    assert.equal(health.service, "gemini-swarm-board");

    // 1. OAuth 2.1 dynamic registration + PKCE token flow
    const redirectUri = "https://oauth-redirect.googleusercontent.com/r/test";
    const regRes = await fetch(`${base}/oauth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_name: "Test Client", redirect_uris: [redirectUri], token_endpoint_auth_method: "none" }),
    });
    assert.equal(regRes.status, 201);
    const client = await regRes.json();

    const verifier = b64url(crypto.randomBytes(32));
    const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
    const authUrl = new URL(`${base}/oauth/authorize`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", client.client_id);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("code_challenge", challenge);
    authUrl.searchParams.set("code_challenge_method", "S256");

    const html = await (await fetch(authUrl)).text();
    const csrf = html.match(/name="csrf" value="([^"]+)"/)[1];
    const postAuth = await fetch(`${base}/oauth/authorize`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({
        csrf,
        response_type: "code",
        client_id: client.client_id,
        redirect_uri: redirectUri,
        code_challenge: challenge,
        code_challenge_method: "S256",
        decision: "approve",
        password,
      }),
    });
    assert.equal(postAuth.status, 302);
    const code = new URL(postAuth.headers.get("location")).searchParams.get("code");

    const tokRes = await fetch(`${base}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: client.client_id,
        code_verifier: verifier,
      }),
    });
    assert.equal(tokRes.status, 200);
    const { access_token } = await tokRes.json();

    // 2. MCP tools/list & full board workflow
    const rpc = async (method, params = {}) => {
      const r = await fetch(`${base}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${access_token}` },
        body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params }),
      });
      assert.equal(r.status, 200);
      return r.json();
    };
    const call = async (name, args = {}) => {
      const r = await rpc("tools/call", { name, arguments: args });
      return { isError: Boolean(r.result.isError), data: JSON.parse(r.result.content[0].text) };
    };

    const tools = (await rpc("tools/list")).result.tools.map((t) => t.name);
    for (const expected of [
      "swarm_list_boards", "swarm_create_board", "swarm_board_snapshot",
      "swarm_add_task", "swarm_claim_task", "swarm_update_task",
      "swarm_send_message", "swarm_read_messages", "swarm_join_board", "swarm_dispatch_task",
    ]) {
      assert.ok(tools.includes(expected), `Missing tool: ${expected}`);
    }

    const board = (await call("swarm_create_board", { title: "Demo Swarm", goal: "Ship feature X" })).data;
    const t1 = (await call("swarm_add_task", { board_id: board.id, title: "Backend API", role: "backend" })).data;
    const t2 = (await call("swarm_add_task", { board_id: board.id, title: "Frontend UI", role: "frontend", depends_on: [t1.id] })).data;

    // Join board & see only T-1 ready to claim (T-2 blocked on T-1)
    const joined = (await call("swarm_join_board", { board_id: "Demo", agent_name: "backend-1", role: "backend" })).data;
    assert.equal(joined.joined, true);
    assert.equal(joined.available_tasks.length, 1);
    assert.equal(joined.available_tasks[0].id, t1.id);

    // Claim & complete T-1
    await call("swarm_claim_task", { task_id: t1.id, agent_name: "backend-1" });
    await call("swarm_send_message", { board_id: board.id, from: "backend-1", to: "@frontend-1", content: "API ready" });
    await call("swarm_update_task", { task_id: t1.id, status: "done", artifacts: ["/src/api.mjs"], agent_name: "backend-1" });

    // Frontend joins and now sees T-2 available + message from backend-1
    const feJoin = (await call("swarm_join_board", { board_id: board.id, agent_name: "frontend-1", role: "frontend" })).data;
    assert.equal(feJoin.available_tasks.some((t) => t.id === t2.id), true);
    const inbox = (await call("swarm_read_messages", { board_id: board.id, agent_name: "frontend-1" })).data.messages;
    assert.ok(inbox.some((m) => m.content === "API ready"));

    // 3. Web UI login, HTML checks, and PATCH/PUT /api/tasks/:id
    const loginPage = await (await fetch(`${base}/login`)).text();
    assert.ok(loginPage.includes("--bg-app: #090b10"), "Login page missing design tokens");

    const loginRes = await fetch(`${base}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({ password }),
    });
    assert.equal(loginRes.status, 302);
    const cookie = (loginRes.headers.get("set-cookie") || "").split(";")[0];
    assert.ok(cookie.startsWith("swarm_sid="), "Missing swarm_sid cookie");

    const appHtml = await (await fetch(`${base}/`, { headers: { Cookie: cookie } })).text();
    assert.ok(appHtml.includes("--bg-app: #090b10"), "App UI missing design tokens");
    assert.ok(appHtml.includes("id=\"drawer\""), "App UI missing Detail Drawer");
    assert.ok(appHtml.includes("renderMarkdown"), "App UI missing Markdown renderer");

    const patchRes = await fetch(`${base}/api/tasks/${encodeURIComponent(t2.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "review", notes: "**Ready** for QA" }),
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.ok, true);
    assert.equal(patched.task.status, "review");
    assert.equal(patched.task.notes, "**Ready** for QA");

    const putRes = await fetch(`${base}/api/tasks/${encodeURIComponent(t2.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "done" }),
    });
    assert.equal(putRes.status, 200);
    const putData = await putRes.json();
    assert.equal(putData.task.status, "done");

    console.log("ALL SWARM BOARD TESTS PASSED!");
  } finally {
    proc.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 150));
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
