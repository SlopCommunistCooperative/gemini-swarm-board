const SERVER_INFO = {
  name: "gemini-swarm-board",
  version: "1.0.0",
};

const TOOLS = [
  {
    name: "swarm_list_boards",
    description: "List all shared Swarm boards and their task status counts.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "swarm_create_board",
    description: "Create a new shared Swarm board for multi-agent collaboration.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short board title." },
        goal: { type: "string", description: "Overall goal and acceptance criteria." },
      },
      required: ["title"],
    },
  },
  {
    name: "swarm_board_snapshot",
    description: "Get full board state: tasks, online agents, and recent message bus history.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        board_id: { type: "string", description: "Target board ID." },
      },
      required: ["board_id"],
    },
  },
  {
    name: "swarm_add_task",
    description: "Add a task card to a shared Swarm board.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        board_id: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
        role: { type: "string", description: "Suggested agent role (e.g. backend, frontend, reviewer, ops)." },
        depends_on: { type: "array", items: { type: "string" }, description: "Prerequisite task IDs (e.g. [\"T-1\"])." },
        created_by: { type: "string", description: "Agent name creating the task." },
      },
      required: ["board_id", "title"],
    },
  },
  {
    name: "swarm_claim_task",
    description: "Atomically claim a task card as an agent and mark it in_progress.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "string" },
        agent_name: { type: "string", description: "Your agent identifier (e.g. backend-1, reviewer)." },
        role: { type: "string" },
      },
      required: ["task_id", "agent_name"],
    },
  },
  {
    name: "swarm_update_task",
    description: "Update a task card status (todo/claimed/in_progress/review/done/blocked), notes, or output artifacts.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "string" },
        status: { type: "string", enum: ["todo", "claimed", "in_progress", "review", "done", "blocked"] },
        notes: { type: "string" },
        artifacts: { type: "array", items: { type: "string" }, description: "File paths, URLs, PR links, or commit SHAs." },
        agent_name: { type: "string" },
      },
      required: ["task_id"],
    },
  },
  {
    name: "swarm_send_message",
    description: "Send a message on the shared Swarm message bus to @all or a specific agent/human.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        board_id: { type: "string" },
        from: { type: "string", description: "Sender agent name." },
        to: { type: "string", description: "Recipient agent name or @all (default @all)." },
        task_id: { type: "string", description: "Optional related task ID." },
        content: { type: "string", description: "Message text." },
      },
      required: ["board_id", "from", "content"],
    },
  },
  {
    name: "swarm_read_messages",
    description: "Read messages on a board addressed to your agent or @all (supports since_id incremental polling).",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        board_id: { type: "string" },
        agent_name: { type: "string", description: "Filter for messages addressed to this agent or @all." },
        since_id: { type: "integer", description: "Only return messages with id > since_id." },
        limit: { type: "integer" },
      },
      required: ["board_id"],
    },
  },
];

TOOLS.push(
  {
    name: "swarm_join_board",
    description:
      "Join an existing Swarm board from any ongoing Gemini session (reusing an existing task/chat). Registers your agent name & role, announces arrival on the message bus, and returns the full board snapshot plus ready-to-claim tasks.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        board_id: { type: "string", description: "Board ID or title keyword (optional if only one board exists)." },
        agent_name: { type: "string", description: "Your agent identifier in this board (e.g. frontend-1, reviewer)." },
        role: { type: "string", description: "Your role (e.g. lead, frontend, backend, reviewer, ops)." },
        note: { type: "string", description: "Optional short note about this session context." },
      },
      required: ["agent_name"],
    },
  },
  {
    name: "swarm_dispatch_task",
    description:
      "Send a [SWARM-TASK] trigger email to wake up the bound Gemini email-triggered dispatcher conversation for an existing task_id or a newly created task (note: wakes the bound scheduled conversation asynchronously; does not create a separate top-level chat in the sidebar).",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "string", description: "Existing task ID (e.g. T-1) to dispatch as a new top-level Gemini Task." },
        board_id: { type: "string", description: "Board ID (required if creating a new task without task_id)." },
        title: { type: "string", description: "Task title (required if creating a new task)." },
        description: { type: "string", description: "Detailed instructions sent to the new Gemini Task session." },
        role: { type: "string", description: "Role tag for the new task (default: worker)." },
        depends_on: { type: "array", items: { type: "string" } },
        created_by: { type: "string", description: "Sender agent name (default: lead)." },
      },
    },
  }
);

export class SwarmMcpRouter {
  constructor({ store, auditLogger, sendTriggerEmail = null, publicUrl = "" }) {
    this.store = store;
    this.auditLogger = auditLogger;
    this.sendTriggerEmail = sendTriggerEmail;
    this.publicUrl = publicUrl;
  }

  async handleMessage(msg) {
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
      return { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid JSON-RPC 2.0" } };
    }
    const { id, method, params } = msg;
    if (id === undefined || id === null) return null;

    if (method === "initialize") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: params?.protocolVersion || "2024-11-05",
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
        },
      };
    }
    if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
    if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    if (method === "tools/call") {
      const res = await this.callTool(params?.name, params?.arguments || {});
      return { jsonrpc: "2.0", id, result: res };
    }
    return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
  }

  async callTool(name, args = {}) {
    try {
      let data;
      switch (name) {
        case "swarm_list_boards":
          data = { boards: this.store.listBoards() };
          break;
        case "swarm_create_board":
          data = this.store.createBoard(args);
          break;
        case "swarm_board_snapshot":
          data = this.store.getBoardSnapshot(args.board_id);
          break;
        case "swarm_add_task":
          data = this.store.addTask(args);
          break;
        case "swarm_claim_task":
          data = this.store.claimTask(args);
          break;
        case "swarm_update_task":
          data = this.store.updateTask(args);
          break;
        case "swarm_send_message":
          data = this.store.sendMessage(args);
          break;
        case "swarm_read_messages":
          data = { messages: this.store.readMessages(args) };
          break;
        case "swarm_join_board":
          data = this.store.joinBoard(args);
          break;
        case "swarm_dispatch_task": {
          let task;
          if (args.task_id) {
            task = this.store.getTask(args.task_id);
          } else {
            task = this.store.addTask({
              board_id: args.board_id,
              title: args.title,
              description: args.description || "",
              role: args.role || "worker",
              depends_on: args.depends_on || [],
              created_by: args.created_by || "lead",
            });
          }
          if (!this.sendTriggerEmail) {
            throw new Error("Email trigger sender is not wired on this server.");
          }
          const subject = `[SWARM-TASK] ${task.board_id} ${task.id} ${task.title}`;
          const text = [
            "Swarm Board Dispatch",
            `Board ID: ${task.board_id}`,
            `Task ID: ${task.id}`,
            `Role: ${task.role}`,
            `Title: ${task.title}`,
            this.publicUrl ? `Board URL: ${this.publicUrl}` : "",
            "",
            "Instructions:",
            args.description || task.description || "(See task details on Swarm Board)",
          ].filter(Boolean).join("\n");
          await this.sendTriggerEmail({ subject, text });
          this.store.sendMessage({
            board_id: task.board_id,
            from: args.created_by || "lead",
            to: "@all",
            task_id: task.id,
            content: `已通过邮件触发器派发独立 Gemini Task 会话：[${task.id}] ${task.title}`,
          });
          data = { ok: true, task, email_sent: true, subject };
          break;
        }
        default:
          return { isError: true, content: [{ type: "text", text: JSON.stringify({ error: `Unknown tool: ${name}` }) }] };
      }
      this.auditLogger?.write({ tool: name, ok: true });
      return { isError: false, content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    } catch (err) {
      this.auditLogger?.write({ tool: name, ok: false, error: String(err?.message || err) });
      return { isError: true, content: [{ type: "text", text: JSON.stringify({ ok: false, error: String(err?.message || err) }) }] };
    }
  }
}
