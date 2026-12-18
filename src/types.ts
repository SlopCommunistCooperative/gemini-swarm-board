export const TASK_STATUSES = [
  "todo",
  "claimed",
  "in_progress",
  "review",
  "done",
  "blocked",
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export type TaskStatusCounts = Record<TaskStatus, number>;

export interface SwarmBoard {
  id: string;
  title: string;
  goal: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface BoardSummary extends SwarmBoard {
  task_count: number;
  counts: TaskStatusCounts;
}

export interface SwarmTask {
  id: string;
  board_id: string;
  title: string;
  description: string;
  role: string;
  status: TaskStatus;
  assignee: string | null;
  depends_on: string[];
  artifacts: string[];
  notes: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface SwarmMessage {
  id: number;
  board_id: string;
  from: string;
  to: string;
  task_id: string | null;
  content: string;
  ts: string;
}

export interface SwarmAgent {
  name: string;
  role: string;
  board_id: string | null;
  status: string;
  last_seen: string;
  note?: string;
}

export interface BoardSnapshot {
  board: SwarmBoard;
  tasks: SwarmTask[];
  messages: SwarmMessage[];
  agents: SwarmAgent[];
}

export interface JoinBoardResult extends BoardSnapshot {
  joined: true;
  agent: SwarmAgent;
  available_tasks: SwarmTask[];
}

export type StoreEventType = "board_created" | "task_added" | "task_updated" | "message_sent";

export interface StoreEvent {
  type: StoreEventType;
  ts: string;
  payload: SwarmBoard | SwarmTask | SwarmMessage;
}

export interface StoreStateData {
  boards: SwarmBoard[];
  tasks: SwarmTask[];
  messages: SwarmMessage[];
  agents: Record<string, SwarmAgent>;
  nextMsgId: number;
  nextTaskSeq: number;
}

export interface CreateBoardInput {
  title: string;
  goal?: string;
  id?: string | null;
}

export interface JoinBoardInput {
  board_id?: string;
  agent_name: string;
  role?: string;
  note?: string;
}

export interface AddTaskInput {
  board_id: string;
  title: string;
  description?: string;
  role?: string;
  depends_on?: string[];
  created_by?: string;
}

export interface ClaimTaskInput {
  task_id: string;
  agent_name: string;
  role?: string | null;
}

export interface UpdateTaskInput {
  task_id: string;
  status?: string;
  notes?: string;
  artifacts?: string[];
  assignee?: string | null;
  agent_name?: string;
}

export interface SendMessageInput {
  board_id: string;
  from: string;
  to?: string;
  content: string;
  task_id?: string | null;
}

export interface ReadMessagesInput {
  board_id: string;
  agent_name?: string | null;
  since_id?: number;
  limit?: number;
}

export interface MailerConfig {
  configured: boolean;
  host: string;
  port: number;
  user: string;
  pass: string;
  to: string;
}

export interface SendTriggerEmailInput {
  subject: string;
  text: string;
  env?: NodeJS.ProcessEnv;
}

export interface SendTriggerEmailResult {
  ok: true;
  to: string;
  subject: string;
}

export type TriggerEmailSender = (input: SendTriggerEmailInput) => Promise<SendTriggerEmailResult>;

export interface OAuthStats {
  enabled: boolean;
  publicUrl: string | null;
  registeredClients: number;
  activeAccessTokens: number;
  activeRefreshTokens: number;
}

export interface HealthPayload {
  ok: true;
  service: "gemini-swarm-board";
  boards: number;
  smtp_configured: boolean;
  oauth: OAuthStats;
}

export interface AuditEntry {
  event?: string;
  tool?: string;
  ok?: boolean;
  error?: string;
  [key: string]: unknown;
}

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcError {
  code: number;
  message: string;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: JsonRpcError;
}

export interface McpToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  annotations: McpToolAnnotations;
  inputSchema: Record<string, unknown>;
}

export interface McpToolResult {
  isError: boolean;
  content: Array<{ type: "text"; text: string }>;
}

export interface SwarmConfig {
  host: string;
  port: number;
  stateDir: string;
  publicUrl: string;
  configuredPublicUrl: string | null;
  defaultOrigin: string;
  auditEnabled: boolean;
  env: NodeJS.ProcessEnv;
}

export function isTaskStatus(value: unknown): value is TaskStatus {
  return (
    value === "todo" ||
    value === "claimed" ||
    value === "in_progress" ||
    value === "review" ||
    value === "done" ||
    value === "blocked"
  );
}
