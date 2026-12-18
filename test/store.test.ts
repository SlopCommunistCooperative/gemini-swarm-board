import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SwarmStore } from "../src/store/index.js";
import type { StoreEvent } from "../src/types.js";

describe("SwarmStore", () => {
  let stateDir: string;
  let store: SwarmStore;

  beforeEach(() => {
    stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "swarm-store-test-"));
    store = new SwarmStore(stateDir);
  });

  afterEach(() => {
    fs.rmSync(stateDir, { recursive: true, force: true });
  });

  it("creates, lists, and persists boards across reloads", () => {
    const board = store.createBoard({ title: "Alpha Swarm", goal: "Ship v2" });
    expect(board.id).toMatch(/^b_[0-9a-f]{8}$/);
    expect(board.title).toBe("Alpha Swarm");
    expect(board.goal).toBe("Ship v2");
    expect(board.status).toBe("active");

    const custom = store.createBoard({ id: "custom-1", title: "Beta Swarm" });
    expect(custom.id).toBe("custom-1");
    expect(() => store.createBoard({ id: "custom-1", title: "Dup" })).toThrow(/already exists/);
    expect(() => store.createBoard({ title: "   " })).toThrow(/title is required/);

    const reloaded = new SwarmStore(stateDir);
    const listed = reloaded.listBoards();
    expect(listed).toHaveLength(2);
    expect(listed[0]?.id).toBe("custom-1");
    expect(listed[1]?.id).toBe(board.id);
    expect(listed[1]?.task_count).toBe(0);
    expect(listed[1]?.counts).toEqual({
      todo: 0,
      claimed: 0,
      in_progress: 0,
      review: 0,
      done: 0,
      blocked: 0,
    });
  });

  it("handles task lifecycle, dependencies, claiming, updating, and status counts", () => {
    const board = store.createBoard({ title: "Build Pipeline" });
    const t1 = store.addTask({
      board_id: board.id,
      title: "API layer",
      description: "Implement endpoints",
      role: "backend",
      created_by: "lead",
    });
    const t2 = store.addTask({
      board_id: board.id,
      title: "UI layer",
      role: "frontend",
      depends_on: [t1.id],
    });

    expect(t1.id).toBe("T-1");
    expect(t2.id).toBe("T-2");
    expect(t1.status).toBe("todo");

    const joined = store.joinBoard({
      board_id: "Pipeline",
      agent_name: "backend-1",
      role: "backend",
      note: "Ready to code",
    });
    expect(joined.joined).toBe(true);
    expect(joined.agent.note).toBe("Ready to code");
    expect(joined.available_tasks.map((t) => t.id)).toEqual([t1.id]);

    const claimed = store.claimTask({ task_id: t1.id, agent_name: "backend-1" });
    expect(claimed.status).toBe("in_progress");
    expect(claimed.assignee).toBe("backend-1");

    // Re-claiming by same agent succeeds, another agent is rejected
    expect(store.claimTask({ task_id: t1.id, agent_name: "backend-1" }).assignee).toBe("backend-1");
    expect(() => store.claimTask({ task_id: t1.id, agent_name: "backend-2" })).toThrow(
      /already claimed/,
    );

    expect(() => store.updateTask({ task_id: t1.id, status: "invalid_status" })).toThrow(
      /Invalid status/,
    );

    const updated = store.updateTask({
      task_id: t1.id,
      status: "done",
      notes: "All tests pass",
      artifacts: ["src/api.ts", "src/api.ts", "test/api.test.ts"],
      agent_name: "backend-1",
    });
    expect(updated.status).toBe("done");
    expect(updated.notes).toBe("All tests pass");
    expect(updated.artifacts).toEqual(["src/api.ts", "test/api.test.ts"]);

    // Now T-2 becomes available when joining without board_id (single-board default)
    const feJoined = store.joinBoard({ agent_name: "frontend-1", role: "frontend" });
    expect(feJoined.available_tasks.map((t) => t.id)).toEqual([t2.id]);

    const summary = store.listBoards()[0];
    expect(summary?.task_count).toBe(2);
    expect(summary?.counts.done).toBe(1);
    expect(summary?.counts.todo).toBe(1);
  });

  it("routes messages by @all, direct @agent, since_id, and limit", () => {
    const board = store.createBoard({ title: "Comms" });
    const m1 = store.sendMessage({
      board_id: board.id,
      from: "lead",
      to: "@all",
      content: "Kickoff",
    });
    const m2 = store.sendMessage({
      board_id: board.id,
      from: "backend-1",
      to: "@frontend-1",
      content: "Contract ready",
    });
    const m3 = store.sendMessage({
      board_id: board.id,
      from: "backend-1",
      to: "@reviewer",
      content: "Private note",
    });

    const feMessages = store.readMessages({ board_id: board.id, agent_name: "frontend-1" });
    expect(feMessages.map((m) => m.id)).toEqual([m1.id, m2.id]);

    const sinceM1 = store.readMessages({
      board_id: board.id,
      agent_name: "frontend-1",
      since_id: m1.id,
    });
    expect(sinceM1.map((m) => m.id)).toEqual([m2.id]);

    const backendOwn = store.readMessages({ board_id: board.id, agent_name: "backend-1" });
    expect(backendOwn.map((m) => m.id)).toEqual([m1.id, m2.id, m3.id]);

    const limited = store.readMessages({ board_id: board.id, limit: 1 });
    expect(limited.map((m) => m.id)).toEqual([m3.id]);
  });

  it("emits live events to subscribers and isolates failing listeners", () => {
    const events: StoreEvent[] = [];
    store.subscribe(() => {
      throw new Error("broken subscriber");
    });
    const unsubscribe = store.subscribe((evt) => {
      events.push(evt);
    });

    const board = store.createBoard({ title: "Events" });
    const task = store.addTask({ board_id: board.id, title: "Task 1" });
    store.updateTask({ task_id: task.id, status: "review" });
    store.sendMessage({ board_id: board.id, from: "a", content: "hi" });
    unsubscribe();
    store.sendMessage({ board_id: board.id, from: "a", content: "after unsub" });

    expect(events.map((e) => e.type)).toEqual([
      "board_created",
      "task_added",
      "task_updated",
      "message_sent",
    ]);
  });

  it("recovers cleanly from a corrupt board-state.json file", () => {
    fs.writeFileSync(path.join(stateDir, "board-state.json"), "{not valid json", "utf8");
    const recovered = new SwarmStore(stateDir);
    expect(recovered.listBoards()).toEqual([]);
  });
});
