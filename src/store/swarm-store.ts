import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isRecord } from "../infra/http.js";
import {
  type AddTaskInput,
  type BoardSnapshot,
  type BoardSummary,
  type ClaimTaskInput,
  type CreateBoardInput,
  isTaskStatus,
  type JoinBoardInput,
  type JoinBoardResult,
  type ReadMessagesInput,
  type SendMessageInput,
  type StoreEvent,
  type StoreEventType,
  type StoreStateData,
  type SwarmAgent,
  type SwarmBoard,
  type SwarmMessage,
  type SwarmTask,
  TASK_STATUSES,
  type TaskStatusCounts,
  type UpdateTaskInput,
} from "../types.js";

export type StoreListener = (event: StoreEvent) => void;

function emptyStatusCounts(): TaskStatusCounts {
  return {
    todo: 0,
    claimed: 0,
    in_progress: 0,
    review: 0,
    done: 0,
    blocked: 0,
  };
}

function createInitialData(): StoreStateData {
  return {
    boards: [],
    tasks: [],
    messages: [],
    agents: {},
    nextMsgId: 1,
    nextTaskSeq: 1,
  };
}

function isSwarmBoard(value: unknown): value is SwarmBoard {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.goal === "string"
  );
}

function isSwarmTask(value: unknown): value is SwarmTask {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.board_id === "string" &&
    typeof value.title === "string" &&
    isTaskStatus(value.status)
  );
}

function isSwarmMessage(value: unknown): value is SwarmMessage {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.board_id === "string" &&
    typeof value.from === "string" &&
    typeof value.content === "string"
  );
}

function isSwarmAgent(value: unknown): value is SwarmAgent {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.role === "string" &&
    typeof value.last_seen === "string"
  );
}

export class SwarmStore {
  readonly stateDir: string;
  readonly statePath: string;
  private readonly listeners = new Set<StoreListener>();
  private data: StoreStateData = createInitialData();

  constructor(stateDir: string) {
    this.stateDir = stateDir;
    this.statePath = path.join(stateDir, "board-state.json");
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.statePath)) return;
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(this.statePath, "utf8"));
      if (!isRecord(parsed)) return;
      const agents: Record<string, SwarmAgent> = {};
      if (isRecord(parsed.agents)) {
        for (const [key, value] of Object.entries(parsed.agents)) {
          if (isSwarmAgent(value)) {
            agents[key] = value;
          }
        }
      }
      this.data = {
        boards: Array.isArray(parsed.boards) ? parsed.boards.filter(isSwarmBoard) : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks.filter(isSwarmTask) : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages.filter(isSwarmMessage) : [],
        agents,
        nextMsgId: typeof parsed.nextMsgId === "number" ? parsed.nextMsgId : 1,
        nextTaskSeq: typeof parsed.nextTaskSeq === "number" ? parsed.nextTaskSeq : 1,
      };
    } catch {
      // Start fresh on corrupt state file
    }
  }

  private save(): void {
    fs.mkdirSync(this.stateDir, { recursive: true, mode: 0o700 });
    const tmpPath = `${this.statePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, this.statePath);
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(type: StoreEventType, payload: SwarmBoard | SwarmTask | SwarmMessage): void {
    const evt: StoreEvent = { type, ts: new Date().toISOString(), payload };
    for (const listener of this.listeners) {
      try {
        listener(evt);
      } catch {
        // Isolate broken SSE subscribers from state mutations
      }
    }
  }

  touchAgent(
    name: string,
    options: { role?: string | null; board_id?: string | null; status?: string } = {},
  ): void {
    if (!name) return;
    const prev = this.data.agents[name];
    const next: SwarmAgent = {
      name,
      role: options.role || prev?.role || "worker",
      board_id: options.board_id || prev?.board_id || null,
      status: options.status ?? "active",
      last_seen: new Date().toISOString(),
    };
    if (prev?.note !== undefined) {
      next.note = prev.note;
    }
    this.data.agents[name] = next;
  }

  listBoards(): BoardSummary[] {
    return this.data.boards.map((board) => {
      const tasks = this.data.tasks.filter((task) => task.board_id === board.id);
      const counts = emptyStatusCounts();
      for (const task of tasks) {
        if (isTaskStatus(task.status)) {
          counts[task.status] += 1;
        }
      }
      return { ...board, task_count: tasks.length, counts };
    });
  }

  createBoard(input: CreateBoardInput): SwarmBoard {
    const title = String(input.title ?? "").trim();
    if (!title) throw new Error("title is required");
    const boardId = input.id
      ? String(input.id).trim()
      : `b_${crypto.randomBytes(4).toString("hex")}`;
    if (this.data.boards.some((board) => board.id === boardId)) {
      throw new Error(`Board ${boardId} already exists`);
    }
    const now = new Date().toISOString();
    const board: SwarmBoard = {
      id: boardId,
      title,
      goal: String(input.goal ?? "").trim(),
      status: "active",
      created_at: now,
      updated_at: now,
    };
    this.data.boards.unshift(board);
    this.save();
    this.emit("board_created", board);
    return board;
  }

  getTask(taskId: string): SwarmTask {
    const task = this.data.tasks.find((item) => item.id === taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    return task;
  }

  joinBoard(input: JoinBoardInput): JoinBoardResult {
    const requestedId = input.board_id ? String(input.board_id) : "";
    let board = this.data.boards.find((item) => item.id === requestedId);
    if (!board && requestedId) {
      const query = requestedId.toLowerCase();
      board = this.data.boards.find((item) => item.title.toLowerCase().includes(query));
    }
    if (!board && !requestedId && this.data.boards.length === 1) {
      board = this.data.boards[0];
    }
    if (!board) {
      throw new Error(`Board not found: ${requestedId || "(please specify board_id)"}`);
    }

    const name = String(input.agent_name ?? "").trim();
    if (!name) throw new Error("agent_name is required");
    const role = String(input.role ?? "worker").trim() || "worker";
    const note = input.note ? String(input.note).trim() : "";

    this.touchAgent(name, { role, board_id: board.id, status: "active" });
    const agent = this.data.agents[name];
    if (!agent) {
      throw new Error(`Failed to register agent: ${name}`);
    }
    if (note) {
      agent.note = note;
    }

    this.sendMessage({
      board_id: board.id,
      from: name,
      to: "@all",
      content: `已加入看板 [${board.title}]（角色：${role}${note ? `；${note}` : ""}）`,
    });

    const snapshot = this.getBoardSnapshot(board.id);
    const doneIds = new Set(
      snapshot.tasks.filter((task) => task.status === "done").map((task) => task.id),
    );
    const availableTasks = snapshot.tasks.filter(
      (task) =>
        task.status === "todo" && (task.depends_on ?? []).every((depId) => doneIds.has(depId)),
    );

    return {
      joined: true,
      agent,
      available_tasks: availableTasks,
      ...snapshot,
    };
  }

  getBoardSnapshot(boardId: string): BoardSnapshot {
    const board = this.data.boards.find((item) => item.id === boardId);
    if (!board) throw new Error(`Board not found: ${boardId}`);
    const tasks = this.data.tasks.filter((task) => task.board_id === boardId);
    const messages = this.data.messages.filter((msg) => msg.board_id === boardId).slice(-100);
    const agents = Object.values(this.data.agents).filter(
      (agent) => !agent.board_id || agent.board_id === boardId,
    );
    return { board, tasks, messages, agents };
  }

  addTask(input: AddTaskInput): SwarmTask {
    const board = this.data.boards.find((item) => item.id === input.board_id);
    if (!board) throw new Error(`Board not found: ${input.board_id}`);
    const title = String(input.title ?? "").trim();
    if (!title) throw new Error("title is required");

    const now = new Date().toISOString();
    const createdBy = String(input.created_by ?? "lead").trim() || "lead";
    const task: SwarmTask = {
      id: `T-${this.data.nextTaskSeq++}`,
      board_id: board.id,
      title,
      description: String(input.description ?? "").trim(),
      role: String(input.role ?? "worker").trim() || "worker",
      status: "todo",
      assignee: null,
      depends_on: Array.isArray(input.depends_on) ? input.depends_on.map(String) : [],
      artifacts: [],
      notes: "",
      created_by: createdBy,
      created_at: now,
      updated_at: now,
    };
    this.data.tasks.push(task);
    board.updated_at = now;
    this.touchAgent(createdBy, { board_id: board.id });
    this.save();
    this.emit("task_added", task);
    return task;
  }

  claimTask(input: ClaimTaskInput): SwarmTask {
    const task = this.data.tasks.find((item) => item.id === input.task_id);
    if (!task) throw new Error(`Task not found: ${input.task_id}`);
    const agentName = String(input.agent_name ?? "").trim();
    if (!agentName) throw new Error("agent_name is required");
    if (task.assignee && task.assignee !== agentName && task.status !== "todo") {
      throw new Error(
        `Task ${task.id} is already claimed by ${task.assignee} (status: ${task.status})`,
      );
    }
    const now = new Date().toISOString();
    task.assignee = agentName;
    if (task.status === "todo") {
      task.status = "in_progress";
    }
    task.updated_at = now;
    this.touchAgent(task.assignee, { role: input.role || task.role, board_id: task.board_id });
    this.save();
    this.emit("task_updated", task);
    return task;
  }

  updateTask(input: UpdateTaskInput): SwarmTask {
    const task = this.data.tasks.find((item) => item.id === input.task_id);
    if (!task) throw new Error(`Task not found: ${input.task_id}`);
    if (input.status !== undefined && input.status !== "") {
      if (!isTaskStatus(input.status)) {
        throw new Error(`Invalid status ${input.status}. Allowed: ${TASK_STATUSES.join(", ")}`);
      }
      task.status = input.status;
    }
    if (input.notes !== undefined) {
      task.notes = String(input.notes);
    }
    if (input.assignee !== undefined) {
      task.assignee = input.assignee ? String(input.assignee) : null;
    }
    if (Array.isArray(input.artifacts)) {
      const merged = new Set([...(task.artifacts ?? []), ...input.artifacts.map(String)]);
      task.artifacts = Array.from(merged);
    }
    task.updated_at = new Date().toISOString();
    const actor = input.agent_name || task.assignee;
    if (actor) {
      this.touchAgent(actor, { role: task.role, board_id: task.board_id });
    }
    this.save();
    this.emit("task_updated", task);
    return task;
  }

  sendMessage(input: SendMessageInput): SwarmMessage {
    const board = this.data.boards.find((item) => item.id === input.board_id);
    if (!board) throw new Error(`Board not found: ${input.board_id}`);
    const from = String(input.from ?? "").trim();
    if (!from) throw new Error("from is required");
    const content = String(input.content ?? "").trim();
    if (!content) throw new Error("content is required");

    const msg: SwarmMessage = {
      id: this.data.nextMsgId++,
      board_id: board.id,
      from,
      to: String(input.to ?? "@all").trim() || "@all",
      task_id: input.task_id ? String(input.task_id) : null,
      content,
      ts: new Date().toISOString(),
    };
    this.data.messages.push(msg);
    if (this.data.messages.length > 2000) {
      this.data.messages = this.data.messages.slice(-1500);
    }
    this.touchAgent(msg.from, { board_id: board.id });
    this.save();
    this.emit("message_sent", msg);
    return msg;
  }

  readMessages(input: ReadMessagesInput): SwarmMessage[] {
    const sinceId = Number(input.since_id ?? 0);
    let messages = this.data.messages.filter(
      (msg) => msg.board_id === input.board_id && msg.id > sinceId,
    );
    if (input.agent_name) {
      const target = String(input.agent_name).trim();
      const atTarget = target.startsWith("@") ? target : `@${target}`;
      messages = messages.filter(
        (msg) =>
          msg.to === "@all" || msg.to === target || msg.to === atTarget || msg.from === target,
      );
      this.touchAgent(target, { board_id: input.board_id });
      this.save();
    }
    const rawLimit = Number(input.limit ?? 50);
    const limit = Math.max(
      1,
      Math.min(200, Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 50),
    );
    return messages.slice(-limit);
  }
}
