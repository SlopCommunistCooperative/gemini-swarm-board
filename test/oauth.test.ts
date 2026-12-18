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

function b64url(buf: Buffer): string {
  return buf.toString("base64url");
}

function makePkce(): { verifier: string; challenge: string } {
  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

async function startServer(
  stateDir: string,
  extraEnv: NodeJS.ProcessEnv = {},
): Promise<{ instance: SwarmServerInstance; baseUrl: string }> {
  const instance = createSwarmServer({
    env: {
      SWARM_HOST: "127.0.0.1",
      SWARM_PORT: "0",
      SWARM_STATE_DIR: stateDir,
      SWARM_PASSWORD: "oauth-test-password",
      ...extraEnv,
    },
  });
  await new Promise<void>((resolve) => {
    instance.server.listen(0, "127.0.0.1", () => resolve());
  });
  const baseUrl = `http://127.0.0.1:${getBoundPort(instance.server)}`;
  return { instance, baseUrl };
}

describe("OAuth 2.1 endpoints and PKCE flow", () => {
  let stateDir: string;
  let activeInstance: SwarmServerInstance | null = null;

  beforeEach(() => {
    stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "swarm-oauth-test-"));
  });

  afterEach(async () => {
    if (activeInstance) {
      await activeInstance.close();
      activeInstance = null;
    }
    fs.rmSync(stateDir, { recursive: true, force: true });
  });

  it("serves RFC 9728 and RFC 8414 discovery metadata", async () => {
    const { instance, baseUrl } = await startServer(stateDir, {
      SWARM_PUBLIC_URL: "https://swarm.example.com",
    });
    activeInstance = instance;

    const prRes = await fetch(`${baseUrl}/.well-known/oauth-protected-resource`);
    expect(prRes.status).toBe(200);
    const pr = await prRes.json();
    expect(pr.resource).toBe("https://swarm.example.com/mcp");
    expect(pr.authorization_servers).toEqual(["https://swarm.example.com"]);

    const prMcpRes = await fetch(`${baseUrl}/.well-known/oauth-protected-resource/mcp`);
    expect(prMcpRes.status).toBe(200);

    const asRes = await fetch(`${baseUrl}/.well-known/oauth-authorization-server`);
    expect(asRes.status).toBe(200);
    const asMeta = await asRes.json();
    expect(asMeta.issuer).toBe("https://swarm.example.com");
    expect(asMeta.authorization_endpoint).toBe("https://swarm.example.com/oauth/authorize");
    expect(asMeta.token_endpoint).toBe("https://swarm.example.com/oauth/token");
    expect(asMeta.registration_endpoint).toBe("https://swarm.example.com/oauth/register");
    expect(asMeta.revocation_endpoint).toBe("https://swarm.example.com/oauth/revoke");
    expect(asMeta.code_challenge_methods_supported).toEqual(["S256"]);
  });

  it("completes dynamic registration, consent, PKCE code exchange, refresh rotation, and revoke", async () => {
    const { instance, baseUrl } = await startServer(stateDir);
    activeInstance = instance;
    const redirectUri = "https://oauth-redirect.googleusercontent.com/r/swarm-test";

    // Reject invalid redirect URIs
    const badReg = await fetch(`${baseUrl}/oauth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ redirect_uris: ["http://evil.example.com/cb"] }),
    });
    expect(badReg.status).toBe(400);

    // Dynamic registration (public client)
    const regRes = await fetch(`${baseUrl}/oauth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_name: "Gemini Test Client",
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: "none",
      }),
    });
    expect(regRes.status).toBe(201);
    const client = await regRes.json();
    expect(client.client_id).toMatch(/^mcp_/);

    // Fatal error page on unknown client_id
    const unknownClientRes = await fetch(`${baseUrl}/oauth/authorize?client_id=missing`);
    expect(unknownClientRes.status).toBe(400);
    expect(unknownClientRes.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(unknownClientRes.headers.get("x-frame-options")).toBe("DENY");

    // GET authorize renders solo consent page with CSRF + strict CSP
    const { verifier, challenge } = makePkce();
    const authUrl = new URL(`${baseUrl}/oauth/authorize`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", client.client_id);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("code_challenge", challenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
    authUrl.searchParams.set("state", "xyz-123");

    const consentRes = await fetch(authUrl);
    expect(consentRes.status).toBe(200);
    const csp = consentRes.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("style-src 'nonce-");
    expect(csp).not.toContain("form-action 'self'");
    const consentHtml = await consentRes.text();
    const csrfMatch = consentHtml.match(/name="csrf" value="([^"]+)"/);
    expect(csrfMatch?.[1]).toBeTruthy();
    const csrf1 = csrfMatch?.[1] ?? "";

    // Wrong password -> 403 with fresh CSRF
    const wrongRes = await fetch(`${baseUrl}/oauth/authorize`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({
        csrf: csrf1,
        response_type: "code",
        client_id: client.client_id,
        redirect_uri: redirectUri,
        code_challenge: challenge,
        code_challenge_method: "S256",
        state: "xyz-123",
        decision: "approve",
        password: "wrong-password",
      }),
    });
    expect(wrongRes.status).toBe(403);
    const retryHtml = await wrongRes.text();
    const csrf2 = retryHtml.match(/name="csrf" value="([^"]+)"/)?.[1] ?? "";
    expect(csrf2).toBeTruthy();
    expect(csrf2).not.toBe(csrf1);
    expect(retryHtml).toContain(`name="redirect" value="/oauth/authorize?`);
    expect(retryHtml).toContain(`client_id=${encodeURIComponent(client.client_id)}`);

    // Reusing consumed CSRF fails with 403 expired form
    const replayCsrfRes = await fetch(`${baseUrl}/oauth/authorize`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({
        csrf: csrf1,
        response_type: "code",
        client_id: client.client_id,
        redirect_uri: redirectUri,
        code_challenge: challenge,
        code_challenge_method: "S256",
        decision: "approve",
        password: "oauth-test-password",
      }),
    });
    expect(replayCsrfRes.status).toBe(403);

    // Approve with fresh CSRF -> 302 redirect with authorization code
    const approveRes = await fetch(`${baseUrl}/oauth/authorize`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({
        csrf: csrf2,
        response_type: "code",
        client_id: client.client_id,
        redirect_uri: redirectUri,
        code_challenge: challenge,
        code_challenge_method: "S256",
        state: "xyz-123",
        decision: "approve",
        password: "oauth-test-password",
      }),
    });
    expect(approveRes.status).toBe(302);
    const redirectLocation = new URL(approveRes.headers.get("location") ?? "");
    expect(redirectLocation.searchParams.get("state")).toBe("xyz-123");
    const code = redirectLocation.searchParams.get("code") ?? "";
    expect(code).toBeTruthy();

    // Exchange authorization_code with PKCE verifier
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
    expect(tokRes.status).toBe(200);
    const tokens = await tokRes.json();
    expect(tokens.token_type).toBe("Bearer");
    expect(tokens.access_token).toMatch(/^at_/);
    expect(tokens.refresh_token).toMatch(/^rt_/);

    // Replaying single-use code fails
    const replayCodeRes = await fetch(`${baseUrl}/oauth/token`, {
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
    expect(replayCodeRes.status).toBe(400);

    // Refresh token rotates tokens
    const refreshRes = await fetch(`${baseUrl}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: tokens.refresh_token,
        client_id: client.client_id,
      }),
    });
    expect(refreshRes.status).toBe(200);
    const refreshed = await refreshRes.json();
    expect(refreshed.access_token).not.toBe(tokens.access_token);
    expect(refreshed.refresh_token).not.toBe(tokens.refresh_token);

    // Old refresh token is invalidated
    const oldRefreshRes = await fetch(`${baseUrl}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: tokens.refresh_token,
        client_id: client.client_id,
      }),
    });
    expect(oldRefreshRes.status).toBe(400);

    // Access token authorizes /mcp, then revocation invalidates it
    const mcpOk = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${refreshed.access_token}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    });
    expect(mcpOk.status).toBe(200);

    const revokeRes = await fetch(`${baseUrl}/oauth/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: refreshed.access_token }),
    });
    expect(revokeRes.status).toBe(200);

    const mcpDenied = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${refreshed.access_token}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping" }),
    });
    expect(mcpDenied.status).toBe(401);
  });

  it("supports static confidential OAuth clients via SWARM_OAUTH_CLIENT_ID and deny flow", async () => {
    const { instance, baseUrl } = await startServer(stateDir, {
      SWARM_OAUTH_CLIENT_ID: "static-swarm-client",
      SWARM_OAUTH_CLIENT_SECRET: "static-secret-xyz",
    });
    activeInstance = instance;

    const redirectUri = "https://sub.googleusercontent.com/callback";
    const { verifier, challenge } = makePkce();
    const authUrl = new URL(`${baseUrl}/oauth/authorize`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", "static-swarm-client");
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("code_challenge", challenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
    authUrl.searchParams.set("state", "deny-state");

    const html = await (await fetch(authUrl)).text();
    const csrf = html.match(/name="csrf" value="([^"]+)"/)?.[1] ?? "";

    // User denies access -> 302 with access_denied
    const denyRes = await fetch(`${baseUrl}/oauth/authorize`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({
        csrf,
        response_type: "code",
        client_id: "static-swarm-client",
        redirect_uri: redirectUri,
        code_challenge: challenge,
        code_challenge_method: "S256",
        state: "deny-state",
        decision: "deny",
      }),
    });
    expect(denyRes.status).toBe(302);
    const denyLoc = new URL(denyRes.headers.get("location") ?? "");
    expect(denyLoc.searchParams.get("error")).toBe("access_denied");
    expect(denyLoc.searchParams.get("state")).toBe("deny-state");

    // Approve and exchange using HTTP Basic auth
    const html2 = await (await fetch(authUrl)).text();
    const csrf2 = html2.match(/name="csrf" value="([^"]+)"/)?.[1] ?? "";
    const approveRes = await fetch(`${baseUrl}/oauth/authorize`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({
        csrf: csrf2,
        response_type: "code",
        client_id: "static-swarm-client",
        redirect_uri: redirectUri,
        code_challenge: challenge,
        code_challenge_method: "S256",
        decision: "approve",
        password: "oauth-test-password",
      }),
    });
    const code = new URL(approveRes.headers.get("location") ?? "").searchParams.get("code") ?? "";

    // Missing secret rejected
    const badClientRes = await fetch(`${baseUrl}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: "static-swarm-client",
        code_verifier: verifier,
      }),
    });
    expect(badClientRes.status).toBe(401);

    // Basic auth succeeds
    const basic = Buffer.from("static-swarm-client:static-secret-xyz").toString("base64");
    const okRes = await fetch(`${baseUrl}/oauth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${basic}`,
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }),
    });
    expect(okRes.status).toBe(200);
    const tok = await okRes.json();
    expect(tok.access_token).toMatch(/^at_/);
  });
});
