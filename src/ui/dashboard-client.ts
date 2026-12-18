export const DASHBOARD_CLIENT = String.raw`
(function () {
  "use strict";

  var bootNode = document.getElementById("swarm-boot");
  if (!bootNode) return;
  var boot = JSON.parse(bootNode.textContent || "{}");
  var T = boot.strings || {};
  var lang = boot.lang === "zh" ? "zh" : "en";
  var locale = lang === "zh" ? "zh-CN" : "en";
  var initial = boot.initial || { boards: [], snapshot: null, smtpConfigured: false, publicUrl: "", mcpEndpoint: "" };
  var SMTP_CONFIGURED = Boolean(initial.smtpConfigured);

  var root = document.documentElement;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var darkScheme = window.matchMedia("(prefers-color-scheme: dark)");

  var boards = Array.isArray(initial.boards) ? initial.boards : [];
  var currentSnap = initial.snapshot || null;
  var currentBoardId = currentSnap && currentSnap.board ? currentSnap.board.id : (boards[0] ? boards[0].id : null);
  var selectedTaskId = null;
  var searchQuery = "";
  var activeRole = "all";
  var activeAgent = "";
  var mobileTab = "board";
  var editingNotes = false;
  var expandedMsgIds = new Set();
  var prevBoardId = currentBoardId;
  var prevTasksById = new Map();
  var prevMsgMaxId = 0;
  var prevAllDone = false;
  var toastTimer = 0;
  var comboOpen = false;
  var comboFiltering = false;
  var comboActiveIndex = -1;
  var comboVisibleOptions = [];

  var WALL_COLORS = { light: "#ece6d9", dark: "#1d242e" };
  var ALL_STATUSES = ["todo", "claimed", "in_progress", "review", "done", "blocked"];

  function $(id) { return document.getElementById(id); }

  function t(key, vars) {
    var s = T[key] || key;
    if (!vars) return s;
    var keys = Object.keys(vars);
    for (var i = 0; i < keys.length; i++) {
      s = s.split("{" + keys[i] + "}").join(String(vars[keys[i]]));
    }
    return s;
  }

  function countText(prefix, n) {
    return t(prefix + (n === 1 ? "_one" : "_other"), { n: n });
  }

  function esc(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function emitPlay(detail) {
    document.dispatchEvent(new CustomEvent("swarm:play", { detail: detail }));
  }

  function canMotion() {
    return !reducedMotion.matches && root.dataset.motion !== "paused";
  }

  function showToast(msg) {
    var el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 3000);
  }

  async function api(url, opts) {
    var options = Object.assign({ headers: { "Content-Type": "application/json" } }, opts || {});
    var res = await fetch(url, options);
    if (res.status === 401) {
      window.location.href = "/login";
      throw new Error("Unauthorized");
    }
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error || "HTTP " + res.status);
    return data;
  }

  function plainSummary(md) {
    return String(md || "")
      .replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g, " [code] ")
      .replace(/\x60([^\x60]+)\x60/g, "$1")
      .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/^[#>*\-\d.]+\s+/gm, "")
      .replace(/[*_~]+/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function renderMarkdown(raw) {
    if (!raw) return "";
    var text = esc(raw).replace(/\r\n?/g, "\n");
    var codeBlocks = [];
    text = text.replace(/\x60\x60\x60([a-zA-Z0-9_-]*)\n([\s\S]*?)\x60\x60\x60/g, function (_m, fenceLang, code) {
      var idx = codeBlocks.length;
      var langTag = fenceLang ? '<span class="md-lang">' + fenceLang + "</span>" : "";
      codeBlocks.push('<pre class="md-pre">' + langTag + "<code>" + code.replace(/\n$/, "") + "</code></pre>");
      return "\n@@CODEBLOCK_" + idx + "@@\n";
    });

    var inlineCodes = [];
    text = text.replace(/\x60([^\x60\n]+)\x60/g, function (_m, code) {
      var idx = inlineCodes.length;
      inlineCodes.push('<code class="md-code">' + code + "</code>");
      return "@@INLINECODE_" + idx + "@@";
    });

    function formatInline(segment) {
      var links = [];
      var s = segment.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (_m, label, url) {
        var idx = links.length;
        links.push('<a class="md-link" href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + "</a>");
        return "@@MDLINK_" + idx + "@@";
      });
      s = s.replace(/(https?:\/\/[^\s<]+)/g, function (url) {
        var clean = url.replace(/[.,;:!?)]+$/, "");
        var trail = url.slice(clean.length);
        return '<a class="md-link" href="' + clean + '" target="_blank" rel="noopener noreferrer">' + clean + "</a>" + trail;
      });
      s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/@@MDLINK_(\d+)@@/g, function (_m, i) { return links[Number(i)] || ""; });
      return s;
    }

    var lines = text.split("\n");
    var out = [];
    var listType = null;
    function closeList() {
      if (listType) {
        out.push(listType === "ul" ? "</ul>" : "</ol>");
        listType = null;
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var trimmed = lines[i].trim();
      if (!trimmed) { closeList(); continue; }
      var cb = trimmed.match(/^@@CODEBLOCK_(\d+)@@$/);
      if (cb) { closeList(); out.push(codeBlocks[Number(cb[1])] || ""); continue; }
      var h = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (h) {
        closeList();
        var lvl = h[1].length;
        var tag = lvl + 2;
        out.push("<h" + tag + ' class="md-h md-h' + lvl + '">' + formatInline(h[2]) + "</h" + tag + ">");
        continue;
      }
      var ul = trimmed.match(/^[-*]\s+(.+)$/);
      if (ul) {
        if (listType !== "ul") { closeList(); out.push('<ul class="md-list">'); listType = "ul"; }
        out.push("<li>" + formatInline(ul[1]) + "</li>");
        continue;
      }
      var ol = trimmed.match(/^\d+\.\s+(.+)$/);
      if (ol) {
        if (listType !== "ol") { closeList(); out.push('<ol class="md-list">'); listType = "ol"; }
        out.push("<li>" + formatInline(ol[1]) + "</li>");
        continue;
      }
      closeList();
      out.push('<p class="md-p">' + formatInline(trimmed) + "</p>");
    }
    closeList();

    var html = out.join("");
    html = html.replace(/@@INLINECODE_(\d+)@@/g, function (_m, i) { return inlineCodes[Number(i)] || ""; });
    html = html.replace(/@@CODEBLOCK_(\d+)@@/g, function (_m, i) { return codeBlocks[Number(i)] || ""; });
    return html;
  }

  function isLongMessage(content) {
    var str = String(content || "");
    return str.split("\n").length > 6 || str.length > 360;
  }

  function formatTime(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    } catch (_e) { return ""; }
  }

  function formatDateTime(iso) {
    if (!iso) return "-";
    try {
      return new Date(iso).toLocaleString(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
    } catch (_e) { return iso; }
  }

  function isAgentIdle(agent) {
    if (!agent || !agent.last_seen) return true;
    return (Date.now() - new Date(agent.last_seen).getTime()) >= 15 * 60 * 1000;
  }

  function statusLabel(status) {
    return t("status_" + status);
  }

  function seedDiffBaseline(snap) {
    prevTasksById.clear();
    prevMsgMaxId = 0;
    prevAllDone = false;
    prevBoardId = snap && snap.board ? snap.board.id : null;
    if (!snap) return;
    var tasks = snap.tasks || [];
    for (var i = 0; i < tasks.length; i++) {
      prevTasksById.set(tasks[i].id, { status: tasks[i].status, assignee: tasks[i].assignee || "" });
    }
    prevAllDone = tasks.length > 0 && tasks.every(function (tk) { return tk.status === "done"; });
    var msgs = snap.messages || [];
    for (var j = 0; j < msgs.length; j++) {
      if (msgs[j].id > prevMsgMaxId) prevMsgMaxId = msgs[j].id;
    }
  }

  function emitSwarmSync() {
    emitPlay({
      kind: "swarm_sync",
      agents: currentSnap && Array.isArray(currentSnap.agents) ? currentSnap.agents : [],
      tasks: currentSnap && Array.isArray(currentSnap.tasks) ? currentSnap.tasks : [],
      activeAgent: activeAgent
    });
  }

  function normalizeRecipientHandle(name) {
    var s = String(name || "").trim();
    if (!s) return "";
    return s.charAt(0) === "@" ? s : "@" + s;
  }

  function resolveAgentComboStatus(agent, tasks) {
    var rawName = String(agent && agent.name ? agent.name : "").trim();
    var handle = normalizeRecipientHandle(rawName).toLowerCase();
    var bestRank = 0;
    var bestUpdated = -1;
    var bestTask = null;
    for (var i = 0; i < tasks.length; i++) {
      var tk = tasks[i];
      var assignee = String(tk && tk.assignee ? tk.assignee : "").trim();
      if (!assignee) continue;
      if (assignee !== rawName && normalizeRecipientHandle(assignee).toLowerCase() !== handle) continue;
      var rank = 0;
      if (tk.status === "blocked") rank = 4;
      else if (tk.status === "in_progress") rank = 3;
      else if (tk.status === "claimed") rank = 2;
      else if (tk.status === "review") rank = 1;
      if (!rank) continue;
      var updated = Date.parse(tk.updated_at || "") || 0;
      if (rank > bestRank || (rank === bestRank && updated > bestUpdated)) {
        bestRank = rank;
        bestUpdated = updated;
        bestTask = tk;
      }
    }
    if (!bestTask) {
      return { state: "resting", text: t("bee_resting") };
    }
    if (bestTask.status === "blocked") {
      return { state: "blocked", text: t("bee_blocked", { id: bestTask.id }) };
    }
    if (bestTask.status === "review") {
      return { state: "review", text: t("bee_reviewing", { id: bestTask.id }) };
    }
    return { state: "working", text: t("bee_working", { id: bestTask.id }) };
  }

  function buildRecipientOptions() {
    var opts = [
      { value: "@all", role: t("combo_all_role"), status: t("combo_all_status"), blocked: false },
      { value: "@human", role: t("combo_human_role"), status: t("combo_human_status"), blocked: false }
    ];
    var agents = currentSnap && Array.isArray(currentSnap.agents) ? currentSnap.agents : [];
    var tasks = currentSnap && Array.isArray(currentSnap.tasks) ? currentSnap.tasks : [];
    var seen = Object.create(null);
    seen["@all"] = true;
    seen["@human"] = true;
    for (var i = 0; i < agents.length; i++) {
      var a = agents[i];
      var handle = normalizeRecipientHandle(a.name);
      if (!handle) continue;
      var key = handle.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      var st = resolveAgentComboStatus(a, tasks);
      opts.push({
        value: handle,
        role: a.role || "worker",
        status: st.text,
        blocked: st.state === "blocked"
      });
    }
    return opts;
  }

  function filterRecipientOptions(allOpts, rawQuery, filtering) {
    if (!filtering) return allOpts;
    var q = String(rawQuery || "").trim().toLowerCase();
    if (!q || q === "@") return allOpts;
    var qPlain = q.charAt(0) === "@" ? q.slice(1) : q;
    var prefixHits = [];
    var otherHits = [];
    for (var i = 0; i < allOpts.length; i++) {
      var opt = allOpts[i];
      var valLower = opt.value.toLowerCase();
      var valPlain = valLower.charAt(0) === "@" ? valLower.slice(1) : valLower;
      var roleLower = String(opt.role || "").toLowerCase();
      var statusLower = String(opt.status || "").toLowerCase();
      if (valLower.indexOf(q) === 0 || (qPlain && valPlain.indexOf(qPlain) === 0)) {
        prefixHits.push(opt);
      } else if (
        valLower.indexOf(q) !== -1 ||
        (qPlain && (valPlain.indexOf(qPlain) !== -1 || roleLower.indexOf(qPlain) !== -1 || statusLower.indexOf(qPlain) !== -1))
      ) {
        otherHits.push(opt);
      }
    }
    return prefixHits.concat(otherHits);
  }

  function syncComboActiveDescendant(toEl) {
    if (!toEl) return;
    if (comboOpen && comboActiveIndex >= 0 && comboActiveIndex < comboVisibleOptions.length) {
      toEl.setAttribute("aria-activedescendant", "msgToOpt-" + comboActiveIndex);
    } else if (typeof toEl.removeAttribute === "function") {
      toEl.removeAttribute("aria-activedescendant");
    }
  }

  function renderComboOptions() {
    var toEl = $("msgTo");
    var listbox = $("msgToListbox");
    if (!toEl || !listbox) return;
    var allOpts = buildRecipientOptions();
    var filtered = filterRecipientOptions(allOpts, toEl.value, comboFiltering);
    comboVisibleOptions = filtered;

    var currentVal = String(toEl.value || "").trim().toLowerCase();
    if (!filtered.length) {
      comboActiveIndex = -1;
    } else if (comboActiveIndex < 0 || comboActiveIndex >= filtered.length) {
      var matchedIdx = -1;
      if (!comboFiltering) {
        for (var m = 0; m < filtered.length; m++) {
          if (filtered[m].value.toLowerCase() === currentVal) { matchedIdx = m; break; }
        }
      }
      comboActiveIndex = matchedIdx >= 0 ? matchedIdx : 0;
    }

    if (!filtered.length) {
      listbox.innerHTML = '<div class="combo-empty">' + esc(t("combo_no_matches")) + "</div>";
      syncComboActiveDescendant(toEl);
      return;
    }

    listbox.innerHTML = filtered.map(function (opt, idx) {
      var selected = opt.value.toLowerCase() === currentVal;
      var active = comboOpen && idx === comboActiveIndex;
      return '<div id="msgToOpt-' + idx + '" class="combo-option' + (active ? " active" : "") + '" role="option" data-combo-index="' + idx + '" data-combo-value="' + esc(opt.value) + '" aria-selected="' + (selected ? "true" : "false") + '">' +
        '<div class="combo-opt-top">' +
          '<span class="combo-opt-name">' + esc(opt.value) + "</span>" +
          '<span class="combo-opt-role">' + esc(opt.role) + "</span>" +
        "</div>" +
        '<div class="combo-opt-status' + (opt.blocked ? " blocked" : "") + '">' + esc(opt.status) + "</div>" +
      "</div>";
    }).join("");

    syncComboActiveDescendant(toEl);
    if (comboOpen && comboActiveIndex >= 0 && typeof listbox.querySelector === "function") {
      var activeNode = listbox.querySelector('[data-combo-index="' + comboActiveIndex + '"]');
      if (activeNode && typeof activeNode.scrollIntoView === "function") {
        activeNode.scrollIntoView({ block: "nearest" });
      }
    }
  }

  function openCombo(filtering) {
    var toEl = $("msgTo");
    var listbox = $("msgToListbox");
    if (!toEl || !listbox) return;
    comboOpen = true;
    comboFiltering = Boolean(filtering);
    if (!comboFiltering) comboActiveIndex = -1;
    renderComboOptions();
    listbox.hidden = false;
    toEl.setAttribute("aria-expanded", "true");
  }

  function closeCombo() {
    var toEl = $("msgTo");
    var listbox = $("msgToListbox");
    comboOpen = false;
    comboFiltering = false;
    comboActiveIndex = -1;
    if (listbox) listbox.hidden = true;
    if (toEl) {
      toEl.setAttribute("aria-expanded", "false");
      if (typeof toEl.removeAttribute === "function") toEl.removeAttribute("aria-activedescendant");
    }
  }

  function selectComboOption(value, focusText) {
    var toEl = $("msgTo");
    if (toEl) toEl.value = value;
    closeCombo();
    renderComboOptions();
    if (focusText) {
      var textEl = $("msgText");
      if (textEl && typeof textEl.focus === "function") textEl.focus();
    }
  }

  function diffSnapshot(snap) {
    var boardId = snap && snap.board ? snap.board.id : null;
    if (!snap || boardId !== prevBoardId) {
      seedDiffBaseline(snap);
      return { newTaskIds: new Set(), newMsgIds: new Set(), playEvents: [] };
    }

    var newTaskIds = new Set();
    var newMsgIds = new Set();
    var playEvents = [];
    var tasks = snap.tasks || [];
    for (var i = 0; i < tasks.length; i++) {
      var tk = tasks[i];
      var prev = prevTasksById.get(tk.id);
      if (!prev) {
        newTaskIds.add(tk.id);
      } else {
        var nowAssignee = tk.assignee || "";
        if (nowAssignee && nowAssignee !== prev.assignee) {
          playEvents.push({ kind: "task_claimed", taskId: tk.id, assignee: nowAssignee });
        }
        if (tk.status !== prev.status) {
          playEvents.push({ kind: "task_moved", taskId: tk.id, fromStatus: prev.status, toStatus: tk.status, assignee: nowAssignee });
        }
      }
    }

    var allDoneNow = tasks.length > 0 && tasks.every(function (tk) { return tk.status === "done"; });
    if (allDoneNow && !prevAllDone) {
      playEvents.push({ kind: "board_completed", boardId: boardId, taskCount: tasks.length });
    }

    var msgs = snap.messages || [];
    var latestNewMsg = null;
    for (var j = 0; j < msgs.length; j++) {
      if (msgs[j].id > prevMsgMaxId) {
        newMsgIds.add(msgs[j].id);
        latestNewMsg = msgs[j];
      }
    }
    if (latestNewMsg) {
      playEvents.push({ kind: "message_sent", from: latestNewMsg.from, to: latestNewMsg.to, taskId: latestNewMsg.task_id });
    }

    seedDiffBaseline(snap);
    return { newTaskIds: newTaskIds, newMsgIds: newMsgIds, playEvents: playEvents };
  }

  function flushPlayEvents(events) {
    for (var i = 0; i < events.length; i++) {
      emitPlay(events[i]);
    }
  }

  function renderBoardHeader() {
    var titleEl = $("boardTitle");
    var goalEl = $("boardGoal");
    var menuBoardEl = $("menuBoardId");
    if (!currentSnap || !currentSnap.board) {
      if (titleEl) titleEl.textContent = t("empty_board_title");
      if (goalEl) { goalEl.textContent = t("empty_board_body"); goalEl.hidden = false; }
      if (menuBoardEl) menuBoardEl.textContent = "-";
      return;
    }
    if (titleEl) titleEl.textContent = currentSnap.board.title;
    if (goalEl) {
      goalEl.textContent = currentSnap.board.goal || "";
      goalEl.hidden = !currentSnap.board.goal;
    }
    if (menuBoardEl) menuBoardEl.textContent = currentSnap.board.id;
  }

  function renderPerchRail(agents) {
    var rail = $("perchRail");
    var countEl = $("agentCount");
    var list = Array.isArray(agents) ? agents : [];
    if (countEl) countEl.textContent = countText("bus_agents", list.length);
    if (!rail) return;
    if (activeAgent && !list.some(function (a) { return a.name === activeAgent; })) {
      activeAgent = "";
    }
    if (!list.length) {
      rail.innerHTML = '<span class="perch-empty">' + esc(t("perch_empty")) + "</span>";
      return;
    }
    rail.innerHTML = list.map(function (a) {
      var idle = isAgentIdle(a);
      var pressed = activeAgent === a.name ? "true" : "false";
      var tip = a.name + " · " + (a.role || "worker") + " · " + formatDateTime(a.last_seen);
      return '<button type="button" class="perch-btn' + (idle ? " idle" : "") + '" data-agent-name="' + esc(a.name) + '" aria-pressed="' + pressed + '" title="' + esc(tip) + '">' +
        '<span class="perch-name">' + esc(a.name) + "</span>" +
        '<span class="perch-role">' + esc(a.role || "worker") + "</span>" +
      "</button>";
    }).join("");
  }

  function renderRoleFilters(tasks) {
    var container = $("roleFilters");
    var clearBtn = $("clearFiltersBtn");
    if (!container) return;
    var counts = Object.create(null);
    for (var i = 0; i < tasks.length; i++) {
      var r = tasks[i].role || "worker";
      counts[r] = (counts[r] || 0) + 1;
    }
    var roles = Object.keys(counts).sort();
    if (activeRole !== "all" && !counts[activeRole]) activeRole = "all";

    var html = '<button type="button" class="chip" data-role="all" aria-pressed="' + (activeRole === "all" ? "true" : "false") + '">' +
      esc(t("filter_all")) + ' <span class="chip-n">' + tasks.length + "</span></button>";
    for (var j = 0; j < roles.length; j++) {
      var role = roles[j];
      html += '<button type="button" class="chip" data-role="' + esc(role) + '" aria-pressed="' + (activeRole === role ? "true" : "false") + '">' +
        esc(role) + ' <span class="chip-n">' + counts[role] + "</span></button>";
    }
    container.innerHTML = html;

    if (clearBtn) {
      var hasFilter = Boolean(searchQuery.trim() || activeRole !== "all" || activeAgent);
      clearBtn.hidden = !hasFilter;
    }
  }

  function filterTasks(tasks) {
    var q = searchQuery.trim().toLowerCase();
    return tasks.filter(function (tk) {
      if (activeRole !== "all" && (tk.role || "worker") !== activeRole) return false;
      if (activeAgent && (tk.assignee || "") !== activeAgent) return false;
      if (!q) return true;
      var hay = [tk.id, tk.title, tk.role, tk.assignee, tk.description, tk.notes].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function measureCardRects(kanban) {
    var map = new Map();
    if (!kanban || !canMotion()) return map;
    var cards = kanban.querySelectorAll("[data-task-id]");
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].dataset.taskId;
      if (id) map.set(id, cards[i].getBoundingClientRect());
    }
    return map;
  }

  function runFlip(kanban, prevRects) {
    if (!kanban || !prevRects.size || !canMotion()) return;
    var cards = kanban.querySelectorAll("[data-task-id]");
    var moved = [];
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      var id = el.dataset.taskId;
      var before = id ? prevRects.get(id) : null;
      if (!before) continue;
      var after = el.getBoundingClientRect();
      var dx = before.left - after.left;
      var dy = before.top - after.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        moved.push({ el: el, dx: dx, dy: dy });
      }
    }
    if (!moved.length || moved.length > 40) return;
    for (var j = 0; j < moved.length; j++) {
      var m = moved[j];
      if (typeof m.el.animate === "function") {
        m.el.animate(
          [
            { transform: "translate3d(" + m.dx + "px," + m.dy + "px,0) scale(0.985)" },
            { transform: "none" }
          ],
          { duration: 260, easing: "cubic-bezier(0.22, 1.12, 0.36, 1)" }
        );
      }
    }
  }

  function renderKanban(newTaskIds) {
    var kanban = $("kanban");
    if (!kanban) return;
    renderBoardHeader();

    if (!currentSnap) {
      renderRoleFilters([]);
      renderPerchRail([]);
      kanban.innerHTML = '<div class="empty-board"><h2>' + esc(t("empty_board_title")) + "</h2><p>" + esc(t("empty_board_body")) + "</p></div>";
      emitSwarmSync();
      return;
    }

    var allTasks = currentSnap.tasks || [];
    renderRoleFilters(allTasks);
    renderPerchRail(currentSnap.agents || []);

    var prevRects = measureCardRects(kanban);
    var tasks = filterTasks(allTasks);
    var cols = [
      { key: "todo", title: t("col_todo"), match: function (s) { return s === "todo" || s === "claimed"; } },
      { key: "in_progress", title: t("col_in_progress"), match: function (s) { return s === "in_progress"; } },
      { key: "review", title: t("col_review"), match: function (s) { return s === "review"; } },
      { key: "done", title: t("col_done"), match: function (s) { return s === "done" || s === "blocked"; } }
    ];

    kanban.innerHTML = cols.map(function (c) {
      var items = tasks.filter(function (tk) { return c.match(tk.status); });
      var cardsHtml = items.length ? items.map(function (tk) {
        var summary = plainSummary(tk.description) || t("card_no_summary");
        var tags = [];
        if (tk.status === "claimed") tags.push('<span class="tag-chip claimed">' + esc(t("status_claimed")) + "</span>");
        if (tk.status === "blocked") tags.push('<span class="tag-chip blocked">' + esc(t("status_blocked")) + "</span>");
        var deps = tk.depends_on || [];
        for (var d = 0; d < deps.length; d++) {
          tags.push('<span class="tag-chip" title="' + esc(t("card_depends", { id: deps[d] })) + '">' + esc(deps[d]) + "</span>");
        }
        var artCount = (tk.artifacts || []).length;
        if (artCount > 0) {
          tags.push('<span class="tag-chip">' + esc(countText("card_artifacts", artCount)) + "</span>");
        }
        var assigneeHtml = tk.assignee
          ? '<span class="assignee">' + esc(tk.assignee) + "</span>"
          : '<span class="assignee unassigned">' + esc(t("card_unassigned")) + "</span>";
        var cls = "card" + (selectedTaskId === tk.id ? " selected" : "") + (newTaskIds && newTaskIds.has(tk.id) ? " landed" : "");

        return '<button type="button" class="' + cls + '" data-task-id="' + esc(tk.id) + '">' +
          '<div class="card-top"><span class="tid">' + esc(tk.id) + '</span><span class="role-text">' + esc(tk.role || "worker") + "</span></div>" +
          '<div class="card-title">' + esc(tk.title) + "</div>" +
          '<div class="card-summary">' + esc(summary) + "</div>" +
          '<div class="card-footer">' + assigneeHtml + (tags.length ? '<div class="card-tags">' + tags.join("") + "</div>" : "") + "</div>" +
        "</button>";
      }).join("") : '<div class="col-empty">' + esc(t("col_empty")) + "</div>";

      return '<section class="col" data-col="' + c.key + '">' +
        '<header class="col-head"><h2 class="col-title">' + esc(c.title) + '</h2><span class="col-count">' + items.length + "</span></header>" +
        '<div class="col-body">' + cardsHtml + "</div>" +
      "</section>";
    }).join("");

    runFlip(kanban, prevRects);
    emitSwarmSync();
  }

  function renderMessages(newMsgIds) {
    var msgList = $("msgList");
    var mobCount = $("mobMsgCount");
    if (!msgList) return;
    if (!currentSnap) {
      msgList.innerHTML = '<div class="col-empty">' + esc(t("bus_empty")) + "</div>";
      if (mobCount) mobCount.textContent = "0";
      return;
    }
    var msgs = currentSnap.messages || [];
    if (mobCount) mobCount.textContent = String(msgs.length);

    var wasAtBottom = msgList.scrollHeight - msgList.scrollTop - msgList.clientHeight < 60;
    msgList.innerHTML = msgs.length ? msgs.map(function (m) {
      var longMsg = isLongMessage(m.content);
      var isExpanded = expandedMsgIds.has(m.id);
      var collapsedClass = longMsg && !isExpanded ? " collapsed" : "";
      var taskChip = m.task_id
        ? '<button type="button" class="msg-task" data-open-task="' + esc(m.task_id) + '">' + esc(m.task_id) + "</button>"
        : "";
      var toggleBtn = longMsg
        ? '<button type="button" class="msg-toggle" data-toggle-msg="' + m.id + '">' + esc(isExpanded ? t("bus_collapse") : t("bus_expand")) + "</button>"
        : "";
      var msgCls = "msg" + (newMsgIds && newMsgIds.has(m.id) ? " landed" : "");

      return '<article class="' + msgCls + '" data-msg-id="' + m.id + '">' +
        '<div class="mhead">' +
          '<span class="mfrom"><strong>' + esc(m.from) + '</strong> <span aria-hidden="true">-&gt;</span> <span class="mto">' + esc(m.to) + "</span>" + taskChip + "</span>" +
          '<time class="mtime">' + esc(formatTime(m.ts)) + "</time>" +
        "</div>" +
        '<div class="mbody md-content' + collapsedClass + '">' + renderMarkdown(m.content) + "</div>" +
        toggleBtn +
      "</article>";
    }).join("") : '<div class="col-empty">' + esc(t("bus_empty")) + "</div>";

    if (wasAtBottom) msgList.scrollTop = msgList.scrollHeight;
  }

  function openDrawer(taskId) {
    selectedTaskId = taskId;
    editingNotes = false;
    renderKanban();
    renderDrawer();
    $("drawerBackdrop").classList.add("open");
    $("drawer").classList.add("open");
  }

  function closeDrawer() {
    selectedTaskId = null;
    editingNotes = false;
    $("drawerBackdrop").classList.remove("open");
    $("drawer").classList.remove("open");
    renderKanban();
  }

  function renderDrawer() {
    var head = $("drawerHead");
    var body = $("drawerBody");
    if (!selectedTaskId || !currentSnap || !head || !body) return;
    var task = (currentSnap.tasks || []).find(function (tk) { return tk.id === selectedTaskId; });
    if (!task) { closeDrawer(); return; }

    var depsHtml = (task.depends_on || []).length
      ? '<span>' + esc(t("drawer_depends")) + ": " + task.depends_on.map(function (d) {
          return '<button type="button" class="msg-task" data-open-task="' + esc(d) + '">' + esc(d) + "</button>";
        }).join(" ") + "</span>"
      : "";

    head.innerHTML =
      '<div class="drawer-head-top">' +
        '<div class="drawer-ids">' +
          '<span class="tid">' + esc(task.id) + "</span>" +
          '<span class="role-text">' + esc(task.role || "worker") + "</span>" +
          '<span class="drawer-status' + (task.status === "blocked" ? " blocked" : "") + '">' + esc(statusLabel(task.status)) + "</span>" +
        "</div>" +
        '<button type="button" class="btn sm subtle" data-drawer-action="close">' + esc(t("drawer_close")) + "</button>" +
      "</div>" +
      '<h2 class="drawer-title">' + esc(task.title) + "</h2>" +
      '<div class="drawer-meta">' +
        "<span>" + esc(task.assignee || t("card_unassigned")) + "</span>" +
        '<span aria-hidden="true">/</span>' +
        "<span>" + esc(t("drawer_updated", { time: formatDateTime(task.updated_at) })) + "</span>" +
        depsHtml +
      "</div>";

    var statusBtns = ALL_STATUSES.map(function (st) {
      var pressed = task.status === st ? "true" : "false";
      var cls = "st-btn" + (st === "blocked" ? " blocked" : "");
      return '<button type="button" class="' + cls + '" data-set-status="' + st + '" aria-pressed="' + pressed + '">' + esc(statusLabel(st)) + "</button>";
    }).join("");

    var dispatchBtn = '<button type="button" class="btn sm subtle" id="drawerDispatchBtn" data-drawer-action="dispatch"' +
      (SMTP_CONFIGURED ? "" : " disabled") + ">" + esc(t("drawer_dispatch_button")) + "</button>";
    var dispatchHint = SMTP_CONFIGURED ? "" : '<p class="drawer-hint">' + esc(t("drawer_smtp_disabled_hint")) + "</p>";

    var notesHtml = editingNotes
      ? '<textarea id="notesEditor" class="textarea" rows="5" placeholder="' + esc(t("drawer_notes_placeholder")) + '">' + esc(task.notes || "") + "</textarea>" +
        '<div class="row-end">' +
          '<button type="button" class="btn sm" data-drawer-action="cancel-notes">' + esc(t("drawer_cancel")) + "</button>" +
          '<button type="button" class="btn sm primary" data-drawer-action="save-notes">' + esc(t("drawer_save")) + "</button>" +
        "</div>"
      : (task.notes
        ? '<div class="md-content">' + renderMarkdown(task.notes) + "</div>"
        : '<p class="drawer-empty">' + esc(t("drawer_notes_empty")) + "</p>");

    var arts = task.artifacts || [];
    var artsHtml = arts.length
      ? '<div class="artifact-list">' + arts.map(function (a, idx) {
          var isUrl = /^https?:\/\//i.test(a);
          return '<div class="artifact-item">' +
            '<span class="artifact-text" title="' + esc(a) + '">' + esc(a) + "</span>" +
            '<div class="artifact-acts">' +
              '<button type="button" class="btn sm subtle" data-copy-artifact="' + idx + '">' + esc(t("drawer_copy")) + "</button>" +
              (isUrl ? '<a class="btn sm subtle" href="' + esc(a) + '" target="_blank" rel="noopener noreferrer">' + esc(t("drawer_open_link")) + "</a>" : "") +
            "</div>" +
          "</div>";
        }).join("") + "</div>"
      : '<p class="drawer-empty">' + esc(t("drawer_artifacts_empty")) + "</p>";

    var relMsgs = (currentSnap.messages || []).filter(function (m) {
      return m.task_id === task.id || String(m.content || "").indexOf(task.id) !== -1;
    });
    var relHtml = relMsgs.length
      ? relMsgs.map(function (m) {
          return '<article class="msg"><div class="mhead"><span class="mfrom"><strong>' + esc(m.from) + '</strong> -&gt; <span class="mto">' + esc(m.to) + '</span></span><time class="mtime">' + esc(formatTime(m.ts)) + '</time></div><div class="mbody md-content">' + renderMarkdown(m.content) + "</div></article>";
        }).join("")
      : '<p class="drawer-empty">' + esc(t("drawer_messages_empty")) + "</p>";

    body.innerHTML =
      '<section class="drawer-section">' +
        '<div class="sec-head"><span>' + esc(t("drawer_status_section")) + "</span>" + dispatchBtn + "</div>" +
        '<div class="status-grid">' + statusBtns + "</div>" +
        dispatchHint +
      "</section>" +
      '<section class="drawer-section">' +
        '<div class="sec-head"><span>' + esc(t("drawer_assignee_section")) + "</span></div>" +
        '<form class="assignee-row" id="drawerAssigneeForm">' +
          '<input class="input" id="drawerAssigneeInput" value="' + esc(task.assignee || "") + '" placeholder="' + esc(t("drawer_assignee_placeholder")) + '" aria-label="' + esc(t("drawer_assignee_section")) + '">' +
          '<button type="submit" class="btn sm subtle">' + esc(t("drawer_save_assignee")) + "</button>" +
          '<button type="button" class="btn sm" data-drawer-action="claim-self">' + esc(t("drawer_claim_self")) + "</button>" +
        "</form>" +
      "</section>" +
      '<section class="drawer-section">' +
        '<div class="sec-head"><span>' + esc(t("drawer_description_section")) + "</span></div>" +
        (task.description ? '<div class="md-content">' + renderMarkdown(task.description) + "</div>" : '<p class="drawer-empty">' + esc(t("drawer_description_empty")) + "</p>") +
      "</section>" +
      '<section class="drawer-section">' +
        '<div class="sec-head"><span>' + esc(t("drawer_notes_section")) + "</span>" +
        (!editingNotes ? '<button type="button" class="btn sm subtle" data-drawer-action="edit-notes">' + esc(t("drawer_edit")) + "</button>" : "") +
        "</div>" +
        notesHtml +
      "</section>" +
      '<section class="drawer-section">' +
        '<div class="sec-head"><span>' + esc(t("drawer_artifacts_section", { n: arts.length })) + "</span></div>" +
        artsHtml +
      "</section>" +
      '<section class="drawer-section">' +
        '<div class="sec-head"><span>' + esc(t("drawer_messages_section", { n: relMsgs.length })) + "</span></div>" +
        relHtml +
      "</section>";
  }

  async function copyText(val) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(val);
        showToast(t("toast_copied"));
        return;
      }
    } catch (_e) {}
    try {
      var ta = document.createElement("textarea");
      ta.className = "sr-only";
      ta.value = val;
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      ta.remove();
      showToast(ok ? t("toast_copied") : t("toast_copy_failed"));
    } catch (_e2) {
      showToast(t("toast_copy_failed"));
    }
  }

  async function patchTask(taskId, payload, successMsg) {
    try {
      await api("/api/tasks/" + encodeURIComponent(taskId), {
        method: "PATCH",
        body: JSON.stringify(payload)
      });
      if (successMsg) showToast(successMsg);
      await loadBoards(currentBoardId);
    } catch (err) {
      showToast(t("toast_action_failed", { reason: err.message }));
    }
  }

  async function redispatchTask(taskId) {
    var btn = $("drawerDispatchBtn");
    if (btn) { btn.disabled = true; btn.textContent = t("drawer_dispatching"); }
    try {
      await api("/api/tasks/" + encodeURIComponent(taskId) + "/dispatch", { method: "POST" });
      showToast(t("toast_task_redispatched", { id: taskId }));
      await loadBoards(currentBoardId);
    } catch (err) {
      showToast(t("toast_action_failed", { reason: err.message }));
      if (btn && SMTP_CONFIGURED) { btn.disabled = false; btn.textContent = t("drawer_dispatch_button"); }
    }
  }

  async function loadBoards(selectId) {
    var res = await api("/api/boards");
    boards = res.boards || [];
    var sel = $("boardSelect");
    if (sel) {
      sel.innerHTML = boards.length
        ? boards.map(function (b) {
            return '<option value="' + esc(b.id) + '">' + esc(b.title) + " (" + b.counts.done + "/" + b.task_count + ")</option>";
          }).join("")
        : '<option value="">' + esc(t("board_none_option")) + "</option>";
    }
    if (selectId && boards.some(function (b) { return b.id === selectId; })) {
      currentBoardId = selectId;
    } else if (!currentBoardId || !boards.some(function (b) { return b.id === currentBoardId; })) {
      currentBoardId = boards[0] ? boards[0].id : null;
    }
    if (sel && currentBoardId) sel.value = currentBoardId;
    await loadSnapshot();
  }

  async function loadSnapshot() {
    if (!currentBoardId) {
      currentSnap = null;
      seedDiffBaseline(null);
      renderKanban();
      renderMessages();
      renderComboOptions();
      return;
    }
    currentSnap = await api("/api/boards/" + encodeURIComponent(currentBoardId));
    var diff = diffSnapshot(currentSnap);
    renderKanban(diff.newTaskIds);
    renderMessages(diff.newMsgIds);
    renderComboOptions();
    if (selectedTaskId && !editingNotes) renderDrawer();
    flushPlayEvents(diff.playEvents);
  }

  function setMobileTab(tab) {
    mobileTab = tab;
    document.body.dataset.mobileTab = tab;
    var tabs = document.querySelectorAll(".mob-tab");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].setAttribute("aria-selected", String(tabs[i].dataset.tab === tab));
    }
  }

  function activeTheme() {
    return root.dataset.theme || (darkScheme.matches ? "dark" : "light");
  }

  function updateThemeButton() {
    var btn = $("themeToggleBtn");
    if (!btn) return;
    var isDark = activeTheme() === "dark";
    btn.setAttribute("aria-pressed", String(isDark));
    btn.textContent = isDark ? t("theme_to_light") : t("theme_to_dark");
    var form = btn.closest("form");
    var hidden = form ? form.querySelector('input[name="theme"]') : null;
    if (hidden) hidden.value = isDark ? "light" : "dark";
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    var wall = WALL_COLORS[isDark ? "dark" : "light"];
    for (var i = 0; i < metas.length; i++) metas[i].content = wall;
  }

  function syncMotionButton() {
    var btn = $("motionToggleBtn");
    if (!btn) return;
    var paused = root.dataset.motion === "paused";
    btn.setAttribute("aria-pressed", String(paused));
    btn.textContent = paused ? t("menu_motion_resume") : t("menu_motion_pause");
  }

  try {
    if (localStorage.getItem("swarm_motion") === "paused") {
      root.dataset.motion = "paused";
    }
  } catch (_e) {}
  syncMotionButton();
  updateThemeButton();
  darkScheme.addEventListener("change", updateThemeButton);

  var boardSel = $("boardSelect");
  if (boardSel) {
    boardSel.addEventListener("change", function (e) {
      currentBoardId = e.target.value || null;
      activeRole = "all";
      activeAgent = "";
      closeDrawer();
      loadSnapshot().catch(function (err) { showToast(t("toast_action_failed", { reason: err.message })); });
    });
  }

  var searchEl = $("searchInput");
  if (searchEl) {
    searchEl.addEventListener("input", function (e) {
      searchQuery = e.target.value || "";
      renderKanban();
    });
  }

  var clearBtn = $("clearFiltersBtn");
  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      searchQuery = "";
      activeRole = "all";
      activeAgent = "";
      if (searchEl) searchEl.value = "";
      renderKanban();
    });
  }

  var roleWrap = $("roleFilters");
  if (roleWrap) {
    roleWrap.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-role]");
      if (!btn) return;
      activeRole = btn.dataset.role || "all";
      renderKanban();
    });
  }

  var perchWrap = $("perchRail");
  if (perchWrap) {
    perchWrap.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-agent-name]");
      if (!btn) return;
      var name = btn.dataset.agentName || "";
      activeAgent = activeAgent === name ? "" : name;
      renderKanban();
    });
  }

  document.addEventListener("swarm:bee-filter", function (ev) {
    var detail = ev && ev.detail;
    var name = "";
    if (detail) {
      if (typeof detail.agentName === "string") name = detail.agentName;
      else if (typeof detail.agent === "string") name = detail.agent;
      else if (typeof detail.assignee === "string") name = detail.assignee;
      else if (typeof detail.name === "string") name = detail.name;
    }
    if (!name) return;
    activeAgent = activeAgent === name ? "" : name;
    renderKanban();
  });

  var kanbanEl = $("kanban");
  if (kanbanEl) {
    kanbanEl.addEventListener("click", function (e) {
      var card = e.target.closest("[data-task-id]");
      if (!card) return;
      openDrawer(card.dataset.taskId);
    });
  }

  var msgListEl = $("msgList");
  if (msgListEl) {
    msgListEl.addEventListener("click", function (e) {
      var taskBtn = e.target.closest("[data-open-task]");
      if (taskBtn) { openDrawer(taskBtn.dataset.openTask); return; }
      var toggleBtn = e.target.closest("[data-toggle-msg]");
      if (toggleBtn) {
        var id = Number(toggleBtn.dataset.toggleMsg);
        if (expandedMsgIds.has(id)) expandedMsgIds.delete(id);
        else expandedMsgIds.add(id);
        renderMessages();
      }
    });
  }

  var drawerEl = $("drawer");
  if (drawerEl) {
    drawerEl.addEventListener("click", function (e) {
      var openTaskBtn = e.target.closest("[data-open-task]");
      if (openTaskBtn) { openDrawer(openTaskBtn.dataset.openTask); return; }

      var statusBtn = e.target.closest("[data-set-status]");
      if (statusBtn && selectedTaskId) {
        var nextStatus = statusBtn.dataset.setStatus;
        patchTask(selectedTaskId, { status: nextStatus }, t("toast_status_updated", { status: statusLabel(nextStatus) }));
        return;
      }

      var copyArtBtn = e.target.closest("[data-copy-artifact]");
      if (copyArtBtn && selectedTaskId && currentSnap) {
        var idx = Number(copyArtBtn.dataset.copyArtifact);
        var tk = (currentSnap.tasks || []).find(function (item) { return item.id === selectedTaskId; });
        if (tk && tk.artifacts && tk.artifacts[idx]) copyText(tk.artifacts[idx]);
        return;
      }

      var actBtn = e.target.closest("[data-drawer-action]");
      if (!actBtn) return;
      var action = actBtn.dataset.drawerAction;
      if (action === "close") { closeDrawer(); }
      else if (action === "dispatch" && selectedTaskId) { redispatchTask(selectedTaskId); }
      else if (action === "claim-self" && selectedTaskId) {
        patchTask(selectedTaskId, { assignee: "@human", status: "in_progress" }, t("toast_assignee_updated"));
      }
      else if (action === "edit-notes") {
        editingNotes = true;
        renderDrawer();
        var ed = $("notesEditor");
        if (ed) ed.focus();
      }
      else if (action === "cancel-notes") {
        editingNotes = false;
        renderDrawer();
      }
      else if (action === "save-notes" && selectedTaskId) {
        var editor = $("notesEditor");
        if (editor) {
          editingNotes = false;
          patchTask(selectedTaskId, { notes: editor.value }, t("toast_notes_saved"));
        }
      }
    });

    drawerEl.addEventListener("submit", function (e) {
      if (e.target && e.target.id === "drawerAssigneeForm" && selectedTaskId) {
        e.preventDefault();
        var input = $("drawerAssigneeInput");
        var assignee = input ? input.value.trim() : "";
        patchTask(selectedTaskId, { assignee: assignee || null }, t("toast_assignee_updated"));
      }
    });
  }

  var backdrop = $("drawerBackdrop");
  if (backdrop) backdrop.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (comboOpen) { closeCombo(); return; }
      if (selectedTaskId) closeDrawer();
    }
  });

  var mobileTabsEl = $("mobileTabs");
  if (mobileTabsEl) {
    mobileTabsEl.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-tab]");
      if (btn) setMobileTab(btn.dataset.tab || "board");
    });
  }

  var newBoardBtn = $("newBoardBtn");
  var boardDlg = $("boardDlg");
  if (newBoardBtn && boardDlg) {
    newBoardBtn.addEventListener("click", function () { boardDlg.showModal(); });
  }
  var boardCancelBtn = $("boardCancelBtn");
  if (boardCancelBtn && boardDlg) {
    boardCancelBtn.addEventListener("click", function () { boardDlg.close(); });
  }
  var boardForm = $("boardForm");
  if (boardForm && boardDlg) {
    boardForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var titleEl = $("bTitle");
      var goalEl = $("bGoal");
      try {
        var b = await api("/api/boards", {
          method: "POST",
          body: JSON.stringify({ title: titleEl.value, goal: goalEl.value })
        });
        titleEl.value = "";
        goalEl.value = "";
        boardDlg.close();
        await loadBoards(b.id);
        showToast(t("toast_board_created", { id: b.id }));
      } catch (err) {
        showToast(t("toast_action_failed", { reason: err.message }));
      }
    });
  }

  var newTaskBtn = $("newTaskBtn");
  var dispatchDlg = $("dispatchDlg");
  if (newTaskBtn && dispatchDlg) {
    newTaskBtn.addEventListener("click", function () {
      if (!currentBoardId) { showToast(t("toast_create_board_first")); return; }
      dispatchDlg.showModal();
    });
  }
  var dispatchCancelBtn = $("dispatchCancelBtn");
  if (dispatchCancelBtn && dispatchDlg) {
    dispatchCancelBtn.addEventListener("click", function () { dispatchDlg.close(); });
  }
  var dispatchForm = $("dispatchForm");
  if (dispatchForm && dispatchDlg) {
    dispatchForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!currentBoardId) return;
      var titleEl = $("tTitle");
      var roleEl = $("tRole");
      var descEl = $("tDesc");
      var mailEl = $("tSendMail");
      try {
        var res = await api("/api/boards/" + encodeURIComponent(currentBoardId) + "/dispatch", {
          method: "POST",
          body: JSON.stringify({
            title: titleEl.value,
            role: roleEl.value || "lead",
            description: descEl.value,
            send_email: Boolean(mailEl && mailEl.checked && SMTP_CONFIGURED)
          })
        });
        titleEl.value = "";
        descEl.value = "";
        dispatchDlg.close();
        await loadBoards(currentBoardId);
        showToast(res.email_sent ? t("toast_task_dispatched") : t("toast_task_created"));
      } catch (err) {
        showToast(t("toast_action_failed", { reason: err.message }));
      }
    });
  }

  var msgToInput = $("msgTo");
  var msgToListbox = $("msgToListbox");
  if (msgToInput && msgToListbox) {
    msgToInput.addEventListener("focus", function () { openCombo(false); });
    msgToInput.addEventListener("click", function () { openCombo(false); });
    msgToInput.addEventListener("input", function () {
      comboActiveIndex = 0;
      openCombo(true);
    });
    msgToInput.addEventListener("keydown", function (e) {
      var key = e && e.key;
      if (key === "ArrowDown") {
        if (typeof e.preventDefault === "function") e.preventDefault();
        if (!comboOpen) {
          openCombo(false);
        } else if (comboVisibleOptions.length) {
          comboActiveIndex = (comboActiveIndex + 1) % comboVisibleOptions.length;
          renderComboOptions();
        }
      } else if (key === "ArrowUp") {
        if (typeof e.preventDefault === "function") e.preventDefault();
        if (!comboOpen) {
          openCombo(false);
        } else if (comboVisibleOptions.length) {
          comboActiveIndex = comboActiveIndex <= 0 ? comboVisibleOptions.length - 1 : comboActiveIndex - 1;
          renderComboOptions();
        }
      } else if (key === "Enter") {
        if (comboOpen && comboActiveIndex >= 0 && comboVisibleOptions[comboActiveIndex]) {
          if (typeof e.preventDefault === "function") e.preventDefault();
          selectComboOption(comboVisibleOptions[comboActiveIndex].value, false);
        }
      } else if (key === "Tab") {
        if (comboOpen && comboActiveIndex >= 0 && comboVisibleOptions[comboActiveIndex]) {
          selectComboOption(comboVisibleOptions[comboActiveIndex].value, false);
        } else if (comboOpen) {
          closeCombo();
        }
      } else if (key === "Escape") {
        if (comboOpen) {
          if (typeof e.preventDefault === "function") e.preventDefault();
          if (typeof e.stopPropagation === "function") e.stopPropagation();
          closeCombo();
        }
      }
    });

    function handleOptionPick(e, isMouseDown) {
      var target = e && e.target;
      var opt = target && typeof target.closest === "function" ? target.closest('[role="option"]') : null;
      if (!opt) return;
      if (isMouseDown && typeof e.preventDefault === "function") e.preventDefault();
      var val = opt.dataset && opt.dataset.comboValue
        ? opt.dataset.comboValue
        : (typeof opt.getAttribute === "function" ? opt.getAttribute("data-combo-value") : "");
      if (val) selectComboOption(val, true);
    }

    msgToListbox.addEventListener("mousedown", function (e) { handleOptionPick(e, true); });
    msgToListbox.addEventListener("click", function (e) { handleOptionPick(e, false); });

    function handleOutsideCombo(e) {
      if (!comboOpen) return;
      var comboEl = $("msgToCombo");
      if (!comboEl) { closeCombo(); return; }
      var target = e && e.target;
      if (target && typeof comboEl.contains === "function" && comboEl.contains(target)) return;
      closeCombo();
    }
    document.addEventListener("pointerdown", handleOutsideCombo);
    document.addEventListener("mousedown", handleOutsideCombo);
  }

  var msgForm = $("msgForm");
  if (msgForm) {
    msgForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      closeCombo();
      if (!currentBoardId) return;
      var toEl = $("msgTo");
      var textEl = $("msgText");
      var content = textEl.value.trim();
      if (!content) return;
      try {
        await api("/api/boards/" + encodeURIComponent(currentBoardId) + "/messages", {
          method: "POST",
          body: JSON.stringify({ from: "@human", to: (toEl.value || "@all").trim(), content: content })
        });
        textEl.value = "";
        await loadSnapshot();
      } catch (err) {
        showToast(t("toast_action_failed", { reason: err.message }));
      }
    });
  }

  var themeForm = document.querySelector("[data-theme-form]");
  if (themeForm) {
    themeForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = $("themeToggleBtn");
      var rect = btn ? btn.getBoundingClientRect() : { left: window.innerWidth - 40, top: 24, width: 0, height: 0 };
      var next = activeTheme() === "dark" ? "light" : "dark";
      var apply = function () {
        root.dataset.theme = next;
        updateThemeButton();
      };
      emitPlay({
        kind: "theme_toggle",
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5,
        theme: next,
        apply: apply
      });
      fetch("/prefs", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
        body: JSON.stringify({ theme: next })
      }).catch(function () {});
    });
  }

  var motionToggleBtn = $("motionToggleBtn");
  if (motionToggleBtn) {
    motionToggleBtn.addEventListener("click", function () {
      var nextPaused = root.dataset.motion !== "paused";
      if (nextPaused) root.dataset.motion = "paused";
      else delete root.dataset.motion;
      try { localStorage.setItem("swarm_motion", nextPaused ? "paused" : "on"); } catch (_e) {}
      syncMotionButton();
    });
  }

  var copyMcpBtn = $("copyMcpBtn");
  if (copyMcpBtn) {
    copyMcpBtn.addEventListener("click", function () {
      var ep = $("menuMcpEndpoint");
      if (ep && ep.textContent) copyText(ep.textContent.trim());
    });
  }

  function connectSse() {
    if (typeof EventSource !== "function") return;
    var notice = $("connNotice");
    var es = new EventSource("/api/events");
    es.onopen = function () {
      if (notice) notice.hidden = true;
    };
    es.onerror = function () {
      if (notice) notice.hidden = false;
    };
    es.onmessage = function () {
      loadBoards(currentBoardId).catch(function () {});
    };
  }

  seedDiffBaseline(currentSnap);
  setMobileTab("board");
  renderKanban();
  renderMessages();
  renderComboOptions();
  connectSse();
})();
`;
