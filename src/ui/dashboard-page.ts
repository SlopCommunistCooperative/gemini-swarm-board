import type { BoardSnapshot, BoardSummary, SwarmMessage, SwarmTask } from "../types.js";
import {
  type AgentBeeStatus,
  HIVE_SVG,
  HUMAN_SVG,
  isBeeHome,
  renderBee,
  resolveAgentBeeStatuses,
} from "./bee-state.js";
import { DASHBOARD_CLIENT } from "./dashboard-client.js";
import { stringsFor, type Translate, translator } from "./i18n.js";
import {
  escapeHtml,
  jsonForScript,
  renderDocument,
  renderLangSwitchForm,
  renderThemeSwitchForm,
} from "./layout.js";
import { plainSummary, renderMarkdown } from "./markdown.js";
import { PLAY_CLIENT, PLAY_TEMPLATES } from "./play-client.js";
import { PLAY_CSS } from "./play-styles.js";
import type { PagePrefs } from "./prefs.js";
import { DASHBOARD_CSS } from "./styles.js";

export interface DashboardInitialData {
  boards: BoardSummary[];
  snapshot: BoardSnapshot | null;
  smtpConfigured: boolean;
  publicUrl: string;
  mcpEndpoint: string;
}

export interface DashboardPageOptions extends Partial<PagePrefs> {
  initial: DashboardInitialData;
  cspNonce?: string;
}

const MAX_VISIBLE_PERCHES = 9;
const CABINET_VISIBLE_PREFIX = 8;

const CHEVRON_SVG =
  '<svg class="chev" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5"/></svg>';

const UP_CHEVRON_SVG =
  '<svg class="chev" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.5 7.5 3.5-3.5 3.5 3.5"/></svg>';

const STATUS_WORD_KEY: Partial<
  Record<SwarmTask["status"], "w_claimed" | "w_working" | "w_review" | "w_done">
> = {
  claimed: "w_claimed",
  in_progress: "w_working",
  review: "w_review",
  done: "w_done",
};

function renderSsrBoardOptions(
  boards: BoardSummary[],
  currentId: string | null,
  t: Translate,
): string {
  if (boards.length === 0) {
    return `<option value="">${escapeHtml(t("board_none_option"))}</option>`;
  }
  return boards
    .map((board) => {
      const selected = board.id === currentId ? " selected" : "";
      return `<option value="${escapeHtml(board.id)}"${selected}>${escapeHtml(board.title)} (${board.counts.done}/${board.task_count})</option>`;
    })
    .join("");
}

function formatBeeStatusText(status: AgentBeeStatus, t: Translate): string {
  if (status.state === "blocked" && status.taskId) {
    return t("bee_blocked", { id: status.taskId });
  }
  if (status.state === "working" && status.taskId) {
    return t("bee_working", { id: status.taskId });
  }
  if (status.state === "claimed" && status.taskId) {
    return t("bee_claimed", { id: status.taskId });
  }
  if (status.state === "review" && status.taskId) {
    return t("bee_reviewing", { id: status.taskId });
  }
  if (status.state === "offline") {
    return t("bee_offline", { m: status.seenMinutes });
  }
  return t("bee_resting");
}

function renderSsrHeadline(
  snap: BoardSnapshot | null,
  statuses: readonly AgentBeeStatus[],
  t: Translate,
): string {
  if (!snap) {
    return t("empty_board_body");
  }
  const total = snap.tasks.length;
  const busy = statuses.filter((status) => !isBeeHome(status.state)).length;
  if (total === 0) {
    return t("board_sub_empty", { busy });
  }
  const done = snap.tasks.filter((task) => task.status === "done").length;
  if (done === total) {
    return t("board_all_done", { total });
  }
  const blockedCount = snap.tasks.filter((task) => task.status === "blocked").length;
  if (blockedCount > 0) {
    return t("board_sub", { done, total, busy, blocked: blockedCount });
  }
  return t("board_sub_clear", { done, total, busy });
}

function renderSsrBlockedButtons(blocked: readonly SwarmTask[], t: Translate): string {
  return blocked
    .slice(0, 3)
    .map(
      (task) =>
        `<button type="button" class="btn" data-open="${escapeHtml(task.id)}"><b>${escapeHtml(t("card_blocked"))} ${escapeHtml(task.id)}</b><span>${escapeHtml(task.title)}</span></button>`,
    )
    .join("");
}

function renderPerchButton(status: AgentBeeStatus, t: Translate): string {
  const beeHtml = isBeeHome(status.state)
    ? renderBee({
        agentName: status.agentName,
        paletteIndex: status.paletteIndex,
        state: status.state,
      })
    : "";
  const blockedClass = status.state === "blocked" ? " is-blocked" : "";
  const statusText = formatBeeStatusText(status, t);
  return `<button type="button" class="perch${blockedClass}" data-agent="${escapeHtml(status.agentName)}" aria-pressed="false"><span class="perch-slot" aria-hidden="true">${beeHtml}</span><span class="perch-tag"><b>${escapeHtml(status.agentName)}</b><span>${escapeHtml(statusText)}</span></span></button>`;
}

function renderSsrShelf(statuses: readonly AgentBeeStatus[], t: Translate): string {
  if (statuses.length === 0) {
    return `<span class="note">${escapeHtml(t("perch_empty"))}</span>`;
  }
  if (statuses.length <= MAX_VISIBLE_PERCHES) {
    return statuses.map((status) => renderPerchButton(status, t)).join("");
  }

  const visible = statuses.slice(0, CABINET_VISIBLE_PREFIX);
  const overflow = statuses.slice(CABINET_VISIBLE_PREFIX);
  const blockedCount = overflow.filter((status) => status.state === "blocked").length;
  const cabinetStatusText =
    blockedCount > 0
      ? t(blockedCount === 1 ? "cabinet_blocked_one" : "cabinet_blocked_other", {
          n: blockedCount,
        })
      : t("cabinet_all_active");
  const cabinetBlockedClass = blockedCount > 0 ? " is-blocked" : "";
  const overflowItems = overflow
    .map((status) => {
      const statusText = formatBeeStatusText(status, t);
      const beeHtml = renderBee({
        state: status.state,
        paletteIndex: status.paletteIndex,
      });
      return `<button type="button" class="cabinet-item${status.state === "blocked" ? " is-blocked" : ""}" data-cabinet-agent="${escapeHtml(status.agentName)}" data-agent="${escapeHtml(status.agentName)}" aria-pressed="false"><span class="art" aria-hidden="true">${beeHtml}</span><span class="who"><span class="nm">${escapeHtml(status.agentName)}</span><span class="rl">${escapeHtml(status.role)}</span></span><span class="st${status.state === "blocked" ? " bad" : ""}">${escapeHtml(statusText)}</span></button>`;
    })
    .join("");

  const visibleHtml = visible.map((status) => renderPerchButton(status, t)).join("");
  const cabinetHtml = `<div class="cabinet-wrap" id="cabinetWrap"><button type="button" class="perch perch-cabinet${cabinetBlockedClass}" id="cabinetBtn" aria-expanded="false" aria-controls="cabinetPop"><span class="perch-slot" aria-hidden="true"><span class="cabinet-icon">${HIVE_SVG}</span></span><span class="perch-tag"><b>${escapeHtml(t("cabinet_more", { n: overflow.length }))}</b><span>${escapeHtml(cabinetStatusText)}</span></span></button><div class="cabinet-pop" id="cabinetPop" hidden><p class="cabinet-head">${escapeHtml(t("cabinet_title"))}</p>${overflowItems}</div></div>`;

  return `${visibleHtml}${cabinetHtml}`;
}

function renderSsrRoleFilters(tasks: readonly SwarmTask[], t: Translate): string {
  const counts = new Map<string, number>();
  for (const task of tasks) {
    const role = task.role || "worker";
    counts.set(role, (counts.get(role) ?? 0) + 1);
  }
  const roles = [...counts.keys()].sort();
  const chips = [
    `<button type="button" class="chip" data-role="all" aria-pressed="true">${escapeHtml(t("filter_all"))}<span class="n">${tasks.length}</span></button>`,
  ];
  for (const role of roles) {
    chips.push(
      `<button type="button" class="chip" data-role="${escapeHtml(role)}" aria-pressed="false">${escapeHtml(role)}<span class="n">${counts.get(role) ?? 0}</span></button>`,
    );
  }
  return chips.join("");
}

function buildBeeByTaskMap(statuses: readonly AgentBeeStatus[]): Map<string, AgentBeeStatus> {
  const byTask = new Map<string, AgentBeeStatus>();
  for (const status of statuses) {
    if (!isBeeHome(status.state) && status.taskId && !byTask.has(status.taskId)) {
      byTask.set(status.taskId, status);
    }
  }
  return byTask;
}

function renderSsrTaskCard(
  task: SwarmTask,
  beeByTaskId: ReadonlyMap<string, AgentBeeStatus>,
  t: Translate,
): string {
  const residentBee = beeByTaskId.get(task.id);
  const beeHtml = residentBee
    ? renderBee({
        agentName: residentBee.agentName,
        paletteIndex: residentBee.paletteIndex,
        state: residentBee.state,
      })
    : "";
  const summary = plainSummary(task.description) || t("card_no_summary");
  const blockedNote = task.status === "blocked" ? plainSummary(task.notes) : "";
  const blockedWhy = blockedNote ? `<p class="why">${escapeHtml(blockedNote)}</p>` : "";
  const wordKey = STATUS_WORD_KEY[task.status];
  const who = task.assignee
    ? `<span class="who"><b>${escapeHtml(task.assignee)}</b>${wordKey ? ` · ${escapeHtml(t(wordKey))}` : ""}</span>`
    : `<span class="who">${escapeHtml(t("card_unassigned"))}</span>`;

  const tags: string[] = [];
  if (task.status === "blocked") {
    tags.push(`<span class="tag blocked">${escapeHtml(t("card_blocked"))}</span>`);
  }
  for (const dep of task.depends_on) {
    tags.push(`<span class="tag id">${escapeHtml(dep)}</span>`);
  }
  if (task.artifacts.length > 0) {
    const artKey = task.artifacts.length === 1 ? "card_artifacts_one" : "card_artifacts_other";
    tags.push(`<span class="tag">${escapeHtml(t(artKey, { n: task.artifacts.length }))}</span>`);
  }

  return `<article class="card" data-task-id="${escapeHtml(task.id)}"><button type="button" class="card-open" aria-label="${escapeHtml(`${task.id} ${task.title}`)}"></button><div class="card-top"><span class="tid">${escapeHtml(task.id)}</span><span class="role">${escapeHtml(task.role || "worker")}</span><span class="pad">${beeHtml}</span></div><h3 class="card-title">${escapeHtml(task.title)}</h3><p class="card-sum">${escapeHtml(summary)}</p>${blockedWhy}<div class="card-foot">${who}${tags.join("")}</div></article>`;
}

function renderSsrKanban(
  snapshot: BoardSnapshot | null,
  statuses: readonly AgentBeeStatus[],
  t: Translate,
): string {
  if (!snapshot) {
    return `<div class="empty-board"><h2>${escapeHtml(t("empty_board_title"))}</h2><p>${escapeHtml(t("empty_board_body"))}</p></div>`;
  }
  const beeByTaskId = buildBeeByTaskMap(statuses);
  const cols: Array<{ key: string; title: string; match: (s: SwarmTask["status"]) => boolean }> = [
    { key: "todo", title: t("col_todo"), match: (s) => s === "todo" || s === "claimed" },
    { key: "in_progress", title: t("col_in_progress"), match: (s) => s === "in_progress" },
    { key: "review", title: t("col_review"), match: (s) => s === "review" },
    { key: "done", title: t("col_done"), match: (s) => s === "done" || s === "blocked" },
  ];

  return cols
    .map((col) => {
      const items = snapshot.tasks.filter((task) => col.match(task.status));
      if (col.key === "done") {
        items.sort((a, b) => {
          if (a.status === "blocked" && b.status !== "blocked") {
            return -1;
          }
          if (b.status === "blocked" && a.status !== "blocked") {
            return 1;
          }
          return 0;
        });
      }
      const bodyHtml = items.length
        ? items.map((task) => renderSsrTaskCard(task, beeByTaskId, t)).join("")
        : `<p class="lane-empty">${escapeHtml(t("col_empty"))}</p>`;
      return `<details class="lane" data-lane="${col.key}" open><summary class="lane-head"><h2>${escapeHtml(col.title)}</h2><span class="n">${items.length}</span>${CHEVRON_SVG}</summary><div class="lane-body">${bodyHtml}</div></details>`;
    })
    .join("");
}

function renderSsrMessages(
  messages: readonly SwarmMessage[],
  nowIso: string,
  t: Translate,
): string {
  if (messages.length === 0) {
    return `<p class="lane-empty">${escapeHtml(t("bus_empty"))}</p>`;
  }
  const todayDay = nowIso.slice(0, 10);
  let lastDay = "";
  const parts: string[] = [];

  for (const message of messages) {
    const day = message.ts.slice(0, 10);
    if (day && day !== lastDay) {
      lastDay = day;
      const dayLabel = day === todayDay ? t("bus_today") : day;
      parts.push(`<p class="day">${escapeHtml(dayLabel)}</p>`);
    }
    const fromLabel = message.from === "@human" ? `@human (${t("bus_you")})` : message.from;
    const taskChip = message.task_id
      ? `<button type="button" class="mtask" data-open="${escapeHtml(message.task_id)}">${escapeHtml(message.task_id)}</button>`
      : "";
    const timeText = message.ts.slice(11, 16);
    parts.push(
      `<article class="msg" data-msg-id="${message.id}"><header class="mhead"><b>${escapeHtml(fromLabel)}</b><span class="to">→ ${escapeHtml(message.to)}</span>${taskChip}<time>${escapeHtml(timeText)}</time></header><div class="mbody md-content">${renderMarkdown(message.content)}</div></article>`,
    );
  }
  return parts.join("");
}

function normalizeRecipientHandle(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return "";
  }
  return trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
}

interface ComboOption {
  value: string;
  role: string;
  status: string;
  blocked: boolean;
  art: string;
  group: "everyone" | "agents";
}

function renderComboOption(opt: ComboOption, idx: number): string {
  const selected = idx === 0 ? "true" : "false";
  return `<div class="opt" role="option" id="msgToOpt-${idx}" data-i="${idx}" data-combo-value="${escapeHtml(opt.value)}" aria-selected="${selected}"><span class="art">${opt.art}</span><span class="who"><span class="nm">${escapeHtml(opt.value)}</span><span class="rl">${escapeHtml(opt.role)}</span></span><span class="st${opt.blocked ? " bad" : ""}">${escapeHtml(opt.status)}</span></div>`;
}

function renderSsrRecipientOptions(statuses: readonly AgentBeeStatus[], t: Translate): string {
  const options: ComboOption[] = [
    {
      value: "@all",
      role: t("combo_all_role"),
      status: t("combo_all_status"),
      blocked: false,
      art: HIVE_SVG,
      group: "everyone",
    },
    {
      value: "@human",
      role: t("combo_human_role"),
      status: t("combo_human_status"),
      blocked: false,
      art: HUMAN_SVG,
      group: "everyone",
    },
  ];

  const seen = new Set<string>(["@all", "@human"]);
  for (const status of statuses) {
    const handle = normalizeRecipientHandle(status.agentName);
    const key = handle.toLowerCase();
    if (!handle || seen.has(key)) {
      continue;
    }
    seen.add(key);
    options.push({
      value: handle,
      role: status.role,
      status: formatBeeStatusText(status, t),
      blocked: status.state === "blocked",
      art: renderBee({
        paletteIndex: status.paletteIndex,
        state: status.state,
      }),
      group: "agents",
    });
  }

  const everyoneHtml: string[] = [];
  const agentsHtml: string[] = [];
  for (let idx = 0; idx < options.length; idx++) {
    const opt = options[idx];
    if (!opt) {
      continue;
    }
    const html = renderComboOption(opt, idx);
    if (opt.group === "everyone") {
      everyoneHtml.push(html);
    } else {
      agentsHtml.push(html);
    }
  }

  const sections: string[] = [];
  if (everyoneHtml.length > 0) {
    sections.push(
      `<p class="combo-group" aria-hidden="true">${escapeHtml(t("combo_everyone"))}</p>${everyoneHtml.join("")}`,
    );
  }
  if (agentsHtml.length > 0) {
    sections.push(
      `<p class="combo-group" aria-hidden="true">${escapeHtml(t("combo_agents", { n: agentsHtml.length }))}</p>${agentsHtml.join("")}`,
    );
  }
  sections.push(`<p class="combo-foot" aria-hidden="true">${escapeHtml(t("combo_hint"))}</p>`);
  return sections.join("");
}

export function renderDashboardPage({
  lang = "en",
  theme,
  initial,
  cspNonce,
}: DashboardPageOptions): string {
  const t = translator(lang);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const snap = initial.snapshot;
  const currentBoardId = snap ? snap.board.id : (initial.boards[0]?.id ?? null);
  const tasks = snap ? snap.tasks : [];
  const agents = snap ? snap.agents : [];
  const messages = snap ? snap.messages : [];
  const statuses = resolveAgentBeeStatuses(agents, tasks, nowMs);
  const blocked = tasks.filter((task) => task.status === "blocked");

  const scriptNonceAttr = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : "";
  const bootPayload = jsonForScript({
    lang,
    theme: theme ?? null,
    strings: stringsFor(lang),
    initial,
  });

  const boardTitle = snap ? snap.board.title : t("empty_board_title");
  const boardGoal = snap ? snap.board.goal.trim() : "";
  const headlineSentence = renderSsrHeadline(snap, statuses, t);
  const smtpText = initial.smtpConfigured ? t("menu_smtp_ready") : t("menu_smtp_missing");

  const body = `<div class="page" id="page">
  <div class="main">
    <section class="wall">
      <header class="bar">
        <span class="brand">${escapeHtml(t("app_name"))}</span>
        <select class="pill board-select" id="boardSelect" aria-label="${escapeHtml(t("board_select_label"))}">${renderSsrBoardOptions(initial.boards, currentBoardId, t)}</select>
        <span class="spacer"></span>
        <button type="button" class="btn onwall sm hide-m" id="motionToggleBtn" aria-pressed="false">${escapeHtml(t("menu_motion_pause"))}</button>
        ${renderThemeSwitchForm(lang, theme, "/", "btn onwall sm hide-m", "themeToggleBtn")}
        ${renderLangSwitchForm(lang, "/", "btn onwall sm hide-m", "")}
        <details class="menu" id="moreMenu">
          <summary class="btn onwall sm">${escapeHtml(t("menu_more"))}</summary>
          <div class="menu-body">
            <dl class="facts">
              <div><dt>${escapeHtml(t("menu_smtp"))}</dt><dd>${escapeHtml(smtpText)}</dd></div>
              <div><dt>${escapeHtml(t("menu_board_id"))}</dt><dd><code id="menuBoardId">${escapeHtml(currentBoardId ?? "-")}</code></dd></div>
              <div><dt>${escapeHtml(t("menu_mcp_endpoint"))}</dt><dd><code id="menuMcpEndpoint">${escapeHtml(initial.mcpEndpoint)}</code></dd></div>
            </dl>
            <div class="menu-acts">
              <button type="button" class="btn sm" id="newBoardBtn">${escapeHtml(t("board_new_button"))}</button>
              <button type="button" class="btn sm" id="copyMcpBtn">${escapeHtml(t("drawer_copy"))}</button>
              <button type="button" class="btn sm menu-only" id="motionToggleBtnM" aria-pressed="false">${escapeHtml(t("menu_motion_pause"))}</button>
              ${renderThemeSwitchForm(lang, theme, "/", "btn sm menu-only", "themeToggleBtnM")}
              ${renderLangSwitchForm(lang, "/", "btn sm menu-only", "")}
              <form method="post" action="/logout" class="inline-form"><button type="submit" class="btn sm">${escapeHtml(t("menu_sign_out"))}</button></form>
            </div>
          </div>
        </details>
        <button type="button" class="btn primary hide-m" id="newTaskBtn">${escapeHtml(t("task_new_button"))}</button>
      </header>
      <div class="head">
        <h1 id="boardTitle">${escapeHtml(boardTitle)}</h1>
        <p class="sub" id="boardSub">${escapeHtml(headlineSentence)}</p>
        <p class="board-goal" id="boardGoal"${boardGoal ? "" : " hidden"}>${escapeHtml(boardGoal)}</p>
        <p class="down" id="down"${blocked.length > 0 ? "" : " hidden"}>${renderSsrBlockedButtons(blocked, t)}</p>
        <p class="alert bad conn" id="connNotice" role="status" hidden>${escapeHtml(t("sse_reconnecting"))}</p>
        <noscript><p class="alert noscript-bar">${escapeHtml(t("noscript_notice"))}</p></noscript>
      </div>
    </section>

    <div class="shelf-wrap">
      <div class="shelf" id="shelf" role="group" aria-label="${escapeHtml(t("perch_label"))}">${renderSsrShelf(statuses, t)}</div>
    </div>

    <div class="viewbar" id="viewbar">
      <div class="seg" role="tablist">
        <button type="button" role="tab" data-view="board" aria-selected="true">${escapeHtml(t("tab_board"))}</button>
        <button type="button" role="tab" data-view="messages" aria-selected="false"><span>${escapeHtml(t("tab_messages"))}</span><span class="n" id="mobMsgCount">${messages.length}</span></button>
      </div>
      <button type="button" class="btn primary" id="newTaskBtnM">${escapeHtml(t("task_new_button"))}</button>
    </div>

    <div class="tools" id="tools">
      <input class="pill search" id="searchInput" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="${escapeHtml(t("search_placeholder"))}" aria-label="${escapeHtml(t("search_label"))}">
      <div class="chips" id="roleFilters">${renderSsrRoleFilters(tasks, t)}</div>
      <span class="focus-note" id="focusNote" hidden></span>
      <button type="button" class="btn sm bare" id="clearFiltersBtn" hidden>${escapeHtml(t("filter_clear"))}</button>
    </div>

    <div class="lanes" id="kanban">${renderSsrKanban(snap, statuses, t)}</div>
  </div>

  <aside class="rail" id="rail" aria-label="${escapeHtml(t("bus_title"))}">
    <header class="rail-head">
      <h2>${escapeHtml(t("bus_title"))}</h2>
      <span class="live" id="liveStatus" role="status">${escapeHtml(t("live_synced", { s: 0 }))}</span>
    </header>
    <div class="msgs" id="msgList">${renderSsrMessages(messages, nowIso, t)}</div>
    <form class="composer" id="msgForm" autocomplete="off">
      <div class="compose" id="msgToCombo">
        <div class="to-row">
          <label for="msgTo">${escapeHtml(t("bus_to_short"))}</label>
          <input class="to-input" id="msgTo" name="to" value="@all" placeholder="${escapeHtml(t("bus_to_placeholder"))}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="msgToListbox" aria-haspopup="listbox" aria-describedby="toStatus" aria-label="${escapeHtml(t("bus_to_label"))}" spellcheck="false" autocapitalize="off">
          <span class="to-status" id="toStatus">${escapeHtml(t("combo_all_status"))}</span>
          ${UP_CHEVRON_SVG}
        </div>
        <div class="text-row">
          <textarea class="text-input" id="msgText" name="content" rows="1" required placeholder="${escapeHtml(t("bus_input_placeholder"))}" aria-label="${escapeHtml(t("bus_input_label"))}"></textarea>
          <button type="submit" class="btn primary send" id="sendBtn">${escapeHtml(t("bus_send"))}</button>
        </div>
      </div>
      <div class="combo-pop" id="msgToListbox" role="listbox" aria-label="${escapeHtml(t("combo_list_label"))}" hidden>${renderSsrRecipientOptions(statuses, t)}</div>
    </form>
  </aside>
</div>

<div class="scrim" id="drawerBackdrop" hidden></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="${escapeHtml(t("drawer_label"))}" aria-labelledby="drawerTitle" hidden>
  <button type="button" class="grab" id="drawerGrab" aria-label="${escapeHtml(t("sheet_expand"))}"></button>
  <div class="dhead" id="drawerHead"></div>
  <div class="dbody" id="drawerBody"></div>
</aside>

<dialog class="modal" id="boardDlg" aria-labelledby="boardDlgTitle">
  <h2 id="boardDlgTitle">${escapeHtml(t("dlg_board_title"))}</h2>
  <form id="boardForm">
    <div class="field">
      <label for="bTitle">${escapeHtml(t("dlg_board_name"))}</label>
      <input id="bTitle" class="input" required placeholder="${escapeHtml(t("dlg_board_name_placeholder"))}">
    </div>
    <div class="field">
      <label for="bGoal">${escapeHtml(t("dlg_board_goal"))}</label>
      <textarea id="bGoal" class="input" rows="3" placeholder="${escapeHtml(t("dlg_board_goal_placeholder"))}"></textarea>
    </div>
    <div class="row-end">
      <button type="button" class="btn" id="boardCancelBtn">${escapeHtml(t("drawer_cancel"))}</button>
      <button type="submit" class="btn primary">${escapeHtml(t("dlg_board_submit"))}</button>
    </div>
  </form>
</dialog>

<dialog class="modal" id="dispatchDlg" aria-labelledby="dispatchDlgTitle">
  <h2 id="dispatchDlgTitle">${escapeHtml(t("dlg_task_title"))}</h2>
  <form id="dispatchForm">
    <div class="field">
      <label for="tTitle">${escapeHtml(t("dlg_task_name"))}</label>
      <input id="tTitle" class="input" required placeholder="${escapeHtml(t("dlg_task_name_placeholder"))}">
    </div>
    <div class="field">
      <label for="tRole">${escapeHtml(t("dlg_task_role"))}</label>
      <input id="tRole" class="input" value="lead" placeholder="${escapeHtml(t("dlg_task_role_placeholder"))}">
    </div>
    <div class="field">
      <label for="tDesc">${escapeHtml(t("dlg_task_desc"))}</label>
      <textarea id="tDesc" class="input" rows="5" required placeholder="${escapeHtml(t("dlg_task_desc_placeholder"))}"></textarea>
    </div>
    <div class="field">
      <label class="check">
        <input type="checkbox" id="tSendMail"${initial.smtpConfigured ? " checked" : " disabled"}>
        <span>${escapeHtml(t("dlg_task_send_email"))}</span>
      </label>
      ${initial.smtpConfigured ? "" : `<span class="note">${escapeHtml(t("drawer_smtp_disabled_hint"))}</span>`}
    </div>
    <div class="row-end">
      <button type="button" class="btn" id="dispatchCancelBtn">${escapeHtml(t("drawer_cancel"))}</button>
      <button type="submit" class="btn primary" id="dispatchSubmitBtn">${escapeHtml(initial.smtpConfigured ? t("dlg_task_submit_email") : t("dlg_task_submit"))}</button>
    </div>
  </form>
</dialog>

<div id="fx" aria-hidden="true"></div>
<p class="toast" id="toast" role="status" aria-live="polite"></p>
<p class="sr" id="said" role="status"></p>
${PLAY_TEMPLATES}
<script type="application/json" id="swarm-boot"${scriptNonceAttr}>${bootPayload}</script>
<script${scriptNonceAttr}>${PLAY_CLIENT}</script>
<script${scriptNonceAttr}>${DASHBOARD_CLIENT}</script>`;

  const html = renderDocument({
    lang,
    theme,
    title: t("app_name"),
    css: DASHBOARD_CSS + PLAY_CSS,
    body,
    icon: true,
  });

  return html.replace("<body>", '<body data-view="board">');
}
