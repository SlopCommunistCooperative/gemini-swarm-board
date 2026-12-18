import type { SwarmAgent, SwarmTask, TaskStatus } from "../types.js";
import { escapeHtml } from "./layout.js";

export type BeeState = "resting" | "claimed" | "working" | "review" | "blocked" | "offline";

export type BeePoseState = BeeState | "flying" | "dragged";

export interface AgentBeeStatus {
  agentName: string;
  role: string;
  state: BeeState;
  taskId: string | null;
  taskTitle: string | null;
  paletteIndex: number;
  seenMinutes: number;
}

export interface RenderBeeOptions {
  state: BeePoseState;
  paletteIndex: number;
  agentName?: string;
  extraClass?: string;
}

const BEE_STATE_RULES: ReadonlyArray<{ status: TaskStatus; state: BeeState }> = [
  { status: "blocked", state: "blocked" },
  { status: "in_progress", state: "working" },
  { status: "claimed", state: "claimed" },
  { status: "review", state: "review" },
];

const OFFLINE_THRESHOLD_MINUTES = 15;

export const BEE_SVG =
  '<svg class="bee-svg" viewBox="0 0 44 34" aria-hidden="true" focusable="false">' +
  '<g class="w wb"><path d="M21 14C17.5 5 23.5 .8 27.6 3.2 31 5.4 28.6 11.8 21 14Z"/></g>' +
  '<g class="bd">' +
  '<path class="ink" d="M5.6 19.8 1.6 21.1 5.6 22.4Z"/>' +
  '<ellipse class="gold" cx="17" cy="21" rx="11.5" ry="7.5"/>' +
  '<path class="acc" d="M9 15.6C6.8 16.5 5.5 18.6 5.5 21S6.8 25.5 9 26.4Z"/>' +
  '<path class="ink" d="M12 14.3 14.5 13.7V28.3L12 27.7Z"/>' +
  '<path class="ink" d="M17.5 13.5 20 13.8V28.2L17.5 28.5Z"/>' +
  '<path class="legs" d="M13.2 28.2 12.4 30.9M17.8 28.5 17.6 31.3M22.2 27.9 22.9 30.5"/>' +
  '<g class="pollen"><circle cx="12.3" cy="31" r="1.7"/><circle cx="23" cy="30.7" r="1.6"/></g>' +
  '<circle class="ink head" cx="30.6" cy="19.4" r="5.3"/>' +
  '<circle class="eye" cx="32.5" cy="18.4" r="1.45"/>' +
  '<path class="lid" d="M30.9 18.6Q32.5 20 34.1 18.6"/>' +
  '<path class="ant" d="M31.4 14.4Q32.6 9.6 35.8 9.8M33.3 15Q35.9 11.5 38.6 12.4"/>' +
  '<circle class="acc" cx="35.9" cy="9.8" r="1.25"/><circle class="acc" cx="38.7" cy="12.4" r="1.25"/>' +
  "</g>" +
  '<g class="w wf"><path d="M19.4 14.2C12.6 11.6 10.6 4.2 15.2 2.6 19.6 1.4 22.6 7.4 19.4 14.2Z"/></g>' +
  '<g class="loupe"><circle cx="38.6" cy="26.4" r="3.7"/><path d="M36 29.2 33.6 31.8"/></g>' +
  '<path class="puff" d="M37.4 6.6 39.8 3.4M40.2 8.8 43.4 7.6M34.6 5.8 34.4 2"/>' +
  '<path class="zz" d="M36 3.6h3.8L36 7.4h3.8"/>' +
  "</svg>";

export const HIVE_SVG =
  '<svg class="hive" viewBox="0 0 28 24" aria-hidden="true" focusable="false">' +
  '<path d="M7 2h6l3 5-3 5H7L4 7z"/><path d="M17 7h6l3 5-3 5h-6l-3-5z"/><path d="M7 12h6l3 5-3 5H7l-3-5z"/></svg>';

export const HUMAN_SVG =
  '<svg class="human" viewBox="0 0 28 24" aria-hidden="true" focusable="false">' +
  '<circle cx="14" cy="7.5" r="4.5"/><path d="M5 22c0-5.5 4-9 9-9s9 3.5 9 9z"/></svg>';

export function isBeeHome(state: BeeState): boolean {
  return state === "resting" || state === "offline";
}

export function beePaletteIndex(index: number): number {
  const truncated = Number.isFinite(index) ? Math.trunc(index) : 0;
  return ((truncated % 6) + 6) % 6;
}

function normalizeAgentHandle(value: string | null): string {
  if (!value) {
    return "";
  }
  return value.trim().replace(/^@+/, "").toLowerCase();
}

function isMoreRecentTask(candidate: SwarmTask, current: SwarmTask): boolean {
  const candidateTime = Date.parse(candidate.updated_at);
  const currentTime = Date.parse(current.updated_at);
  if (Number.isFinite(candidateTime) && Number.isFinite(currentTime)) {
    if (candidateTime !== currentTime) {
      return candidateTime > currentTime;
    }
  }
  return candidate.updated_at > current.updated_at;
}

function pickMostRecentTask(tasks: readonly SwarmTask[]): SwarmTask | null {
  let latest: SwarmTask | null = null;
  for (const task of tasks) {
    if (latest === null || isMoreRecentTask(task, latest)) {
      latest = task;
    }
  }
  return latest;
}

function tasksForAgent(agentName: string, tasks: readonly SwarmTask[]): SwarmTask[] {
  const exact: SwarmTask[] = [];
  for (const task of tasks) {
    if (task.assignee === agentName) {
      exact.push(task);
    }
  }
  if (exact.length > 0) {
    return exact;
  }

  const normalizedAgent = normalizeAgentHandle(agentName);
  if (!normalizedAgent) {
    return [];
  }
  const fuzzy: SwarmTask[] = [];
  for (const task of tasks) {
    if (normalizeAgentHandle(task.assignee) === normalizedAgent) {
      fuzzy.push(task);
    }
  }
  return fuzzy;
}

function computeSeenMinutes(lastSeen: string, nowMs: number): number {
  const parsed = Date.parse(lastSeen);
  if (!Number.isFinite(parsed)) {
    return 999;
  }
  return Math.max(0, Math.floor((nowMs - parsed) / 60000));
}

export function resolveAgentBeeStatuses(
  agents: readonly SwarmAgent[],
  tasks: readonly SwarmTask[],
  nowMs = Date.now(),
): AgentBeeStatus[] {
  return agents.map((agent, index) => {
    const role = agent.role || "worker";
    const paletteIndex = beePaletteIndex(index);
    const seenMinutes = computeSeenMinutes(agent.last_seen, nowMs);
    const assigned = tasksForAgent(agent.name, tasks);

    for (const rule of BEE_STATE_RULES) {
      const matching = assigned.filter((task) => task.status === rule.status);
      const chosen = pickMostRecentTask(matching);
      if (chosen !== null) {
        return {
          agentName: agent.name,
          role,
          state: rule.state,
          taskId: chosen.id,
          taskTitle: chosen.title,
          paletteIndex,
          seenMinutes,
        };
      }
    }

    return {
      agentName: agent.name,
      role,
      state: seenMinutes > OFFLINE_THRESHOLD_MINUTES ? "offline" : "resting",
      taskId: null,
      taskTitle: null,
      paletteIndex,
      seenMinutes,
    };
  });
}

export function renderBee(options: RenderBeeOptions): string {
  const idx = beePaletteIndex(options.paletteIndex);
  const extra = options.extraClass ? ` ${escapeHtml(options.extraClass)}` : "";
  const agentAttr = options.agentName ? ` data-bee="${escapeHtml(options.agentName)}"` : "";
  return `<span class="bee bee-p${idx}${extra}"${agentAttr} data-state="${options.state}" aria-hidden="true">${BEE_SVG}</span>`;
}
