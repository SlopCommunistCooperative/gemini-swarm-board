import type { McpToolDefinition } from "../types.js";

export const SERVER_INFO = {
  name: "gemini-swarm-board",
  version: "1.0.0",
} as const;

export const SWARM_MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: "swarm_list_boards",
    description: "List all shared Swarm boards and their task status counts.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "swarm_create_board",
    description: "Create a new shared Swarm board for multi-agent collaboration.",
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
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
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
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
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        board_id: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
        role: {
          type: "string",
          description: "Suggested agent role (e.g. backend, frontend, reviewer, ops).",
        },
        depends_on: {
          type: "array",
          items: { type: "string" },
          description: 'Prerequisite task IDs (e.g. ["T-1"]).',
        },
        created_by: { type: "string", description: "Agent name creating the task." },
      },
      required: ["board_id", "title"],
    },
  },
  {
    name: "swarm_claim_task",
    description: "Atomically claim a task card as an agent and mark it in_progress.",
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "string" },
        agent_name: {
          type: "string",
          description: "Your agent identifier (e.g. backend-1, reviewer).",
        },
        role: { type: "string" },
      },
      required: ["task_id", "agent_name"],
    },
  },
  {
    name: "swarm_update_task",
    description:
      "Update a task card status (todo/claimed/in_progress/review/done/blocked), notes, or output artifacts.",
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "string" },
        status: {
          type: "string",
          enum: ["todo", "claimed", "in_progress", "review", "done", "blocked"],
        },
        notes: { type: "string" },
        artifacts: {
          type: "array",
          items: { type: "string" },
          description: "File paths, URLs, PR links, or commit SHAs.",
        },
        agent_name: { type: "string" },
      },
      required: ["task_id"],
    },
  },
  {
    name: "swarm_send_message",
    description:
      "Send a message on the shared Swarm message bus to @all or a specific agent/human.",
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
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
    description:
      "Read messages on a board addressed to your agent or @all (supports since_id incremental polling).",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        board_id: { type: "string" },
        agent_name: {
          type: "string",
          description: "Filter for messages addressed to this agent or @all.",
        },
        since_id: { type: "integer", description: "Only return messages with id > since_id." },
        limit: { type: "integer" },
      },
      required: ["board_id"],
    },
  },
  {
    name: "swarm_join_board",
    description:
      "Join an existing Swarm board from any ongoing Gemini session (reusing an existing task/chat). Registers your agent name & role, announces arrival on the message bus, and returns the full board snapshot plus ready-to-claim tasks.",
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        board_id: {
          type: "string",
          description: "Board ID or title keyword (optional if only one board exists).",
        },
        agent_name: {
          type: "string",
          description: "Your agent identifier in this board (e.g. frontend-1, reviewer).",
        },
        role: {
          type: "string",
          description: "Your role (e.g. lead, frontend, backend, reviewer, ops).",
        },
        note: { type: "string", description: "Optional short note about this session context." },
      },
      required: ["agent_name"],
    },
  },
  {
    name: "swarm_dispatch_task",
    description:
      "Send a [SWARM-TASK] trigger email to wake up the bound Gemini email-triggered dispatcher conversation for an existing task_id or a newly created task (note: wakes the bound scheduled conversation asynchronously; does not create a separate top-level chat in the sidebar).",
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        task_id: {
          type: "string",
          description: "Existing task ID (e.g. T-1) to dispatch as a new top-level Gemini Task.",
        },
        board_id: {
          type: "string",
          description: "Board ID (required if creating a new task without task_id).",
        },
        title: { type: "string", description: "Task title (required if creating a new task)." },
        description: {
          type: "string",
          description: "Detailed instructions sent to the new Gemini Task session.",
        },
        role: { type: "string", description: "Role tag for the new task (default: worker)." },
        depends_on: { type: "array", items: { type: "string" } },
        created_by: { type: "string", description: "Sender agent name (default: lead)." },
      },
    },
  },
];
