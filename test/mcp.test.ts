import crypto from "node:crypto";
import fs from "node:fs";
import type http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSwarmServer, type SwarmServerInstance } from "../src/server.js";

function getBoundPort(server: http.Server): number {
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("Expected bound TCP port");
  return addr.port;
}

async function issueAccessToken(baseUrl: string, password: string): Promise<string> {
  const redirectUri = "https://oauth-redirect.googleusercontent.com/r/mcp-test";
  const regRes = await fetch(`${baseUrl}/oauth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_name: "MCP Test",
      redirect_uris: [redirectUri],
      token_endpoint_auth_method: "none",
    }),
  });
  const client = await regRes.json();
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest().toString("base64url");

  const authUrl = new URL(`${baseUrl}/oauth/authorize`);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", client.client_id);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  const html = await (await fetch(authUrl)).text();
  const csrf = html.match(/name="csrf" value="([^"]+)"/)?.[1] ?? "";
  const approveRes = await fetch(`${baseUrl}/oauth/authorize`, {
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
  const code = new URL(approveRes.headers.get("location") ?? "").searchParams.get("code") ?? "";
  const tokRes = await fetch(`${baseUrl}/oauth/token`, {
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
  const tok = await tokRes.json();
  return String(tok.access_token);
}

describe("MCP Streamable HTTP endpoint and all 10 Swarm tools", () => {
  let stateDir: string;
  let instance: SwarmServerInstance;
  let baseUrl: string;
  let accessToken: string;
  let sentEmails: Array<{ subject: string; text: string }>;

  beforeEach(async () => {
    stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "swarm-mcp-test-"));
    sentEmails = [];
    const password = "mcp-test-password";
    instance = createSwarmServer({
      env: {
        SWARM_HOST: "127.0.0.1",
        SWARM_PORT: "0",
        SWARM_STATE_DIR: stateDir,
        SWARM_PASSWORD: password,
      },
      sendTriggerEmail: async ({ subject, text }) => {
        sentEmails.push({ subject, text });
        return { ok: true, to: "dispatcher@example.com", subject };
      },
    });
    await new Promise<void>((resolve) => {
      instance.server.listen(0, "127.0.0.1", () => resolve());
    });
    baseUrl = `http://127.0.0.1:${getBoundPort(instance.server)}`;
    accessToken = await issueAccessToken(baseUrl, password);
  });

  afterEach(async () => {
    await instance.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  });

  async function rpc(method: string, params: Record<string, unknown> = {}) {
    const res = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    expect(res.status).toBe(200);
    return { res, body: await res.json() };
  }

  async function callTool(name: string, args: Record<string, unknown> = {}) {
    const { body } = await rpc("tools/call", { name, arguments: args });
    return {
      isError: Boolean(body.result.isError),
      data: JSON.parse(body.result.content[0].text),
    };
  }

  it("enforces Bearer auth and handles JSON-RPC protocol lifecycle", async () => {
    const unauth = await fetch(`${baseUrl}/mcp`, { method: "POST", body: "{}" });
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get("www-authenticate")).toContain(
      "/.well-known/oauth-protected-resource",
    );

    const { res: initRes, body: initBody } = await rpc("initialize", {
      protocolVersion: "2025-03-26",
    });
    expect(initRes.headers.get("mcp-session-id")).toBeTruthy();
    expect(initBody.result.serverInfo.name).toBe("gemini-swarm-board");
    expect(initBody.result.protocolVersion).toBe("2025-03-26");

    // Notification returns 202 with empty body
    const notifRes = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    });
    expect(notifRes.status).toBe(202);

    // Batch request
    const batchRes = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify([
        { jsonrpc: "2.0", id: 10, method: "ping" },
        { jsonrpc: "2.0", id: 11, method: "unknown/method" },
      ]),
    });
    expect(batchRes.status).toBe(200);
    const batch = await batchRes.json();
    expect(batch).toHaveLength(2);
    expect(batch[0].result).toEqual({});
    expect(batch[1].error.code).toBe(-32601);

    // Parse error
    const badJson = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: "{bad",
    });
    expect(badJson.status).toBe(400);
    expect((await badJson.json()).error.code).toBe(-32700);

    // DELETE session returns 204
    const delRes = await fetch(`${baseUrl}/mcp`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(delRes.status).toBe(204);
  });

  it("exposes and executes all 10 Swarm MCP tools end-to-end", async () => {
    const { body: listBody } = await rpc("tools/list");
    const toolNames: string[] = listBody.result.tools.map((t: { name: string }) => t.name);
    expect(toolNames).toHaveLength(10);
    for (const expected of [
      "swarm_list_boards",
      "swarm_create_board",
      "swarm_board_snapshot",
      "swarm_add_task",
      "swarm_claim_task",
      "swarm_update_task",
      "swarm_send_message",
      "swarm_read_messages",
      "swarm_join_board",
      "swarm_dispatch_task",
    ]) {
      expect(toolNames).toContain(expected);
    }

    // 1. swarm_create_board
    const created = await callTool("swarm_create_board", {
      title: "Demo Swarm",
      goal: "Ship feature X",
    });
    expect(created.isError).toBe(false);
    const boardId: string = created.data.id;

    // 2. swarm_list_boards
    const listed = await callTool("swarm_list_boards");
    expect(listed.data.boards).toHaveLength(1);
    expect(listed.data.boards[0].id).toBe(boardId);

    // 3. swarm_add_task
    const t1 = (
      await callTool("swarm_add_task", {
        board_id: boardId,
        title: "Backend API",
        role: "backend",
      })
    ).data;
    const t2 = (
      await callTool("swarm_add_task", {
        board_id: boardId,
        title: "Frontend UI",
        role: "frontend",
        depends_on: [t1.id],
      })
    ).data;

    // 4. swarm_join_board
    const joined = (
      await callTool("swarm_join_board", {
        board_id: "Demo",
        agent_name: "backend-1",
        role: "backend",
      })
    ).data;
    expect(joined.joined).toBe(true);
    expect(joined.available_tasks.map((t: { id: string }) => t.id)).toEqual([t1.id]);

    // 5. swarm_claim_task
    const claimed = (
      await callTool("swarm_claim_task", { task_id: t1.id, agent_name: "backend-1" })
    ).data;
    expect(claimed.status).toBe("in_progress");

    // 6. swarm_send_message
    await callTool("swarm_send_message", {
      board_id: boardId,
      from: "backend-1",
      to: "@frontend-1",
      content: "API ready",
    });

    // 7. swarm_update_task
    const doneT1 = (
      await callTool("swarm_update_task", {
        task_id: t1.id,
        status: "done",
        artifacts: ["/src/api.ts"],
        agent_name: "backend-1",
      })
    ).data;
    expect(doneT1.status).toBe("done");
    expect(doneT1.artifacts).toEqual(["/src/api.ts"]);

    // 8. swarm_read_messages
    const inbox = (
      await callTool("swarm_read_messages", {
        board_id: boardId,
        agent_name: "frontend-1",
      })
    ).data.messages;
    expect(inbox.some((m: { content: string }) => m.content === "API ready")).toBe(true);

    // 9. swarm_board_snapshot
    const snap = (await callTool("swarm_board_snapshot", { board_id: boardId })).data;
    expect(snap.board.id).toBe(boardId);
    expect(snap.tasks).toHaveLength(2);

    // 10. swarm_dispatch_task (new task + existing task)
    const dispatchNew = await callTool("swarm_dispatch_task", {
      board_id: boardId,
      title: "QA Sweep",
      description: "Run visual checks",
      role: "qa",
      created_by: "lead",
    });
    expect(dispatchNew.isError).toBe(false);
    expect(dispatchNew.data.email_sent).toBe(true);
    expect(dispatchNew.data.subject).toContain("[SWARM-TASK]");
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.text).toContain("Run visual checks");

    const dispatchExisting = await callTool("swarm_dispatch_task", { task_id: t2.id });
    expect(dispatchExisting.isError).toBe(false);
    expect(dispatchExisting.data.task.id).toBe(t2.id);
    expect(sentEmails).toHaveLength(2);

    // Unknown tool returns isError: true
    const unknown = await callTool("swarm_nonexistent");
    expect(unknown.isError).toBe(true);

    // Audit log recorded tool calls
    const auditLogPath = path.join(stateDir, "audit.jsonl");
    expect(fs.existsSync(auditLogPath)).toBe(true);
    const auditLines = fs.readFileSync(auditLogPath, "utf8").trim().split("\n");
    expect(auditLines.length).toBeGreaterThanOrEqual(10);
  });
});
