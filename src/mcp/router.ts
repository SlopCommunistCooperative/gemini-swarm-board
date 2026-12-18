import type { AuditLogger } from "../infra/audit.js";
import { isRecord } from "../infra/http.js";
import { buildDispatchEmail } from "../infra/mailer.js";
import type { SwarmStore } from "../store/swarm-store.js";
import type { JsonRpcResponse, McpToolResult, TriggerEmailSender } from "../types.js";
import { SERVER_INFO, SWARM_MCP_TOOLS } from "./tools.js";

export interface SwarmMcpRouterOptions {
  store: SwarmStore;
  auditLogger?: AuditLogger | null;
  sendTriggerEmail?: TriggerEmailSender | null;
  publicUrl?: string;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asString(value: unknown): string {
  return typeof value === "string"
    ? value
    : value === undefined || value === null
      ? ""
      : String(value);
}

function asStringArray(value: unknown): string[] | undefined {
  return Array.isArray(value) ? value.map(String) : undefined;
}

function asOptionalNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export class SwarmMcpRouter {
  private readonly store: SwarmStore;
  private readonly auditLogger: AuditLogger | null;
  private readonly sendTriggerEmail: TriggerEmailSender | null;
  private readonly publicUrl: string;

  constructor(options: SwarmMcpRouterOptions) {
    this.store = options.store;
    this.auditLogger = options.auditLogger ?? null;
    this.sendTriggerEmail = options.sendTriggerEmail ?? null;
    this.publicUrl = options.publicUrl ?? "";
  }

  async handleMessage(msg: unknown): Promise<JsonRpcResponse | null> {
    if (!isRecord(msg) || msg.jsonrpc !== "2.0") {
      const id =
        isRecord(msg) && (typeof msg.id === "string" || typeof msg.id === "number") ? msg.id : null;
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0" },
      };
    }

    const rawId = msg.id;
    if (rawId === undefined || rawId === null) return null;
    const id = typeof rawId === "string" || typeof rawId === "number" ? rawId : String(rawId);
    const method = typeof msg.method === "string" ? msg.method : "";
    const params = isRecord(msg.params) ? msg.params : {};

    if (method === "initialize") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: asOptionalString(params.protocolVersion) || "2024-11-05",
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
        },
      };
    }
    if (method === "ping") {
      return { jsonrpc: "2.0", id, result: {} };
    }
    if (method === "tools/list") {
      return { jsonrpc: "2.0", id, result: { tools: SWARM_MCP_TOOLS } };
    }
    if (method === "tools/call") {
      const toolName = asString(params.name);
      const toolArgs = isRecord(params.arguments) ? params.arguments : {};
      const result = await this.callTool(toolName, toolArgs);
      return { jsonrpc: "2.0", id, result };
    }
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<McpToolResult> {
    try {
      let data: unknown;
      switch (name) {
        case "swarm_list_boards":
          data = { boards: this.store.listBoards() };
          break;
        case "swarm_create_board":
          data = this.store.createBoard({
            title: asString(args.title),
            goal: asOptionalString(args.goal),
            id: asOptionalString(args.id) ?? null,
          });
          break;
        case "swarm_board_snapshot":
          data = this.store.getBoardSnapshot(asString(args.board_id));
          break;
        case "swarm_add_task":
          data = this.store.addTask({
            board_id: asString(args.board_id),
            title: asString(args.title),
            description: asOptionalString(args.description),
            role: asOptionalString(args.role),
            depends_on: asStringArray(args.depends_on),
            created_by: asOptionalString(args.created_by),
          });
          break;
        case "swarm_claim_task":
          data = this.store.claimTask({
            task_id: asString(args.task_id),
            agent_name: asString(args.agent_name),
            role: asOptionalString(args.role) ?? null,
          });
          break;
        case "swarm_update_task":
          data = this.store.updateTask({
            task_id: asString(args.task_id),
            status: asOptionalString(args.status),
            notes: args.notes !== undefined ? asString(args.notes) : undefined,
            artifacts: asStringArray(args.artifacts),
            assignee:
              args.assignee === undefined
                ? undefined
                : args.assignee === null
                  ? null
                  : asString(args.assignee),
            agent_name: asOptionalString(args.agent_name),
          });
          break;
        case "swarm_send_message":
          data = this.store.sendMessage({
            board_id: asString(args.board_id),
            from: asString(args.from),
            to: asOptionalString(args.to),
            task_id: asOptionalString(args.task_id) ?? null,
            content: asString(args.content),
          });
          break;
        case "swarm_read_messages":
          data = {
            messages: this.store.readMessages({
              board_id: asString(args.board_id),
              agent_name: asOptionalString(args.agent_name) ?? null,
              since_id: asOptionalNumber(args.since_id),
              limit: asOptionalNumber(args.limit),
            }),
          };
          break;
        case "swarm_join_board":
          data = this.store.joinBoard({
            board_id: asOptionalString(args.board_id),
            agent_name: asString(args.agent_name),
            role: asOptionalString(args.role),
            note: asOptionalString(args.note),
          });
          break;
        case "swarm_dispatch_task": {
          const taskId = asOptionalString(args.task_id);
          const task = taskId
            ? this.store.getTask(taskId)
            : this.store.addTask({
                board_id: asString(args.board_id),
                title: asString(args.title),
                description: asOptionalString(args.description) ?? "",
                role: asOptionalString(args.role) ?? "worker",
                depends_on: asStringArray(args.depends_on) ?? [],
                created_by: asOptionalString(args.created_by) ?? "lead",
              });
          if (!this.sendTriggerEmail) {
            throw new Error("Email trigger sender is not wired on this server.");
          }
          const { subject, text } = buildDispatchEmail({
            task,
            publicUrl: this.publicUrl || undefined,
            instructions: asOptionalString(args.description) || task.description,
          });
          await this.sendTriggerEmail({ subject, text });
          this.store.sendMessage({
            board_id: task.board_id,
            from: asOptionalString(args.created_by) || "lead",
            to: "@all",
            task_id: task.id,
            content: `已通过邮件触发器派发独立 Gemini Task 会话：[${task.id}] ${task.title}`,
          });
          data = { ok: true, task, email_sent: true, subject };
          break;
        }
        default:
          return {
            isError: true,
            content: [{ type: "text", text: JSON.stringify({ error: `Unknown tool: ${name}` }) }],
          };
      }
      this.auditLogger?.write({ tool: name, ok: true });
      return {
        isError: false,
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.auditLogger?.write({ tool: name, ok: false, error: message });
      return {
        isError: true,
        content: [{ type: "text", text: JSON.stringify({ ok: false, error: message }) }],
      };
    }
  }
}
