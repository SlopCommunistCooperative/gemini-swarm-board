import type { SwarmAgent, SwarmTask, TaskStatus } from "../types.js";
import { escapeHtml } from "./layout.js";

export type BeeState = "working" | "review" | "blocked" | "resting";

export interface AgentBeeStatus {
  agentName: string;
  role: string;
  state: BeeState;
  taskId: string | null;
  taskTitle: string | null;
  paletteIndex: number;
}

const BEE_STATE_RULES: ReadonlyArray<{ status: TaskStatus; state: BeeState }> = [
  { status: "blocked", state: "blocked" },
  { status: "in_progress", state: "working" },
  { status: "claimed", state: "working" },
  { status: "review", state: "review" },
];

// Flat crisp vector bee (38x28 viewBox) with zero clipPath IDs so clones never collide.
export const BEE_SVG =
  '<svg class="bee-svg" viewBox="0 0 38 28" width="34" height="25" focusable="false" aria-hidden="true">' +
  '<g class="bee-wing-r"><path d="M20 12.5C19.5 6.5 24.5 3.5 27.5 6.5 29.5 8.5 26 12.5 20 12.5Z"/></g>' +
  '<g class="bee-body-group">' +
  '<polygon class="bee-ink" points="5.5,17.2 2,18.2 5.5,19.4"/>' +
  '<ellipse class="bee-body" cx="16" cy="18" rx="10.5" ry="6.2"/>' +
  '<path class="bee-ink" d="M10 13.1C10.8 12.6 11.8 12.3 12.6 12.2L12.6 23.8C11.8 23.7 10.8 23.4 10 22.9Z"/>' +
  '<path class="bee-ink" d="M15 11.9C15.8 11.8 16.7 11.8 17.5 11.9L17.5 24.1C16.7 24.2 15.8 24.2 15 24.1Z"/>' +
  '<path class="bee-accent" d="M20 12.3C20.9 12.5 21.7 12.8 22.4 13.2L22.4 22.8C21.7 23.2 20.9 23.5 20 23.7Z"/>' +
  '<ellipse class="bee-outline" cx="16" cy="18" rx="10.5" ry="6.2"/>' +
  '<path class="bee-legs" d="M13 24.2L12.2 26.2M17 24.3L16.8 26.4M21 23.8L21.6 25.8"/>' +
  '<circle class="bee-head" cx="27.2" cy="16.8" r="4.3"/>' +
  '<circle class="bee-eye" cx="28.8" cy="16" r="1.2"/>' +
  '<path class="bee-lid" d="M27.3 16.4Q28.8 17.6 30.2 16.4"/>' +
  '<path class="bee-antenna" d="M28.6 12.9Q30.4 9.2 32.8 9.8M30.1 13.6Q32.5 11.2 34.4 12.2"/>' +
  '<g class="bee-pollen"><circle cx="11.5" cy="25.6" r="1.35"/><circle cx="16.2" cy="26.1" r="1.15"/><circle cx="21.4" cy="25.5" r="1.2"/></g>' +
  "</g>" +
  '<g class="bee-wing-l"><path d="M17.5 13C12 10.5 10 5 14 3.5 17.5 2.5 20.5 7 17.5 13Z"/></g>' +
  '<g class="bee-puff"><circle cx="33.5" cy="7.5" r="1.6"/><circle cx="36" cy="4.8" r="1.1"/><path d="M32 10.2L33.8 8.8"/></g>' +
  '<g class="bee-z"><path d="M30.5 7.5h3.4l-3.4 3.4h3.4"/><path d="M34.2 3.2h2.5l-2.5 2.5h2.5"/></g>' +
  "</svg>";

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

export function beePaletteIndex(name: string, role: string): number {
  const key = `${role.trim().toLowerCase()}:${name.trim().toLowerCase()}`;
  let hash = 5381;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 33 + key.charCodeAt(i)) >>> 0;
  }
  return hash % 6;
}

export function resolveAgentBeeStatuses(
  agents: readonly SwarmAgent[],
  tasks: readonly SwarmTask[],
): AgentBeeStatus[] {
  return agents.map((agent) => {
    const role = agent.role || "worker";
    const paletteIndex = beePaletteIndex(agent.name, role);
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
        };
      }
    }

    return {
      agentName: agent.name,
      role,
      state: "resting",
      taskId: null,
      taskTitle: null,
      paletteIndex,
    };
  });
}

export function renderSsrBeeLedge(
  agents: readonly SwarmAgent[],
  tasks: readonly SwarmTask[],
): string {
  if (agents.length === 0) {
    return '<div id="swarm-bee-ledge" class="bee-ledge" aria-hidden="true"></div>';
  }
  const statuses = resolveAgentBeeStatuses(agents, tasks);
  const beesHtml = statuses
    .map(
      (item) =>
        `<span class="bee-ssr bee-p${item.paletteIndex} bee-${item.state}" data-bee-agent="${escapeHtml(item.agentName)}" data-bee-state="${item.state}">${BEE_SVG}</span>`,
    )
    .join("");
  return `<div id="swarm-bee-ledge" class="bee-ledge" aria-hidden="true">${beesHtml}</div>`;
}
