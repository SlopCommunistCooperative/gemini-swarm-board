import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const VALID_STATUSES = new Set(["todo", "claimed", "in_progress", "review", "done", "blocked"]);

export class SwarmStore {
  constructor(stateDir) {
    this.stateDir = stateDir;
    this.statePath = path.join(stateDir, "board-state.json");
    this.listeners = new Set();
    this.data = {
      boards: [],
      tasks: [],
      messages: [],
      agents: {},
      nextMsgId: 1,
      nextTaskSeq: 1,
    };
    this._load();
  }

  _load() {
    if (!fs.existsSync(this.statePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.statePath, "utf8"));
      this.data = { ...this.data, ...parsed };
    } catch {
      // start fresh on corrupt file
    }
  }

  _save() {
    fs.mkdirSync(this.stateDir, { recursive: true, mode: 0o700 });
    const tmp = this.statePath + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, this.statePath);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit(type, payload) {
    const evt = { type, ts: new Date().toISOString(), payload };
    for (const fn of this.listeners) {
      try {
        fn(evt);
      } catch {
        // ignore broken listener
      }
    }
  }

  touchAgent(name, { role = null, board_id = null, status = "active" } = {}) {
    if (!name) return;
    const prev = this.data.agents[name] || {};
    this.data.agents[name] = {
      name,
      role: role || prev.role || "worker",
      board_id: board_id || prev.board_id || null,
      status,
      last_seen: new Date().toISOString(),
    };
  }

  listBoards() {
    return this.data.boards.map((b) => {
      const tasks = this.data.tasks.filter((t) => t.board_id === b.id);
      const counts = { todo: 0, claimed: 0, in_progress: 0, review: 0, done: 0, blocked: 0 };
      for (const t of tasks) counts[t.status] = (counts[t.status] || 0) + 1;
      return { ...b, task_count: tasks.length, counts };
    });
  }

  createBoard({ title, goal = "", id = null }) {
    if (!title || !String(title).trim()) throw new Error("title is required");
    const boardId = id || "b_" + crypto.randomBytes(4).toString("hex");
    if (this.data.boards.some((b) => b.id === boardId)) {
      throw new Error(`Board  already exists`);
    }
    const now = new Date().toISOString();
    const board = {
      id: boardId,
      title: String(title).trim(),
      goal: String(goal || "").trim(),
      status: "active",
      created_at: now,
      updated_at: now,
    };
    this.data.boards.unshift(board);
    this._save();
    this._emit("board_created", board);
    return board;
  }

  getTask(taskId) {
    const task = this.data.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    return task;
  }

  joinBoard({ board_id, agent_name, role = "worker", note = "" }) {
    let board = this.data.boards.find((b) => b.id === board_id);
    if (!board && board_id) {
      const q = String(board_id).toLowerCase();
      board = this.data.boards.find((b) => b.title.toLowerCase().includes(q));
    }
    if (!board && !board_id && this.data.boards.length === 1) {
      board = this.data.boards[0];
    }
    if (!board) throw new Error(`Board not found: ${board_id || "(please specify board_id)"}`);
    if (!agent_name || !String(agent_name).trim()) throw new Error("agent_name is required");

    const name = String(agent_name).trim();
    this.touchAgent(name, { role: String(role || "worker").trim(), board_id: board.id, status: "active" });
    if (note) {
      this.data.agents[name].note = String(note).trim();
    }
    this.sendMessage({
      board_id: board.id,
      from: name,
      to: "@all",
      content: `已加入看板 [${board.title}]（角色：${role || "worker"}${note ? "；" + note : ""}）`,
    });
    const snap = this.getBoardSnapshot(board.id);
    const doneIds = new Set(snap.tasks.filter((t) => t.status === "done").map((t) => t.id));
    const available_tasks = snap.tasks.filter(
      (t) => t.status === "todo" && (t.depends_on || []).every((d) => doneIds.has(d))
    );
    return {
      joined: true,
      agent: this.data.agents[name],
      available_tasks,
      ...snap,
    };
  }

  getBoardSnapshot(boardId) {
    const board = this.data.boards.find((b) => b.id === boardId);
    if (!board) throw new Error(`Board not found: ${boardId}`);
    const tasks = this.data.tasks.filter((t) => t.board_id === boardId);
    const messages = this.data.messages.filter((m) => m.board_id === boardId).slice(-100);
    const agents = Object.values(this.data.agents).filter((a) => !a.board_id || a.board_id === boardId);
    return { board, tasks, messages, agents };
  }

  addTask({ board_id, title, description = "", role = "worker", depends_on = [], created_by = "lead" }) {
    const board = this.data.boards.find((b) => b.id === board_id);
    if (!board) throw new Error(`Board not found: ${board_id}`);
    if (!title || !String(title).trim()) throw new Error("title is required");
    const now = new Date().toISOString();
    const task = {
      id: `T-${this.data.nextTaskSeq++}`,
      board_id,
      title: String(title).trim(),
      description: String(description || "").trim(),
      role: String(role || "worker").trim(),
      status: "todo",
      assignee: null,
      depends_on: Array.isArray(depends_on) ? depends_on : [],
      artifacts: [],
      notes: "",
      created_by,
      created_at: now,
      updated_at: now,
    };
    this.data.tasks.push(task);
    board.updated_at = now;
    this.touchAgent(created_by, { board_id });
    this._save();
    this._emit("task_added", task);
    return task;
  }

  claimTask({ task_id, agent_name, role = null }) {
    const task = this.data.tasks.find((t) => t.id === task_id);
    if (!task) throw new Error(`Task not found: ${task_id}`);
    if (!agent_name) throw new Error("agent_name is required");
    if (task.assignee && task.assignee !== agent_name && task.status !== "todo") {
      throw new Error(`Task ${task_id} is already claimed by ${task.assignee} (status: ${task.status})`);
    }
    const now = new Date().toISOString();
    task.assignee = String(agent_name).trim();
    if (task.status === "todo") task.status = "in_progress";
    task.updated_at = now;
    this.touchAgent(task.assignee, { role: role || task.role, board_id: task.board_id });
    this._save();
    this._emit("task_updated", task);
    return task;
  }

  updateTask({ task_id, status, notes, artifacts, assignee, agent_name }) {
    const task = this.data.tasks.find((t) => t.id === task_id);
    if (!task) throw new Error(`Task not found: ${task_id}`);
    if (status) {
      if (!VALID_STATUSES.has(status)) {
        throw new Error(`Invalid status 0. Allowed: ${Array.from(VALID_STATUSES).join(", ")}`);
      }
      task.status = status;
    }
    if (notes !== undefined) task.notes = String(notes);
    if (assignee !== undefined) task.assignee = assignee ? String(assignee) : null;
    if (Array.isArray(artifacts)) {
      const merged = new Set([...(task.artifacts || []), ...artifacts.map(String)]);
      task.artifacts = Array.from(merged);
    }
    task.updated_at = new Date().toISOString();
    if (agent_name || task.assignee) {
      this.touchAgent(agent_name || task.assignee, { role: task.role, board_id: task.board_id });
    }
    this._save();
    this._emit("task_updated", task);
    return task;
  }

  sendMessage({ board_id, from, to = "@all", content, task_id = null }) {
    const board = this.data.boards.find((b) => b.id === board_id);
    if (!board) throw new Error(`Board not found: ${board_id}`);
    if (!from) throw new Error("from is required");
    if (!content || !String(content).trim()) throw new Error("content is required");
    const msg = {
      id: this.data.nextMsgId++,
      board_id,
      from: String(from).trim(),
      to: String(to || "@all").trim(),
      task_id: task_id || null,
      content: String(content).trim(),
      ts: new Date().toISOString(),
    };
    this.data.messages.push(msg);
    if (this.data.messages.length > 2000) {
      this.data.messages = this.data.messages.slice(-1500);
    }
    this.touchAgent(msg.from, { board_id });
    this._save();
    this._emit("message_sent", msg);
    return msg;
  }

  readMessages({ board_id, agent_name = null, since_id = 0, limit = 50 }) {
    let msgs = this.data.messages.filter((m) => m.board_id === board_id && m.id > Number(since_id || 0));
    if (agent_name) {
      const target = String(agent_name).trim();
      const atTarget = target.startsWith("@") ? target : `@${target}`;
      msgs = msgs.filter((m) => m.to === "@all" || m.to === target || m.to === atTarget || m.from === target);
      this.touchAgent(target, { board_id });
      this._save();
    }
    return msgs.slice(-Math.max(1, Math.min(200, Number(limit) || 50)));
  }
}
