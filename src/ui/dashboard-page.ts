import type { BoardSnapshot, BoardSummary, SwarmAgent, SwarmMessage, SwarmTask } from "../types.js";
import { type AgentBeeStatus, renderSsrBeeLedge, resolveAgentBeeStatuses } from "./bee-state.js";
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

function renderSsrBoardOptions(
  boards: BoardSummary[],
  currentId: string | null,
  t: Translate,
): string {
  if (!boards.length) {
    return `<option value="">${escapeHtml(t("board_none_option"))}</option>`;
  }
  return boards
    .map((b) => {
      const selected = b.id === currentId ? " selected" : "";
      return `<option value="${escapeHtml(b.id)}"${selected}>${escapeHtml(b.title)} (${b.counts.done}/${b.task_count})</option>`;
    })
    .join("");
}

function renderSsrPerchRail(agents: SwarmAgent[], t: Translate): string {
  if (!agents.length) {
    return `<span class="perch-empty">${escapeHtml(t("perch_empty"))}</span>`;
  }
  const now = Date.now();
  return agents
    .map((a) => {
      const idle = !a.last_seen || now - Date.parse(a.last_seen) >= 15 * 60 * 1000;
      return `<button type="button" class="perch-btn${idle ? " idle" : ""}" data-agent-name="${escapeHtml(a.name)}" aria-pressed="false"><span class="perch-name">${escapeHtml(a.name)}</span><span class="perch-role">${escapeHtml(a.role || "worker")}</span></button>`;
    })
    .join("");
}

function renderSsrRoleFilters(tasks: SwarmTask[], t: Translate): string {
  const counts = new Map<string, number>();
  for (const task of tasks) {
    const role = task.role || "worker";
    counts.set(role, (counts.get(role) ?? 0) + 1);
  }
  const roles = [...counts.keys()].sort();
  const chips = [
    `<button type="button" class="chip" data-role="all" aria-pressed="true">${escapeHtml(t("filter_all"))} <span class="chip-n">${tasks.length}</span></button>`,
  ];
  for (const role of roles) {
    chips.push(
      `<button type="button" class="chip" data-role="${escapeHtml(role)}" aria-pressed="false">${escapeHtml(role)} <span class="chip-n">${counts.get(role) ?? 0}</span></button>`,
    );
  }
  return chips.join("");
}

function renderSsrTaskCard(task: SwarmTask, t: Translate): string {
  const summary = plainSummary(task.description) || t("card_no_summary");
  const tags: string[] = [];
  if (task.status === "claimed") {
    tags.push(`<span class="tag-chip claimed">${escapeHtml(t("status_claimed"))}</span>`);
  }
  if (task.status === "blocked") {
    tags.push(`<span class="tag-chip blocked">${escapeHtml(t("status_blocked"))}</span>`);
  }
  for (const dep of task.depends_on) {
    tags.push(`<span class="tag-chip">${escapeHtml(dep)}</span>`);
  }
  if (task.artifacts.length > 0) {
    const artKey = task.artifacts.length === 1 ? "card_artifacts_one" : "card_artifacts_other";
    tags.push(
      `<span class="tag-chip">${escapeHtml(t(artKey, { n: task.artifacts.length }))}</span>`,
    );
  }

  const assigneeHtml = task.assignee
    ? `<span class="assignee">${escapeHtml(task.assignee)}</span>`
    : `<span class="assignee unassigned">${escapeHtml(t("card_unassigned"))}</span>`;

  return `<button type="button" class="card" data-task-id="${escapeHtml(task.id)}">
  <div class="card-top"><span class="tid">${escapeHtml(task.id)}</span><span class="role-text">${escapeHtml(task.role || "worker")}</span></div>
  <div class="card-title">${escapeHtml(task.title)}</div>
  <div class="card-summary">${escapeHtml(summary)}</div>
  <div class="card-footer">${assigneeHtml}${tags.length ? `<div class="card-tags">${tags.join("")}</div>` : ""}</div>
</button>`;
}

function renderSsrKanban(snapshot: BoardSnapshot | null, t: Translate): string {
  if (!snapshot) {
    return `<div class="empty-board"><h2>${escapeHtml(t("empty_board_title"))}</h2><p>${escapeHtml(t("empty_board_body"))}</p></div>`;
  }
  const cols: Array<{ key: string; title: string; match: (s: SwarmTask["status"]) => boolean }> = [
    { key: "todo", title: t("col_todo"), match: (s) => s === "todo" || s === "claimed" },
    { key: "in_progress", title: t("col_in_progress"), match: (s) => s === "in_progress" },
    { key: "review", title: t("col_review"), match: (s) => s === "review" },
    { key: "done", title: t("col_done"), match: (s) => s === "done" || s === "blocked" },
  ];

  return cols
    .map((col) => {
      const items = snapshot.tasks.filter((task) => col.match(task.status));
      const bodyHtml = items.length
        ? items.map((task) => renderSsrTaskCard(task, t)).join("")
        : `<div class="col-empty">${escapeHtml(t("col_empty"))}</div>`;
      return `<section class="col" data-col="${col.key}">
  <header class="col-head"><h2 class="col-title">${escapeHtml(col.title)}</h2><span class="col-count">${items.length}</span></header>
  <div class="col-body">${bodyHtml}</div>
</section>`;
    })
    .join("");
}

function renderSsrMessages(messages: SwarmMessage[], t: Translate): string {
  if (!messages.length) {
    return `<div class="col-empty">${escapeHtml(t("bus_empty"))}</div>`;
  }
  return messages
    .map((m) => {
      const taskChip = m.task_id
        ? `<button type="button" class="msg-task" data-open-task="${escapeHtml(m.task_id)}">${escapeHtml(m.task_id)}</button>`
        : "";
      const timeText = m.ts.slice(11, 19);
      return `<article class="msg" data-msg-id="${m.id}">
  <div class="mhead">
    <span class="mfrom"><strong>${escapeHtml(m.from)}</strong> <span aria-hidden="true">-&gt;</span> <span class="mto">${escapeHtml(m.to)}</span>${taskChip}</span>
    <time class="mtime">${escapeHtml(timeText)}</time>
  </div>
  <div class="mbody md-content">${renderMarkdown(m.content)}</div>
</article>`;
    })
    .join("");
}

function normalizeRecipientHandle(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return "";
  }
  return trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
}

function formatBeeStatusText(status: AgentBeeStatus, t: Translate): string {
  if (status.state === "blocked" && status.taskId) {
    return t("bee_blocked", { id: status.taskId });
  }
  if (status.state === "working" && status.taskId) {
    return t("bee_working", { id: status.taskId });
  }
  if (status.state === "review" && status.taskId) {
    return t("bee_reviewing", { id: status.taskId });
  }
  return t("bee_resting");
}

function renderSsrRecipientOptions(agents: SwarmAgent[], tasks: SwarmTask[], t: Translate): string {
  const options: Array<{ value: string; role: string; status: string; blocked: boolean }> = [
    {
      value: "@all",
      role: t("combo_all_role"),
      status: t("combo_all_status"),
      blocked: false,
    },
    {
      value: "@human",
      role: t("combo_human_role"),
      status: t("combo_human_status"),
      blocked: false,
    },
  ];
  const seen = new Set<string>(["@all", "@human"]);
  for (const status of resolveAgentBeeStatuses(agents, tasks)) {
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
    });
  }
  return options
    .map((opt, idx) => {
      const selected = opt.value === "@all" ? "true" : "false";
      const statusClass = opt.blocked ? "combo-opt-status blocked" : "combo-opt-status";
      return `<div id="msgToOpt-${idx}" class="combo-option" role="option" data-combo-index="${idx}" data-combo-value="${escapeHtml(opt.value)}" aria-selected="${selected}"><div class="combo-opt-top"><span class="combo-opt-name">${escapeHtml(opt.value)}</span><span class="combo-opt-role">${escapeHtml(opt.role)}</span></div><div class="${statusClass}">${escapeHtml(opt.status)}</div></div>`;
    })
    .join("");
}

export function renderDashboardPage({
  lang = "en",
  theme,
  initial,
  cspNonce,
}: DashboardPageOptions): string {
  const t = translator(lang);
  const snap = initial.snapshot;
  const currentBoardId = snap ? snap.board.id : (initial.boards[0]?.id ?? null);
  const tasks = snap ? snap.tasks : [];
  const agents = snap ? snap.agents : [];
  const messages = snap ? snap.messages : [];
  const agentCountKey = agents.length === 1 ? "bus_agents_one" : "bus_agents_other";
  const scriptNonceAttr = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : "";
  const bootPayload = jsonForScript({
    lang,
    theme: theme ?? null,
    strings: stringsFor(lang),
    initial,
  });

  const boardTitle = snap ? snap.board.title : t("empty_board_title");
  const boardGoal = snap ? snap.board.goal : t("empty_board_body");
  const smtpText = initial.smtpConfigured ? t("menu_smtp_ready") : t("menu_smtp_missing");

  const body = `<div class="wall-band">
  <header class="topbar">
    <span class="brand">${escapeHtml(t("app_name"))}</span>
    <select id="boardSelect" class="board-select" aria-label="${escapeHtml(t("board_select_label"))}">${renderSsrBoardOptions(initial.boards, currentBoardId, t)}</select>
    <button type="button" class="btn subtle" id="newBoardBtn">${escapeHtml(t("board_new_button"))}</button>
    <button type="button" class="btn primary" id="newTaskBtn">${escapeHtml(t("task_new_button"))}</button>
    <span class="topbar-spacer"></span>
    <div class="topbar-utils">
      ${renderThemeSwitchForm(lang, theme, "/", "btn onwall")}
      ${renderLangSwitchForm(lang, "/", "btn onwall")}
      <details class="menu" id="moreMenu">
        <summary class="btn onwall">${escapeHtml(t("menu_more"))}</summary>
        <div class="menu-body">
          <dl class="facts">
            <div><dt>${escapeHtml(t("menu_smtp"))}</dt><dd>${escapeHtml(smtpText)}</dd></div>
            <div><dt>${escapeHtml(t("menu_board_id"))}</dt><dd id="menuBoardId" class="mono">${escapeHtml(currentBoardId ?? "-")}</dd></div>
            <div><dt>${escapeHtml(t("menu_mcp_endpoint"))}</dt><dd id="menuMcpEndpoint" class="menu-code">${escapeHtml(initial.mcpEndpoint)}</dd></div>
          </dl>
          <div class="menu-acts">
            <button type="button" class="btn sm subtle" id="copyMcpBtn">${escapeHtml(t("drawer_copy"))}</button>
            <button type="button" class="btn sm subtle" id="motionToggleBtn" aria-pressed="false">${escapeHtml(t("menu_motion_pause"))}</button>
            <form method="post" action="/logout" class="inline-form"><button type="submit" class="btn sm subtle">${escapeHtml(t("menu_sign_out"))}</button></form>
          </div>
        </div>
      </details>
    </div>
  </header>
  <div class="board-head">
    <div class="board-head-row">
      <h1 class="board-title" id="boardTitle">${escapeHtml(boardTitle)}</h1>
    </div>
    <p class="board-goal" id="boardGoal"${boardGoal ? "" : " hidden"}>${escapeHtml(boardGoal)}</p>
    <p class="conn-notice" id="connNotice" role="status" hidden>${escapeHtml(t("sse_reconnecting"))}</p>
    <noscript><p class="alert noscript-bar">${escapeHtml(t("noscript_notice"))}</p></noscript>
  </div>
  <div class="perch-wrap">
    <div class="perch-rail" id="perchRail" role="group" aria-label="${escapeHtml(t("perch_label"))}">${renderSsrPerchRail(agents, t)}</div>
    ${renderSsrBeeLedge(agents, tasks)}
  </div>
</div>

<div class="toolbar">
  <input id="searchInput" class="search-input" type="search" placeholder="${escapeHtml(t("search_placeholder"))}" aria-label="${escapeHtml(t("search_label"))}" autocomplete="off" spellcheck="false">
  <div class="filter-chips" id="roleFilters">${renderSsrRoleFilters(tasks, t)}</div>
  <button type="button" class="btn sm subtle" id="clearFiltersBtn" hidden>${escapeHtml(t("filter_clear"))}</button>
</div>

<div class="mobile-tabs" id="mobileTabs" role="tablist">
  <button type="button" class="mob-tab" role="tab" data-tab="board" aria-selected="true">${escapeHtml(t("tab_board"))}</button>
  <button type="button" class="mob-tab" role="tab" data-tab="messages" aria-selected="false">${escapeHtml(t("tab_messages"))} (<span id="mobMsgCount">${messages.length}</span>)</button>
</div>

<main class="workspace">
  <section class="board-wrap" id="kanban" aria-label="${escapeHtml(t("tab_board"))}">${renderSsrKanban(snap, t)}</section>
  <aside class="sidebar" aria-label="${escapeHtml(t("bus_title"))}">
    <div class="sidebar-head">
      <span class="sidebar-title">${escapeHtml(t("bus_title"))}</span>
      <span class="sidebar-meta" id="agentCount">${escapeHtml(t(agentCountKey, { n: agents.length }))}</span>
    </div>
    <div class="msgs" id="msgList">${renderSsrMessages(messages, t)}</div>
    <form class="composer" id="msgForm">
      <div class="composer-combo" id="msgToCombo">
        <input id="msgTo" name="to" class="input composer-to" type="text" value="@all" placeholder="${escapeHtml(t("bus_to_placeholder"))}" aria-label="${escapeHtml(t("bus_to_label"))}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="msgToListbox" aria-haspopup="listbox" autocomplete="off" spellcheck="false">
        <div id="msgToListbox" class="combo-popover" role="listbox" aria-label="${escapeHtml(t("combo_list_label"))}" hidden>${renderSsrRecipientOptions(agents, tasks, t)}</div>
      </div>
      <input id="msgText" name="content" class="input composer-text" type="text" placeholder="${escapeHtml(t("bus_input_placeholder"))}" aria-label="${escapeHtml(t("bus_input_label"))}" required>
      <button type="submit" class="btn primary">${escapeHtml(t("bus_send"))}</button>
    </form>
  </aside>
</main>

<div class="drawer-backdrop" id="drawerBackdrop"></div>
<aside class="drawer" id="drawer" aria-label="${escapeHtml(t("drawer_label"))}">
  <div class="drawer-head" id="drawerHead"></div>
  <div class="drawer-body" id="drawerBody"></div>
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
      <textarea id="bGoal" class="textarea" rows="3" placeholder="${escapeHtml(t("dlg_board_goal_placeholder"))}"></textarea>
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
      <textarea id="tDesc" class="textarea" rows="5" required placeholder="${escapeHtml(t("dlg_task_desc_placeholder"))}"></textarea>
    </div>
    <div class="field">
      <label class="check-label">
        <input type="checkbox" id="tSendMail"${initial.smtpConfigured ? " checked" : " disabled"}>
        <span>${escapeHtml(t("dlg_task_send_email"))}</span>
      </label>
      ${initial.smtpConfigured ? "" : `<span class="drawer-hint">${escapeHtml(t("drawer_smtp_disabled_hint"))}</span>`}
    </div>
    <div class="row-end">
      <button type="button" class="btn" id="dispatchCancelBtn">${escapeHtml(t("drawer_cancel"))}</button>
      <button type="submit" class="btn primary" id="dispatchSubmitBtn">${escapeHtml(initial.smtpConfigured ? t("dlg_task_submit_email") : t("dlg_task_submit"))}</button>
    </div>
  </form>
</dialog>

<div class="toast" id="toast" role="status" aria-live="polite"></div>
${PLAY_TEMPLATES}
<script type="application/json" id="swarm-boot"${scriptNonceAttr}>${bootPayload}</script>
<script${scriptNonceAttr}>${PLAY_CLIENT}</script>
<script${scriptNonceAttr}>${DASHBOARD_CLIENT}</script>`;

  // Dashboard omits nonce on <style> so style-src 'unsafe-inline' allows runtime FLIP/Play transforms.
  const html = renderDocument({
    lang,
    theme,
    title: t("app_name"),
    css: DASHBOARD_CSS + PLAY_CSS,
    body,
    icon: true,
  });

  return html.replace("<body>", '<body class="dashboard-body" data-mobile-tab="board">');
}
