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
  function safeMatchMedia(query, fallbackMatches) {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      try { return window.matchMedia(query); } catch (_e) {}
    }
    return { matches: Boolean(fallbackMatches), addEventListener: null };
  }
  var reducedMotion = safeMatchMedia("(prefers-reduced-motion: reduce)", false);
  var darkScheme = safeMatchMedia("(prefers-color-scheme: dark)", false);
  var wideScreen = safeMatchMedia("(min-width: 900px)", (typeof window !== "undefined" ? (window.innerWidth || 1200) : 1200) >= 900);

  var WALL_COLORS = { light: "#ece6d9", dark: "#1d242e" };
  var ALL_STATUSES = ["todo", "claimed", "in_progress", "review", "done", "blocked"];
  var BEE_STATE_RULES = [
    { status: "blocked", state: "blocked" },
    { status: "in_progress", state: "working" },
    { status: "claimed", state: "claimed" },
    { status: "review", state: "review" }
  ];
  var STATUS_WORDS = {
    claimed: "w_claimed",
    in_progress: "w_working",
    review: "w_review",
    done: "w_done"
  };
  var LANES = [
    { key: "todo", titleKey: "col_todo", match: function (s) { return s === "todo" || s === "claimed"; } },
    { key: "in_progress", titleKey: "col_in_progress", match: function (s) { return s === "in_progress"; } },
    { key: "review", titleKey: "col_review", match: function (s) { return s === "review"; } },
    { key: "done", titleKey: "col_done", match: function (s) { return s === "done" || s === "blocked"; } }
  ];
  var CHEVRON_SVG = '<svg class="chev" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5"/></svg>';

  var FALLBACK_BEE_SVG =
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
  var FALLBACK_HIVE_SVG =
    '<svg class="hive" viewBox="0 0 28 24" aria-hidden="true" focusable="false">' +
    '<path d="M7 2h6l3 5-3 5H7L4 7z"/><path d="M17 7h6l3 5-3 5h-6l-3-5z"/><path d="M7 12h6l3 5-3 5H7l-3-5z"/></svg>';
  var FALLBACK_HUMAN_SVG =
    '<svg class="human" viewBox="0 0 28 24" aria-hidden="true" focusable="false">' +
    '<circle cx="14" cy="7.5" r="4.5"/><path d="M5 22c0-5.5 4-9 9-9s9 3.5 9 9z"/></svg>';

  function $(id) { return document.getElementById(id); }

  function readTemplateSvg(selector, fallback) {
    var host = $("swarm-play-templates");
    if (!host || !host.content || typeof host.content.querySelector !== "function") return fallback;
    var node = host.content.querySelector(selector);
    if (!node) return fallback;
    if (typeof node.outerHTML === "string" && node.outerHTML.indexOf("<svg") !== -1) {
      return node.outerHTML;
    }
    if (typeof node.innerHTML === "string" && node.innerHTML.indexOf("<svg") !== -1) {
      return node.innerHTML;
    }
    return fallback;
  }

  var BEE_SVG = readTemplateSvg(".bee .bee-svg", readTemplateSvg(".bee svg", FALLBACK_BEE_SVG));
  var HIVE_SVG = readTemplateSvg(".hive", FALLBACK_HIVE_SVG);
  var HUMAN_SVG = readTemplateSvg(".human", FALLBACK_HUMAN_SVG);

  var boards = Array.isArray(initial.boards) ? initial.boards : [];
  var currentSnap = initial.snapshot || null;
  var currentBoardId = currentSnap && currentSnap.board ? currentSnap.board.id : (boards[0] ? boards[0].id : null);
  var selectedTaskId = null;
  var lastDrawerFocus = null;
  var drawerHideTimer = 0;
  var searchQuery = "";
  var activeRole = "all";
  var activeAgent = "";
  var closedLanes = { done: true };
  var cabinetOpen = false;
  var editingNotes = false;
  var expandedMsgIds = new Set();
  var lastRenderedMsgBoardId = null;
  var lastStatuses = null;
  var prevBoardId = currentBoardId;
  var prevTasksById = new Map();
  var prevMsgMaxId = 0;
  var prevAllDone = false;
  var syncedAt = Date.now();
  var reconnecting = false;
  var pollTimer = 0;
  var pendingRender = false;
  var pendingIncludeMessages = false;
  var toastTimer = 0;
  var comboOpen = false;
  var comboFiltering = false;
  var comboQuery = "";
  var comboActiveIndex = -1;
  var comboVisibleOptions = [];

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

  function hasDomApi(el) {
    return Boolean(el && typeof document.createElement === "function" && typeof el.appendChild === "function");
  }

  function closestOf(target, selector) {
    if (!target || typeof target.closest !== "function") return null;
    return target.closest(selector);
  }

  function queryAll(from, selector) {
    var scope = from || document;
    if (!scope || typeof scope.querySelectorAll !== "function") return [];
    return Array.prototype.slice.call(scope.querySelectorAll(selector));
  }

  function nextFrame(fn) {
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      return window.requestAnimationFrame(fn);
    }
    if (typeof requestAnimationFrame === "function") return requestAnimationFrame(fn);
    return setTimeout(fn, 0);
  }

  function toggleClass(el, cls, on) {
    if (!el || !el.classList) return;
    if (typeof el.classList.toggle === "function") {
      el.classList.toggle(cls, Boolean(on));
    } else if (on) {
      el.classList.add(cls);
    } else {
      el.classList.remove(cls);
    }
  }

  function removeEl(node) {
    if (!node) return;
    if (typeof node.remove === "function") node.remove();
    else if (node.parentNode && typeof node.parentNode.removeChild === "function") {
      node.parentNode.removeChild(node);
    }
  }

  function emitPlay(detail) {
    if (typeof document.dispatchEvent !== "function") return;
    var Ev = typeof CustomEvent === "function"
      ? CustomEvent
      : (typeof window !== "undefined" && typeof window.CustomEvent === "function" ? window.CustomEvent : null);
    if (Ev) document.dispatchEvent(new Ev("swarm:play", { detail: detail }));
    else document.dispatchEvent({ type: "swarm:play", detail: detail });
  }

  function canMotion() {
    var paused = Boolean(root && root.dataset && (root.dataset.motion === "paused" || root.dataset.motion === "reduced"));
    return !reducedMotion.matches && !paused && !document.hidden;
  }

  function isDragging() {
    return Boolean(root && root.classList && typeof root.classList.contains === "function" && root.classList.contains("holding"));
  }

  function showToast(msg) {
    var el = $("toast");
    if (!el) return;
    el.textContent = msg;
    if (el.classList) el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (el.classList) el.classList.remove("show");
    }, 3000);
  }

  function announce(msg) {
    var said = $("said");
    if (said) said.textContent = msg || "";
  }

  async function api(url, opts) {
    var options = Object.assign({ headers: { "Content-Type": "application/json" } }, opts || {});
    var res = await fetch(url, options);
    if (res.status === 401) {
      if (typeof window !== "undefined" && window.location) window.location.href = "/login";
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
      return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false });
    } catch (_e) { return ""; }
  }

  function formatDateTime(iso) {
    if (!iso) return "-";
    try {
      return new Date(iso).toLocaleString(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
    } catch (_e) { return iso; }
  }

  function minutesSince(iso) {
    if (!iso) return 9999;
    var parsed = Date.parse(iso);
    if (!isFinite(parsed)) return 9999;
    return Math.max(0, Math.floor((Date.now() - parsed) / 60000));
  }

  function statusLabel(status) {
    return t("status_" + status);
  }

  function normalizeHandle(value) {
    if (!value) return "";
    return String(value).trim().replace(/^@+/, "").toLowerCase();
  }

  function normalizeRecipientHandle(name) {
    var s = String(name || "").trim();
    if (!s) return "";
    return s.charAt(0) === "@" ? s : "@" + s;
  }

  function isSameAgent(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    var na = normalizeHandle(a);
    var nb = normalizeHandle(b);
    return Boolean(na && na === nb);
  }

  function isMoreRecent(candidate, current) {
    var candTs = Date.parse(candidate.updated_at || "");
    var currTs = Date.parse(current.updated_at || "");
    if (isFinite(candTs) && isFinite(currTs) && candTs !== currTs) {
      return candTs > currTs;
    }
    return String(candidate.updated_at || "") > String(current.updated_at || "");
  }

  function pickMostRecent(list) {
    var best = null;
    for (var i = 0; i < list.length; i++) {
      if (!best || isMoreRecent(list[i], best)) best = list[i];
    }
    return best;
  }

  function tasksForAgent(agentName, tasks) {
    var exact = [];
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i] && tasks[i].assignee === agentName) exact.push(tasks[i]);
    }
    if (exact.length > 0) return exact;
    var norm = normalizeHandle(agentName);
    if (!norm) return [];
    var fuzzy = [];
    for (var j = 0; j < tasks.length; j++) {
      if (tasks[j] && normalizeHandle(tasks[j].assignee) === norm) fuzzy.push(tasks[j]);
    }
    return fuzzy;
  }

  function isBeeHome(state) {
    return state === "resting" || state === "offline";
  }

  function beeHtml(opts) {
    var paletteIndex = typeof opts.paletteIndex === "number" ? (opts.paletteIndex % 6) : 0;
    var cls = "bee bee-p" + paletteIndex + (opts.extraClass ? " " + opts.extraClass : "");
    var size = opts.size ? ' style="--bee-size:' + opts.size + 'px"' : "";
    var agentAttr = opts.agentName ? ' data-bee="' + esc(opts.agentName) + '"' : "";
    return '<span class="' + cls + '"' + agentAttr + ' data-state="' + esc(opts.state || "resting") + '"' + size + ">" + BEE_SVG + "</span>";
  }

  function computeStatuses(agents, tasks) {
    var list = [];
    var byName = Object.create(null);
    var byTaskId = Object.create(null);
    var safeAgents = Array.isArray(agents) ? agents : [];
    var safeTasks = Array.isArray(tasks) ? tasks : [];

    for (var i = 0; i < safeAgents.length; i++) {
      var agent = safeAgents[i];
      if (!agent || !agent.name || byName[agent.name]) continue;
      var paletteIndex = i % 6;
      var role = agent.role || "worker";
      var assigned = tasksForAgent(agent.name, safeTasks);
      var chosenState = null;
      var chosenTask = null;

      for (var r = 0; r < BEE_STATE_RULES.length; r++) {
        var rule = BEE_STATE_RULES[r];
        var matching = [];
        for (var k = 0; k < assigned.length; k++) {
          if (assigned[k].status === rule.status) matching.push(assigned[k]);
        }
        var latest = pickMostRecent(matching);
        if (latest) {
          chosenState = rule.state;
          chosenTask = latest;
          break;
        }
      }

      var seenMinutes = minutesSince(agent.last_seen);
      var state = chosenState || (seenMinutes > 15 ? "offline" : "resting");
      var entry = {
        agentName: agent.name,
        role: role,
        state: state,
        taskId: chosenTask ? chosenTask.id : null,
        taskTitle: chosenTask ? chosenTask.title : null,
        paletteIndex: paletteIndex,
        home: isBeeHome(state),
        seenMinutes: seenMinutes,
        lastSeen: agent.last_seen || ""
      };
      list.push(entry);
      byName[agent.name] = entry;
      if (entry.taskId && !byTaskId[entry.taskId]) {
        byTaskId[entry.taskId] = entry;
      }
    }

    return { list: list, byName: byName, byTaskId: byTaskId };
  }

  function beeStatusText(entry) {
    if (!entry) return t("bee_resting");
    if (entry.state === "working" && entry.taskId) return t("bee_working", { id: entry.taskId });
    if (entry.state === "claimed" && entry.taskId) return t("bee_claimed", { id: entry.taskId });
    if (entry.state === "review" && entry.taskId) return t("bee_reviewing", { id: entry.taskId });
    if (entry.state === "blocked" && entry.taskId) return t("bee_blocked", { id: entry.taskId });
    if (entry.state === "offline") {
      var m = entry.seenMinutes < 9999 ? Math.max(16, entry.seenMinutes) : 16;
      return t("bee_offline", { m: m });
    }
    return t("bee_resting");
  }

  function snapshotBeeStatuses(statusObj) {
    if (!statusObj || !statusObj.list) return null;
    var map = Object.create(null);
    for (var i = 0; i < statusObj.list.length; i++) {
      var s = statusObj.list[i];
      map[s.agentName] = { state: s.state, taskId: s.taskId, home: s.home };
    }
    return map;
  }

  function findStatusForHandle(statusObj, handle) {
    if (!statusObj || !handle) return null;
    if (statusObj.byName[handle]) return statusObj.byName[handle];
    var norm = normalizeHandle(handle);
    if (!norm) return null;
    for (var i = 0; i < statusObj.list.length; i++) {
      if (normalizeHandle(statusObj.list[i].agentName) === norm) return statusObj.list[i];
    }
    return null;
  }

  function centerOf(el) {
    if (!el || typeof el.getBoundingClientRect !== "function") return null;
    var r = el.getBoundingClientRect();
    if (!r) return null;
    var w = typeof r.width === "number" ? r.width : 0;
    var h = typeof r.height === "number" ? r.height : 0;
    var left = typeof r.left === "number" ? r.left : 0;
    var top = typeof r.top === "number" ? r.top : 0;
    return { x: left + w / 2, y: top + h / 2, w: w, h: h };
  }

  function queryLiveBees() {
    var map = Object.create(null);
    var nodes = queryAll(document, ".pad .bee[data-bee], .perch-slot .bee[data-bee]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var name = el && el.dataset ? el.dataset.bee : "";
      if (name) map[name] = el;
    }
    return map;
  }

  function measureLiveBeeCenters() {
    var bees = queryLiveBees();
    var centers = Object.create(null);
    var names = Object.keys(bees);
    for (var i = 0; i < names.length; i++) {
      var c = centerOf(bees[names[i]]);
      if (c) centers[names[i]] = c;
    }
    return centers;
  }

  function findCenterForHandle(centers, handle) {
    if (!centers || !handle) return null;
    if (centers[handle]) return centers[handle];
    var norm = normalizeHandle(handle);
    if (!norm) return null;
    var keys = Object.keys(centers);
    for (var i = 0; i < keys.length; i++) {
      if (normalizeHandle(keys[i]) === norm) return centers[keys[i]];
    }
    return null;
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

  function diffSnapshot(snap) {
    var boardId = snap && snap.board ? snap.board.id : null;
    if (!snap || boardId !== prevBoardId) {
      seedDiffBaseline(snap);
      return { boardChanged: true, newTaskIds: new Set(), newMsgIds: new Set(), playEvents: [] };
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
          playEvents.push({
            kind: "task_moved",
            taskId: tk.id,
            fromStatus: prev.status,
            toStatus: tk.status,
            assignee: nowAssignee || prev.assignee
          });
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
    return { boardChanged: false, newTaskIds: newTaskIds, newMsgIds: newMsgIds, playEvents: playEvents };
  }

  function renderLive() {
    var live = $("liveStatus");
    var conn = $("connNotice");
    var elapsed = Math.max(0, Math.floor((Date.now() - syncedAt) / 1000));
    if (live) {
      live.textContent = reconnecting ? t("sse_reconnecting") : t("live_synced", { s: elapsed });
      toggleClass(live, "bad", reconnecting);
    }
    if (conn) {
      conn.textContent = t("sse_reconnecting");
      conn.hidden = live ? (!reconnecting || wideScreen.matches) : !reconnecting;
    }
  }

  function renderWall(statusObj) {
    var titleEl = $("boardTitle");
    var subEl = $("boardSub");
    var goalEl = $("boardGoal");
    var menuBoardEl = $("menuBoardId");
    var downEl = $("down");

    if (!currentSnap || !currentSnap.board) {
      if (titleEl) titleEl.textContent = t("empty_board_title");
      if (subEl) subEl.textContent = t("empty_board_body");
      if (goalEl) { goalEl.textContent = ""; goalEl.hidden = true; }
      if (menuBoardEl) menuBoardEl.textContent = "-";
      if (downEl) { downEl.innerHTML = ""; downEl.hidden = true; }
      return;
    }

    if (titleEl) titleEl.textContent = currentSnap.board.title;
    if (goalEl) {
      goalEl.textContent = currentSnap.board.goal || "";
      goalEl.hidden = !currentSnap.board.goal;
    }
    if (menuBoardEl) menuBoardEl.textContent = currentSnap.board.id;

    var tasks = currentSnap.tasks || [];
    var total = tasks.length;
    var done = 0;
    var blocked = [];
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].status === "done") done++;
      if (tasks[i].status === "blocked") blocked.push(tasks[i]);
    }
    var busy = 0;
    var stList = statusObj ? statusObj.list : [];
    for (var j = 0; j < stList.length; j++) {
      if (!stList[j].home) busy++;
    }

    if (subEl) {
      if (total === 0) {
        subEl.textContent = t("board_sub_empty", { busy: busy });
      } else if (done === total) {
        subEl.textContent = t("board_all_done", { total: total });
      } else if (blocked.length > 0) {
        subEl.textContent = t("board_sub", { done: done, total: total, busy: busy, blocked: blocked.length });
      } else {
        subEl.textContent = t("board_sub_clear", { done: done, total: total, busy: busy });
      }
    }

    if (downEl) {
      var topBlocked = blocked.slice(0, 3);
      downEl.innerHTML = topBlocked.map(function (tk) {
        return '<button type="button" class="btn" data-open="' + esc(tk.id) + '"><b>' + esc(t("card_blocked")) + " " + esc(tk.id) + "</b><span>" + esc(tk.title) + "</span></button>";
      }).join("");
      downEl.hidden = topBlocked.length === 0;
    }
  }

  function renderCabinetInnerHtml(overflowEntries) {
    var overflowBlocked = 0;
    for (var i = 0; i < overflowEntries.length; i++) {
      if (overflowEntries[i].state === "blocked") overflowBlocked++;
    }
    var focusedInCabinet = Boolean(activeAgent && overflowEntries.some(function (e) { return e.agentName === activeAgent; }));
    var subLabel = overflowBlocked > 0
      ? countText("cabinet_blocked", overflowBlocked)
      : t("cabinet_all_active");

    var itemsHtml = overflowEntries.map(function (entry) {
      var pressed = activeAgent === entry.agentName ? "true" : "false";
      var handle = normalizeRecipientHandle(entry.agentName);
      return '<button type="button" class="cabinet-item" data-cabinet-agent="' + esc(entry.agentName) + '" aria-pressed="' + pressed + '">' +
        '<span class="art">' + beeHtml({ paletteIndex: entry.paletteIndex, state: entry.state, size: 30 }) + "</span>" +
        '<span class="who"><span class="nm">' + esc(handle) + '</span><span class="rl">' + esc(entry.role) + "</span></span>" +
        '<span class="st' + (entry.state === "blocked" ? " bad" : "") + '">' + esc(beeStatusText(entry)) + "</span>" +
      "</button>";
    }).join("");

    return {
      focusedInCabinet: focusedInCabinet,
      hasBlocked: overflowBlocked > 0,
      btnInner:
        '<span class="perch-slot" aria-hidden="true"><span class="cabinet-icon">' + HIVE_SVG + "</span></span>" +
        '<span class="perch-tag"><b>' + esc(t("cabinet_more", { n: overflowEntries.length })) + "</b><span>" + esc(subLabel) + "</span></span>",
      popInner:
        '<div class="cabinet-head"><span>' + esc(t("cabinet_title")) + '</span><span class="n">' + esc(countText("cabinet_agents", overflowEntries.length)) + "</span></div>" +
        '<div class="cabinet-list">' + itemsHtml + "</div>"
    };
  }

  function perchInnerHtml(entry, statusLine) {
    var bee = entry.home
      ? beeHtml({ agentName: entry.agentName, paletteIndex: entry.paletteIndex, state: entry.state })
      : "";
    return '<span class="perch-slot" aria-hidden="true">' + bee + "</span>" +
      '<span class="perch-tag"><b>' + esc(entry.agentName) + "</b><span>" + esc(statusLine) + "</span></span>";
  }

  function renderShelf(agents, statusObj) {
    var shelf = $("shelf");
    if (!shelf) return;
    var entries = statusObj ? statusObj.list : [];

    if (activeAgent && !entries.some(function (e) { return e.agentName === activeAgent; })) {
      activeAgent = "";
    }

    if (!entries.length) {
      cabinetOpen = false;
      shelf.innerHTML = '<span class="perch-empty">' + esc(t("perch_empty")) + "</span>";
      return;
    }

    var hasOverflow = entries.length > 9;
    var visible = hasOverflow ? entries.slice(0, 8) : entries;
    var overflow = hasOverflow ? entries.slice(8) : [];
    if (!hasOverflow) cabinetOpen = false;

    if (!hasDomApi(shelf)) {
      var html = visible.map(function (entry) {
        var line = beeStatusText(entry);
        return '<button type="button" class="perch' + (entry.state === "blocked" ? " is-blocked" : "") + '" data-agent="' + esc(entry.agentName) + '" aria-pressed="' + (activeAgent === entry.agentName ? "true" : "false") + '">' +
          perchInnerHtml(entry, line) + "</button>";
      }).join("");
      if (hasOverflow) {
        var cab = renderCabinetInnerHtml(overflow);
        html += '<div class="cabinet-wrap" id="cabinetWrap">' +
          '<button type="button" class="perch perch-cabinet' + (cab.hasBlocked ? " is-blocked" : "") + '" id="cabinetBtn" aria-expanded="' + (cabinetOpen ? "true" : "false") + '" aria-haspopup="true" aria-controls="cabinetPop" aria-pressed="' + (cab.focusedInCabinet ? "true" : "false") + '">' +
            cab.btnInner + "</button>" +
          '<div class="cabinet-pop" id="cabinetPop" role="region" aria-label="' + esc(t("cabinet_title")) + '"' + (cabinetOpen ? "" : " hidden") + ">" +
            cab.popInner + "</div>" +
        "</div>";
      }
      shelf.innerHTML = html;
      return;
    }

    var existingPerches = new Map();
    var oldPerches = queryAll(shelf, ".perch[data-agent]");
    for (var p = 0; p < oldPerches.length; p++) {
      var aName = oldPerches[p].dataset ? oldPerches[p].dataset.agent : "";
      if (aName) existingPerches.set(aName, oldPerches[p]);
    }
    var emptyNodes = queryAll(shelf, ".perch-empty, .note");
    for (var en = 0; en < emptyNodes.length; en++) removeEl(emptyNodes[en]);

    var desiredNodes = [];
    var usedAgents = new Set();

    for (var i = 0; i < visible.length; i++) {
      var entry = visible[i];
      usedAgents.add(entry.agentName);
      var statusLine = beeStatusText(entry);
      var innerSig = [entry.state, entry.home ? "1" : "0", entry.paletteIndex, statusLine].join("|");
      var btn = existingPerches.get(entry.agentName);
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "perch";
        btn.dataset.agent = entry.agentName;
        btn.innerHTML = perchInnerHtml(entry, statusLine);
        btn.dataset.sig = innerSig;
      } else if (btn.dataset.sig !== innerSig) {
        btn.innerHTML = perchInnerHtml(entry, statusLine);
        btn.dataset.sig = innerSig;
      }
      toggleClass(btn, "is-blocked", entry.state === "blocked");
      btn.setAttribute("aria-pressed", activeAgent === entry.agentName ? "true" : "false");
      desiredNodes.push(btn);
    }

    var cabWrap = typeof shelf.querySelector === "function" ? shelf.querySelector("#cabinetWrap") : null;
    if (hasOverflow) {
      var cabData = renderCabinetInnerHtml(overflow);
      var cabBtn = cabWrap && typeof cabWrap.querySelector === "function" ? cabWrap.querySelector("#cabinetBtn") : null;
      var cabPop = cabWrap && typeof cabWrap.querySelector === "function" ? cabWrap.querySelector("#cabinetPop") : null;
      if (!cabWrap || !cabBtn || !cabPop) {
        cabWrap = document.createElement("div");
        cabWrap.className = "cabinet-wrap";
        cabWrap.id = "cabinetWrap";
        cabBtn = document.createElement("button");
        cabBtn.type = "button";
        cabBtn.className = "perch perch-cabinet";
        cabBtn.id = "cabinetBtn";
        cabBtn.setAttribute("aria-haspopup", "true");
        cabBtn.setAttribute("aria-controls", "cabinetPop");
        cabPop = document.createElement("div");
        cabPop.className = "cabinet-pop";
        cabPop.id = "cabinetPop";
        cabPop.setAttribute("role", "region");
        cabPop.setAttribute("aria-label", t("cabinet_title"));
        cabWrap.appendChild(cabBtn);
        cabWrap.appendChild(cabPop);
      }
      toggleClass(cabBtn, "is-blocked", cabData.hasBlocked);
      cabBtn.setAttribute("aria-expanded", cabinetOpen ? "true" : "false");
      cabBtn.setAttribute("aria-pressed", cabData.focusedInCabinet ? "true" : "false");
      if (cabBtn.dataset.sig !== cabData.btnInner) {
        cabBtn.innerHTML = cabData.btnInner;
        cabBtn.dataset.sig = cabData.btnInner;
      }
      cabPop.hidden = !cabinetOpen;
      if (cabPop.dataset.sig !== cabData.popInner) {
        cabPop.innerHTML = cabData.popInner;
        cabPop.dataset.sig = cabData.popInner;
      }
      desiredNodes.push(cabWrap);
    } else if (cabWrap) {
      removeEl(cabWrap);
    }

    existingPerches.forEach(function (node, name) {
      if (!usedAgents.has(name)) removeEl(node);
    });

    for (var n = 0; n < desiredNodes.length; n++) {
      var target = desiredNodes[n];
      var currentChild = shelf.children ? shelf.children[n] : null;
      if (currentChild !== target) {
        shelf.insertBefore(target, currentChild || null);
      }
    }
  }

  function closeCabinet() {
    if (!cabinetOpen) return;
    cabinetOpen = false;
    var shelf = $("shelf");
    var btn = shelf && typeof shelf.querySelector === "function" ? shelf.querySelector("#cabinetBtn") : null;
    var pop = shelf && typeof shelf.querySelector === "function" ? shelf.querySelector("#cabinetPop") : null;
    if (btn) btn.setAttribute("aria-expanded", "false");
    if (pop) pop.hidden = true;
  }

  function renderTools(tasks) {
    var container = $("roleFilters");
    var focusNote = $("focusNote");
    var clearBtn = $("clearFiltersBtn");
    var safeTasks = Array.isArray(tasks) ? tasks : [];

    if (container) {
      var counts = Object.create(null);
      for (var i = 0; i < safeTasks.length; i++) {
        var r = safeTasks[i].role || "worker";
        counts[r] = (counts[r] || 0) + 1;
      }
      var roles = Object.keys(counts).sort();
      if (activeRole !== "all" && !counts[activeRole]) activeRole = "all";

      var html = '<button type="button" class="chip" data-role="all" aria-pressed="' + (activeRole === "all" ? "true" : "false") + '">' +
        esc(t("filter_all")) + '<span class="n">' + safeTasks.length + "</span></button>";
      for (var j = 0; j < roles.length; j++) {
        var role = roles[j];
        html += '<button type="button" class="chip" data-role="' + esc(role) + '" aria-pressed="' + (activeRole === role ? "true" : "false") + '">' +
          esc(role) + '<span class="n">' + counts[role] + "</span></button>";
      }
      if (!container.dataset || container.dataset.sig !== html) {
        container.innerHTML = html;
        if (container.dataset) container.dataset.sig = html;
      }
    }

    if (focusNote) {
      focusNote.hidden = !activeAgent;
      if (activeAgent) {
        var focusHtml = "<span>" + esc(t("focus_only", { name: activeAgent })) +
          '</span><button type="button" class="btn sm bare" id="clearFocus">' + esc(t("focus_clear")) + "</button>";
        if (!focusNote.dataset || focusNote.dataset.sig !== focusHtml) {
          focusNote.innerHTML = focusHtml;
          if (focusNote.dataset) focusNote.dataset.sig = focusHtml;
        }
      } else {
        focusNote.innerHTML = "";
        if (focusNote.dataset) focusNote.dataset.sig = "";
      }
    }

    if (clearBtn) {
      clearBtn.hidden = !(searchQuery.trim() || activeRole !== "all" || activeAgent);
    }
  }

  function matchesSearchAndRole(task) {
    if (activeRole !== "all" && (task.role || "worker") !== activeRole) return false;
    var q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    var hay = [task.id, task.title, task.role, task.assignee, task.description, task.notes].join(" ").toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function blockedReasonOf(task) {
    if (!task || task.status !== "blocked") return "";
    if (task.blocked_reason) return String(task.blocked_reason).trim();
    if (task.why) return String(task.why).trim();
    if (task.notes) return plainSummary(task.notes);
    return "";
  }

  function buildCardModel(task, statusObj) {
    var beeEntry = statusObj && statusObj.byTaskId ? statusObj.byTaskId[task.id] : null;
    var bee = beeEntry
      ? beeHtml({ agentName: beeEntry.agentName, paletteIndex: beeEntry.paletteIndex, state: beeEntry.state })
      : "";
    var summary = plainSummary(task.description) || t("card_no_summary");
    var why = blockedReasonOf(task);
    var wordKey = STATUS_WORDS[task.status];
    var whoHtml = task.assignee
      ? '<span class="who"><b>' + esc(task.assignee) + "</b>" + (wordKey ? " \u00b7 " + esc(t(wordKey)) : "") + "</span>"
      : '<span class="who">' + esc(t("card_unassigned")) + "</span>";
    var tags = "";
    if (task.status === "blocked") {
      tags += '<span class="tag blocked">' + esc(t("card_blocked")) + "</span>";
    }
    var deps = task.depends_on || [];
    for (var d = 0; d < deps.length; d++) {
      tags += '<span class="tag id">' + esc(deps[d]) + "</span>";
    }
    var artCount = (task.artifacts || []).length;
    if (artCount > 0) {
      tags += '<span class="tag">' + esc(countText("card_artifacts", artCount)) + "</span>";
    }
    var innerHtml =
      '<button type="button" class="card-open" aria-label="' + esc(task.id + " " + task.title) + '"></button>' +
      '<div class="card-top"><span class="tid">' + esc(task.id) + '</span><span class="role">' + esc(task.role || "worker") + '</span><span class="pad">' + bee + "</span></div>" +
      '<h3 class="card-title">' + esc(task.title) + "</h3>" +
      '<p class="card-sum">' + esc(summary) + "</p>" +
      (why ? '<p class="why">' + esc(why) + "</p>" : "") +
      '<div class="card-foot">' + whoHtml + tags + "</div>";

    var sig = [
      task.id,
      task.title,
      task.role || "worker",
      task.status,
      task.assignee || "",
      summary,
      why,
      deps.join(","),
      artCount,
      beeEntry ? beeEntry.agentName + ":" + beeEntry.state + ":" + beeEntry.paletteIndex : ""
    ].join("\u001f");

    return { innerHtml: innerHtml, sig: sig };
  }

  function sortLaneTasks(items, indexById) {
    return items.slice().sort(function (a, b) {
      var ab = a.status === "blocked" ? 0 : 1;
      var bb = b.status === "blocked" ? 0 : 1;
      if (ab !== bb) return ab - bb;
      return (indexById.get(a.id) || 0) - (indexById.get(b.id) || 0);
    });
  }

  function measureCardRects(kanban) {
    var map = new Map();
    if (!kanban || !canMotion()) return map;
    var cards = queryAll(kanban, "[data-task-id]");
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i] && cards[i].dataset ? cards[i].dataset.taskId : "";
      if (id && typeof cards[i].getBoundingClientRect === "function") {
        map.set(id, cards[i].getBoundingClientRect());
      }
    }
    return map;
  }

  function runFlip(kanban, prevRects) {
    if (!kanban || !prevRects || !prevRects.size || !canMotion()) return;
    var cards = queryAll(kanban, "[data-task-id]");
    var moved = [];
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      var id = el && el.dataset ? el.dataset.taskId : "";
      var before = id ? prevRects.get(id) : null;
      if (!before || typeof el.getBoundingClientRect !== "function") continue;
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
        try {
          m.el.animate(
            [
              { transform: "translate3d(" + m.dx + "px," + m.dy + "px,0) scale(0.985)" },
              { transform: "none" }
            ],
            { duration: 300, easing: "cubic-bezier(0.2, 1.15, 0.4, 1)" }
          );
        } catch (_e) {}
      }
    }
  }

  function renderKanban(tasks, statusObj, newTaskIds) {
    var kanban = $("kanban");
    if (!kanban) return;

    if (!currentSnap) {
      kanban.innerHTML = '<div class="empty-board"><h2>' + esc(t("empty_board_title")) + "</h2><p>" + esc(t("empty_board_body")) + "</p></div>";
      return;
    }

    var allTasks = Array.isArray(tasks) ? tasks : [];
    var indexById = new Map();
    for (var idx = 0; idx < allTasks.length; idx++) indexById.set(allTasks[idx].id, idx);
    var filtered = allTasks.filter(matchesSearchAndRole);

    if (!hasDomApi(kanban)) {
      kanban.innerHTML = LANES.map(function (lane) {
        var shown = sortLaneTasks(filtered.filter(function (tk) { return lane.match(tk.status); }), indexById);
        var mineCount = activeAgent
          ? shown.filter(function (tk) { return isSameAgent(tk.assignee, activeAgent); }).length
          : 0;
        var countLabel = activeAgent ? (mineCount + " / " + shown.length) : String(shown.length);
        var isOpen = wideScreen.matches || !closedLanes[lane.key];
        var bodyHtml = shown.length ? shown.map(function (tk) {
          var model = buildCardModel(tk, statusObj);
          var cls = "card";
          if (activeAgent) cls += isSameAgent(tk.assignee, activeAgent) ? " mine" : " dim";
          if (selectedTaskId === tk.id) cls += " selected";
          if (newTaskIds && newTaskIds.has(tk.id)) cls += " landed";
          return '<article class="' + cls + '" data-task-id="' + esc(tk.id) + '">' + model.innerHtml + "</article>";
        }).join("") : '<p class="lane-empty">' + esc(t("col_empty")) + "</p>";

        return '<details class="lane" data-lane="' + lane.key + '"' + (isOpen ? " open" : "") + ">" +
          '<summary class="lane-head"><h2>' + esc(t(lane.titleKey)) + '</h2><span class="n">' + esc(countLabel) + "</span>" + CHEVRON_SVG + "</summary>" +
          '<div class="lane-body">' + bodyHtml + "</div></details>";
      }).join("");
      return;
    }

    var emptyBoard = typeof kanban.querySelector === "function" ? kanban.querySelector(".empty-board") : null;
    if (emptyBoard) removeEl(emptyBoard);

    var existingLanes = Object.create(null);
    var laneNodes = queryAll(kanban, "details.lane[data-lane]");
    for (var l = 0; l < laneNodes.length; l++) {
      var lk = laneNodes[l].dataset ? laneNodes[l].dataset.lane : "";
      if (lk) existingLanes[lk] = laneNodes[l];
    }

    var existingCards = new Map();
    var allCardNodes = queryAll(kanban, "[data-task-id]");
    for (var c = 0; c < allCardNodes.length; c++) {
      var cid = allCardNodes[c].dataset ? allCardNodes[c].dataset.taskId : "";
      if (cid) existingCards.set(cid, allCardNodes[c]);
    }

    var usedCardIds = new Set();
    var activeEl = document.activeElement || null;

    for (var i = 0; i < LANES.length; i++) {
      var lane = LANES[i];
      var laneEl = existingLanes[lane.key];
      var isOpen = wideScreen.matches || !closedLanes[lane.key];

      if (!laneEl) {
        laneEl = document.createElement("details");
        laneEl.className = "lane";
        laneEl.dataset.lane = lane.key;
        laneEl.open = isOpen;
        laneEl.innerHTML =
          '<summary class="lane-head"><h2>' + esc(t(lane.titleKey)) + '</h2><span class="n">0</span>' + CHEVRON_SVG + "</summary>" +
          '<div class="lane-body"></div>';
        existingLanes[lane.key] = laneEl;
      } else if (laneEl.open !== isOpen) {
        laneEl.open = isOpen;
      }

      var curLaneChild = kanban.children ? kanban.children[i] : null;
      if (curLaneChild !== laneEl) {
        kanban.insertBefore(laneEl, curLaneChild || null);
      }

      var shown = sortLaneTasks(filtered.filter(function (tk) { return lane.match(tk.status); }), indexById);
      var mineCount = activeAgent
        ? shown.filter(function (tk) { return isSameAgent(tk.assignee, activeAgent); }).length
        : 0;
      var countLabel = activeAgent ? (mineCount + " / " + shown.length) : String(shown.length);

      var countNode = typeof laneEl.querySelector === "function" ? laneEl.querySelector(".lane-head .n") : null;
      if (countNode && countNode.textContent !== countLabel) {
        countNode.textContent = countLabel;
      }

      var laneBody = typeof laneEl.querySelector === "function" ? laneEl.querySelector(".lane-body") : null;
      if (!laneBody) {
        laneBody = document.createElement("div");
        laneBody.className = "lane-body";
        laneEl.appendChild(laneBody);
      }

      var emptyLaneEl = typeof laneBody.querySelector === "function" ? laneBody.querySelector(".lane-empty") : null;

      if (!shown.length) {
        if (!emptyLaneEl) {
          emptyLaneEl = document.createElement("p");
          emptyLaneEl.className = "lane-empty";
          emptyLaneEl.textContent = t("col_empty");
          laneBody.appendChild(emptyLaneEl);
        } else if (emptyLaneEl.textContent !== t("col_empty")) {
          emptyLaneEl.textContent = t("col_empty");
        }
        continue;
      }

      if (emptyLaneEl) removeEl(emptyLaneEl);

      for (var tIdx = 0; tIdx < shown.length; tIdx++) {
        var tk = shown[tIdx];
        usedCardIds.add(tk.id);
        var model = buildCardModel(tk, statusObj);
        var cardEl = existingCards.get(tk.id);

        if (!cardEl) {
          cardEl = document.createElement("article");
          cardEl.className = "card";
          cardEl.dataset.taskId = tk.id;
          cardEl.innerHTML = model.innerHtml;
          cardEl.dataset.sig = model.sig;
        } else if (cardEl.dataset.sig !== model.sig) {
          var hadOpenFocus = Boolean(activeEl && typeof cardEl.contains === "function" && cardEl.contains(activeEl));
          cardEl.innerHTML = model.innerHtml;
          cardEl.dataset.sig = model.sig;
          if (hadOpenFocus && typeof cardEl.querySelector === "function") {
            var openBtn = cardEl.querySelector(".card-open");
            if (openBtn && typeof openBtn.focus === "function") {
              try { openBtn.focus({ preventScroll: true }); } catch (_e) { openBtn.focus(); }
            }
          }
        }

        var isMine = Boolean(activeAgent && isSameAgent(tk.assignee, activeAgent));
        toggleClass(cardEl, "mine", Boolean(activeAgent && isMine));
        toggleClass(cardEl, "dim", Boolean(activeAgent && !isMine));
        toggleClass(cardEl, "selected", selectedTaskId === tk.id);
        if (newTaskIds && newTaskIds.has(tk.id) && cardEl.classList) {
          cardEl.classList.add("landed");
        }

        var curCardChild = laneBody.children ? laneBody.children[tIdx] : null;
        if (curCardChild !== cardEl) {
          laneBody.insertBefore(cardEl, curCardChild || null);
        }
      }
    }

    existingCards.forEach(function (cardNode, id) {
      if (!usedCardIds.has(id)) removeEl(cardNode);
    });
  }

  function msgInnerHtml(m) {
    var longMsg = isLongMessage(m.content);
    var isExpanded = expandedMsgIds.has(m.id);
    var collapsedClass = longMsg && !isExpanded ? " collapsed" : "";
    var fromLabel = m.from === "@human" ? "@human (" + t("bus_you") + ")" : m.from;
    var taskChip = m.task_id
      ? '<button type="button" class="mtask" data-open="' + esc(m.task_id) + '">' + esc(m.task_id) + "</button>"
      : "";
    var toggleBtn = longMsg
      ? '<button type="button" class="msg-toggle" data-toggle-msg="' + m.id + '">' + esc(isExpanded ? t("bus_collapse") : t("bus_expand")) + "</button>"
      : "";
    return '<header class="mhead">' +
      "<b>" + esc(fromLabel) + "</b>" +
      '<span class="to">\u2192 ' + esc(m.to) + "</span>" +
      taskChip +
      "<time>" + esc(formatTime(m.ts)) + "</time>" +
    "</header>" +
    '<div class="mbody md-content' + collapsedClass + '">' + renderMarkdown(m.content) + "</div>" +
    toggleBtn;
  }

  function msgArticleHtml(m, isNew) {
    var cls = "msg" + (isNew ? " new" : "");
    return '<article class="' + cls + '" data-msg-id="' + m.id + '">' + msgInnerHtml(m) + "</article>";
  }

  function renderMessages(newMsgIds) {
    var msgList = $("msgList");
    var mobCount = $("mobMsgCount");
    if (!msgList) return;

    if (!currentSnap) {
      msgList.innerHTML = '<p class="lane-empty">' + esc(t("bus_empty")) + "</p>";
      if (mobCount) mobCount.textContent = "0";
      lastRenderedMsgBoardId = null;
      return;
    }

    var msgs = currentSnap.messages || [];
    if (mobCount) mobCount.textContent = String(msgs.length);

    if (!msgs.length) {
      msgList.innerHTML = '<p class="lane-empty">' + esc(t("bus_empty")) + "</p>";
      lastRenderedMsgBoardId = currentBoardId;
      return;
    }

    var wasAtBottom = (msgList.scrollHeight - msgList.scrollTop - msgList.clientHeight) < 80;
    var hasNew = Boolean(newMsgIds && newMsgIds.size > 0);

    if (hasDomApi(msgList) && lastRenderedMsgBoardId === currentBoardId) {
      var existingNodes = queryAll(msgList, "article.msg[data-msg-id]");
      var canAppend = existingNodes.length > 0 && existingNodes.length <= msgs.length;
      if (canAppend) {
        for (var k = 0; k < existingNodes.length; k++) {
          if (String(msgs[k].id) !== String(existingNodes[k].dataset.msgId)) {
            canAppend = false;
            break;
          }
        }
      }

      if (canAppend) {
        for (var u = 0; u < existingNodes.length; u++) {
          var existingMsg = msgs[u];
          var expKey = expandedMsgIds.has(existingMsg.id) ? "1" : "0";
          if (existingNodes[u].dataset.exp !== expKey) {
            existingNodes[u].innerHTML = msgInnerHtml(existingMsg);
            existingNodes[u].dataset.exp = expKey;
          }
        }
        for (var a = existingNodes.length; a < msgs.length; a++) {
          var nextMsg = msgs[a];
          var art = document.createElement("article");
          art.className = "msg" + (newMsgIds && newMsgIds.has(nextMsg.id) ? " new" : "");
          art.dataset.msgId = String(nextMsg.id);
          art.dataset.exp = expandedMsgIds.has(nextMsg.id) ? "1" : "0";
          art.innerHTML = msgInnerHtml(nextMsg);
          msgList.appendChild(art);
        }
        if (wasAtBottom) msgList.scrollTop = msgList.scrollHeight;
        if (hasNew && !wideScreen.matches && document.body && document.body.dataset && document.body.dataset.view === "messages") {
          emitPlay({ kind: "quiet_scroll" });
          if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
            window.scrollTo({ top: root.scrollHeight || 0 });
          }
        }
        return;
      }
    }

    msgList.innerHTML = '<p class="day">' + esc(t("bus_today")) + "</p>" + msgs.map(function (m) {
      return msgArticleHtml(m, Boolean(newMsgIds && newMsgIds.has(m.id)));
    }).join("");
    lastRenderedMsgBoardId = currentBoardId;

    if (hasDomApi(msgList)) {
      var rendered = queryAll(msgList, "article.msg[data-msg-id]");
      for (var r = 0; r < rendered.length; r++) {
        var mid = Number(rendered[r].dataset.msgId);
        rendered[r].dataset.exp = expandedMsgIds.has(mid) ? "1" : "0";
      }
    }

    if (wasAtBottom) msgList.scrollTop = msgList.scrollHeight;
    if (hasNew && !wideScreen.matches && document.body && document.body.dataset && document.body.dataset.view === "messages") {
      emitPlay({ kind: "quiet_scroll" });
      if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
        window.scrollTo({ top: root.scrollHeight || 0 });
      }
    }
  }

  function buildRecipientOptions(statusObj) {
    var st = statusObj || lastStatuses || computeStatuses(
      currentSnap && Array.isArray(currentSnap.agents) ? currentSnap.agents : [],
      currentSnap && Array.isArray(currentSnap.tasks) ? currentSnap.tasks : []
    );
    var opts = [
      { value: "@all", kind: "all", role: t("combo_all_role"), status: t("combo_all_status"), state: "all", blocked: false, paletteIndex: 0 },
      { value: "@human", kind: "human", role: t("combo_human_role"), status: t("combo_human_status"), state: "human", blocked: false, paletteIndex: 0 }
    ];
    var seen = Object.create(null);
    seen["@all"] = true;
    seen["@human"] = true;

    for (var i = 0; i < st.list.length; i++) {
      var entry = st.list[i];
      var handle = normalizeRecipientHandle(entry.agentName);
      if (!handle) continue;
      var key = handle.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      opts.push({
        value: handle,
        kind: "agent",
        role: entry.role,
        status: beeStatusText(entry),
        state: entry.state,
        blocked: entry.state === "blocked",
        paletteIndex: entry.paletteIndex
      });
    }
    return opts;
  }

  function cleanComboQuery(raw) {
    return String(raw || "").replace(/^@+/, "").trim().toLowerCase();
  }

  function highlightMatch(text, q) {
    var str = String(text || "");
    if (!q) return esc(str);
    var idx = str.toLowerCase().indexOf(q);
    if (idx < 0) return esc(str);
    return esc(str.slice(0, idx)) + "<mark>" + esc(str.slice(idx, idx + q.length)) + "</mark>" + esc(str.slice(idx + q.length));
  }

  function filterRecipientOptions(allOpts, rawQuery, filtering) {
    if (!filtering) return allOpts;
    var q = cleanComboQuery(rawQuery);
    if (!q) return allOpts;
    var prefixHits = [];
    var otherHits = [];
    for (var i = 0; i < allOpts.length; i++) {
      var opt = allOpts[i];
      var valPlain = cleanComboQuery(opt.value);
      var roleLower = String(opt.role || "").toLowerCase();
      var statusLower = String(opt.status || "").toLowerCase();
      if (valPlain.indexOf(q) === 0) {
        prefixHits.push(opt);
      } else if (valPlain.indexOf(q) !== -1 || roleLower.indexOf(q) !== -1 || statusLower.indexOf(q) !== -1) {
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

  function renderComboOptionHtml(opt, idx, q) {
    var art = opt.kind === "all"
      ? HIVE_SVG
      : (opt.kind === "human"
        ? HUMAN_SVG
        : beeHtml({ paletteIndex: opt.paletteIndex, state: opt.state, size: 30 }));
    var active = comboOpen && idx === comboActiveIndex;
    return '<div id="msgToOpt-' + idx + '" class="opt' + (active ? " active" : "") + '" role="option" data-combo-index="' + idx + '" data-combo-value="' + esc(opt.value) + '" aria-selected="' + (active ? "true" : "false") + '">' +
      '<span class="art">' + art + "</span>" +
      '<span class="who"><span class="nm">' + highlightMatch(opt.value, q) + '</span><span class="rl">' + highlightMatch(opt.role, q) + "</span></span>" +
      '<span class="st' + (opt.blocked ? " bad" : "") + '">' + highlightMatch(opt.status, q) + "</span>" +
    "</div>";
  }

  function renderComboOptions(statusObj) {
    var toEl = $("msgTo");
    var listbox = $("msgToListbox");
    if (!toEl || !listbox) return;
    var allOpts = buildRecipientOptions(statusObj);
    var queryForFilter = comboFiltering ? (comboQuery || toEl.value) : "";
    var filtered = filterRecipientOptions(allOpts, queryForFilter, comboFiltering);
    var qClean = comboFiltering ? cleanComboQuery(queryForFilter) : "";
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

    var html = "";
    if (!filtered.length) {
      html = '<p class="combo-empty">' + esc(t("combo_no_matches", { q: queryForFilter })) + "</p>";
    } else {
      var everyoneHtml = [];
      var agentsHtml = [];
      for (var i = 0; i < filtered.length; i++) {
        var optHtml = renderComboOptionHtml(filtered[i], i, qClean);
        if (filtered[i].kind === "agent") agentsHtml.push(optHtml);
        else everyoneHtml.push(optHtml);
      }
      if (everyoneHtml.length) {
        html += '<p class="combo-group" aria-hidden="true">' + esc(t("combo_everyone")) + "</p>" + everyoneHtml.join("");
      }
      if (agentsHtml.length) {
        html += '<p class="combo-group" aria-hidden="true">' + esc(t("combo_agents", { n: agentsHtml.length })) + "</p>" + agentsHtml.join("");
      }
    }
    html += '<p class="combo-foot" aria-hidden="true">' + esc(t("combo_hint")) + "</p>";
    listbox.innerHTML = html;

    syncComboActiveDescendant(toEl);
    if (comboOpen && comboActiveIndex >= 0 && typeof listbox.querySelector === "function") {
      var activeNode = listbox.querySelector('[data-combo-index="' + comboActiveIndex + '"]');
      if (activeNode && typeof activeNode.scrollIntoView === "function") {
        activeNode.scrollIntoView({ block: "nearest" });
      }
    }
  }

  function renderToStatus(statusObj) {
    var toEl = $("msgTo");
    var statusEl = $("toStatus");
    if (!toEl || !statusEl) return;
    var val = normalizeRecipientHandle(toEl.value).toLowerCase();
    var opts = buildRecipientOptions(statusObj);
    var match = null;
    for (var i = 0; i < opts.length; i++) {
      if (opts[i].value.toLowerCase() === val) { match = opts[i]; break; }
    }
    statusEl.textContent = match ? match.status : "";
    toggleClass(statusEl, "bad", Boolean(match && match.blocked));
  }

  function openCombo(filtering) {
    var toEl = $("msgTo");
    var listbox = $("msgToListbox");
    if (!toEl || !listbox) return;
    comboOpen = true;
    comboFiltering = Boolean(filtering);
    if (!comboFiltering) {
      comboQuery = "";
      comboActiveIndex = -1;
    }
    renderComboOptions();
    listbox.hidden = false;
    toEl.setAttribute("aria-expanded", "true");
  }

  function closeCombo() {
    var toEl = $("msgTo");
    var listbox = $("msgToListbox");
    comboOpen = false;
    comboFiltering = false;
    comboQuery = "";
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
    renderToStatus();
    if (focusText) {
      var textEl = $("msgText");
      if (textEl && typeof textEl.focus === "function") textEl.focus();
    }
  }

  function openDrawer(taskId, opts) {
    if (!taskId) return;
    selectedTaskId = taskId;
    editingNotes = false;
    clearTimeout(drawerHideTimer);
    renderDrawer();
    var drawer = $("drawer");
    var backdrop = $("drawerBackdrop");
    if (drawer) {
      drawer.hidden = false;
      toggleClass(drawer, "full", Boolean(opts && opts.full));
      if (typeof drawer.offsetWidth === "number") { void drawer.offsetWidth; }
      if (drawer.classList) drawer.classList.add("open");
    }
    if (backdrop) {
      backdrop.hidden = false;
      if (backdrop.classList) backdrop.classList.add("open");
    }
    if (root && root.style) root.style.overflow = "hidden";
    updateSelectedCardClass();

    if (opts && opts.focus) {
      lastDrawerFocus = document.activeElement || null;
      var closeBtn = drawer && typeof drawer.querySelector === "function" ? drawer.querySelector("#drawerClose") : null;
      if (closeBtn && typeof closeBtn.focus === "function") {
        try { closeBtn.focus({ preventScroll: true }); } catch (_e) { closeBtn.focus(); }
      }
    }
  }

  function closeDrawer() {
    var drawer = $("drawer");
    var backdrop = $("drawerBackdrop");
    var wasOpen = Boolean(selectedTaskId || (drawer && drawer.classList && drawer.classList.contains("open")));
    selectedTaskId = null;
    editingNotes = false;
    if (drawer && drawer.classList) drawer.classList.remove("open");
    if (backdrop && backdrop.classList) backdrop.classList.remove("open");
    if (root && root.style) root.style.overflow = "";
    updateSelectedCardClass();
    if (!wasOpen) return;

    clearTimeout(drawerHideTimer);
    drawerHideTimer = setTimeout(function () {
      if (!selectedTaskId) {
        if (drawer) {
          drawer.hidden = true;
          if (drawer.classList) drawer.classList.remove("full");
        }
        if (backdrop) backdrop.hidden = true;
      }
    }, 280);

    if (lastDrawerFocus && lastDrawerFocus.isConnected && typeof lastDrawerFocus.focus === "function") {
      try { lastDrawerFocus.focus({ preventScroll: true }); } catch (_e) { lastDrawerFocus.focus(); }
    }
    lastDrawerFocus = null;
  }

  function updateSelectedCardClass() {
    var kanban = $("kanban");
    if (!kanban) return;
    var cards = queryAll(kanban, "[data-task-id]");
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].dataset ? cards[i].dataset.taskId : "";
      toggleClass(cards[i], "selected", Boolean(selectedTaskId && id === selectedTaskId));
    }
  }

  function renderDrawer(statusObj) {
    var head = $("drawerHead");
    var body = $("drawerBody");
    if (!selectedTaskId || !currentSnap || !head || !body) return;
    var tasks = currentSnap.tasks || [];
    var task = null;
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].id === selectedTaskId) { task = tasks[i]; break; }
    }
    if (!task) { closeDrawer(); return; }

    var st = statusObj || lastStatuses || computeStatuses(currentSnap.agents || [], tasks);
    var agentEntry = task.assignee ? findStatusForHandle(st, task.assignee) : null;
    var beeState = agentEntry ? (agentEntry.taskId === task.id ? agentEntry.state : "resting") : null;
    var statusWord = statusLabel(task.status);
    var updatedTime = formatDateTime(task.updated_at);
    var updatedMins = minutesSince(task.updated_at);
    var whoLine = task.assignee
      ? t("drawer_who_line", {
          name: normalizeRecipientHandle(agentEntry ? agentEntry.agentName : task.assignee),
          state: statusWord.toLowerCase(),
          time: updatedTime,
          m: updatedMins
        })
      : t("drawer_nobody") + " \u00b7 " + t("drawer_updated", { time: updatedTime });

    head.innerHTML =
      '<p class="dmeta">' +
        '<span class="tid">' + esc(task.id) + "</span>" +
        "<span>" + esc(task.role || "worker") + "</span>" +
        '<span class="' + (task.status === "blocked" ? "bad" : "") + '">' + esc(statusWord) + "</span>" +
      "</p>" +
      '<h2 id="drawerTitle">' + esc(task.title) + "</h2>" +
      '<p class="dwho">' +
        (agentEntry ? beeHtml({ paletteIndex: agentEntry.paletteIndex, state: beeState }) : "") +
        "<span>" + esc(whoLine) + "</span>" +
      "</p>" +
      '<button type="button" class="btn sm close" id="drawerClose" data-drawer-action="close">' + esc(t("drawer_close")) + "</button>";

    var statusBtns = ALL_STATUSES.map(function (s) {
      var pressed = task.status === s ? "true" : "false";
      return '<button type="button" class="chip" data-set-status="' + s + '" data-s="' + s + '" aria-pressed="' + pressed + '">' + esc(statusLabel(s)) + "</button>";
    }).join("");

    var why = blockedReasonOf(task);
    var whyHtml = why ? '<p class="alert bad">' + esc(why) + "</p>" : "";

    var dispatchBtn = '<button type="button" class="btn sm" id="drawerDispatchBtn" data-drawer-action="dispatch"' +
      (SMTP_CONFIGURED ? "" : " disabled") + ">" + esc(t("drawer_dispatch_button")) + "</button>";
    var dispatchHint = SMTP_CONFIGURED ? "" : '<p class="drawer-hint">' + esc(t("drawer_smtp_disabled_hint")) + "</p>";

    var deps = task.depends_on || [];
    var depsSec = deps.length
      ? '<section class="dsec"><h3>' + esc(t("drawer_depends")) + '</h3><p class="acts">' + deps.map(function (d) {
          return '<button type="button" class="mtask" data-open="' + esc(d) + '">' + esc(d) + "</button>";
        }).join("") + "</p></section>"
      : "";

    var notesHtml = editingNotes
      ? '<textarea id="notesEditor" class="textarea" rows="5" placeholder="' + esc(t("drawer_notes_placeholder")) + '">' + esc(task.notes || "") + "</textarea>" +
        '<div class="row-end">' +
          '<button type="button" class="btn sm" data-drawer-action="cancel-notes">' + esc(t("drawer_cancel")) + "</button>" +
          '<button type="button" class="btn sm primary" data-drawer-action="save-notes">' + esc(t("drawer_save")) + "</button>" +
        "</div>"
      : (task.notes
        ? '<div class="prose md-content">' + renderMarkdown(task.notes) + "</div>"
        : '<p class="drawer-empty">' + esc(t("drawer_notes_empty")) + "</p>");

    var arts = task.artifacts || [];
    var artsHtml = arts.length
      ? '<ul class="files">' + arts.map(function (a, idx) {
          var isUrl = /^https?:\/\//i.test(a);
          return '<li><code title="' + esc(a) + '">' + esc(a) + "</code>" +
            '<span class="artifact-acts">' +
              '<button type="button" class="btn sm" data-copy-artifact="' + idx + '">' + esc(t("drawer_copy")) + "</button>" +
              (isUrl ? '<a class="btn sm" href="' + esc(a) + '" target="_blank" rel="noopener noreferrer">' + esc(t("drawer_open_link")) + "</a>" : "") +
            "</span>" +
          "</li>";
        }).join("") + "</ul>"
      : '<p class="drawer-empty">' + esc(t("drawer_artifacts_empty")) + "</p>";

    var relMsgs = (currentSnap.messages || []).filter(function (m) {
      return m.task_id === task.id || String(m.content || "").indexOf(task.id) !== -1;
    });
    var relHtml = relMsgs.length
      ? relMsgs.map(function (m) { return msgArticleHtml(m, false); }).join("")
      : '<p class="drawer-empty">' + esc(t("drawer_messages_empty", { id: task.id })) + "</p>";

    body.innerHTML =
      '<section class="dsec">' +
        "<h3>" + esc(t("drawer_status_section")) + "</h3>" +
        '<div class="statuses">' + statusBtns + "</div>" +
        whyHtml +
        '<div class="acts">' +
          '<button type="button" class="btn sm" data-drawer-action="claim-self">' + esc(t("drawer_claim_self")) + "</button>" +
          dispatchBtn +
        "</div>" +
        dispatchHint +
      "</section>" +
      '<section class="dsec">' +
        "<h3>" + esc(t("drawer_assignee_section")) + "</h3>" +
        '<form class="assignee-row" id="drawerAssigneeForm">' +
          '<input class="input" id="drawerAssigneeInput" value="' + esc(task.assignee || "") + '" placeholder="' + esc(t("drawer_assignee_placeholder")) + '" aria-label="' + esc(t("drawer_assignee_section")) + '">' +
          '<button type="submit" class="btn sm">' + esc(t("drawer_save_assignee")) + "</button>" +
        "</form>" +
      "</section>" +
      '<section class="dsec">' +
        "<h3>" + esc(t("drawer_description_section")) + "</h3>" +
        (task.description
          ? '<div class="prose md-content">' + renderMarkdown(task.description) + "</div>"
          : '<p class="drawer-empty">' + esc(t("drawer_description_empty")) + "</p>") +
      "</section>" +
      depsSec +
      '<section class="dsec">' +
        '<div class="dsec-head"><h3>' + esc(t("drawer_notes_section")) + "</h3>" +
        (!editingNotes ? '<button type="button" class="btn sm" data-drawer-action="edit-notes">' + esc(t("drawer_edit")) + "</button>" : "") +
        "</div>" +
        notesHtml +
      "</section>" +
      '<section class="dsec">' +
        "<h3>" + esc(t("drawer_artifacts_section", { n: arts.length })) + "</h3>" +
        artsHtml +
      "</section>" +
      '<section class="dsec related">' +
        "<h3>" + esc(t("drawer_messages_section", { id: task.id, n: relMsgs.length })) + "</h3>" +
        relHtml +
      "</section>";
  }

  function measureMoverTargets(prevBeeStatuses, nextStatuses, fromCenters, allowMotion) {
    var liveBees = queryLiveBees();
    var movers = [];
    var targetCenters = Object.create(null);
    if (!prevBeeStatuses) return { movers: movers, targetCenters: targetCenters };

    for (var i = 0; i < nextStatuses.list.length; i++) {
      var st = nextStatuses.list[i];
      var prev = prevBeeStatuses[st.agentName];
      if (!prev) continue;
      if (prev.taskId !== st.taskId || prev.home !== st.home) {
        movers.push(st.agentName);
        var beeEl = liveBees[st.agentName];
        if (beeEl) {
          var tc = centerOf(beeEl);
          if (tc) targetCenters[st.agentName] = tc;
          if (allowMotion && fromCenters[st.agentName] && tc && tc.w > 0 && beeEl.style) {
            beeEl.style.visibility = "hidden";
          }
        }
      }
    }
    return { movers: movers, targetCenters: targetCenters };
  }

  function applyBoardPipeline(opts) {
    opts = opts || {};
    if (isDragging()) {
      pendingRender = true;
      if (opts.includeMessages) pendingIncludeMessages = true;
      return;
    }

    emitPlay({ kind: "finish_all" });

    var kanban = $("kanban");
    var fromCenters = measureLiveBeeCenters();
    var prevBeeStatuses = opts.boardChanged ? null : snapshotBeeStatuses(lastStatuses);
    var prevCardRects = measureCardRects(kanban);

    var agents = currentSnap && Array.isArray(currentSnap.agents) ? currentSnap.agents : [];
    var tasks = currentSnap && Array.isArray(currentSnap.tasks) ? currentSnap.tasks : [];
    var nextStatuses = computeStatuses(agents, tasks);

    renderWall(nextStatuses);
    renderShelf(agents, nextStatuses);
    renderTools(tasks);
    renderKanban(tasks, nextStatuses, opts.newTaskIds || null);
    lastStatuses = nextStatuses;

    if (opts.includeMessages) {
      renderMessages(opts.newMsgIds || null);
    }
    renderComboOptions(nextStatuses);
    renderToStatus(nextStatuses);
    if (selectedTaskId && !editingNotes) {
      renderDrawer(nextStatuses);
    }
    renderLive();

    var measured = measureMoverTargets(prevBeeStatuses, nextStatuses, fromCenters, canMotion());
    var movers = measured.movers;
    var targetCenters = measured.targetCenters;

    runFlip(kanban, prevCardRects);

    emitPlay({
      kind: "swarm_sync",
      agents: agents,
      tasks: tasks,
      activeAgent: activeAgent,
      fromCenters: fromCenters,
      targetCenters: targetCenters,
      movers: movers,
      statuses: nextStatuses.byName
    });

    if (opts.playEvents && opts.playEvents.length) {
      for (var e = 0; e < opts.playEvents.length; e++) {
        var ev = opts.playEvents[e];
        if ((ev.kind === "task_moved" || ev.kind === "task_claimed") && ev.assignee) {
          var matched = findCenterForHandle(fromCenters, ev.assignee);
          if (matched) ev.fromCenter = matched;
        }
        emitPlay(ev);
      }
    }
  }

  function toggleFocus(name) {
    if (!name) return;
    activeAgent = activeAgent === name ? "" : name;
    applyBoardPipeline({ includeMessages: false });
    if (activeAgent) {
      emitPlay({ kind: "bee_hop", agentName: activeAgent });
      announce(t("focus_only", { name: activeAgent }));
    } else {
      announce("");
    }
  }

  async function copyText(val) {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof window !== "undefined" && window.isSecureContext) {
        await navigator.clipboard.writeText(val);
        showToast(t("toast_copied"));
        return;
      }
    } catch (_e) {}
    try {
      if (typeof document.createElement !== "function") throw new Error("no dom");
      var ta = document.createElement("textarea");
      ta.className = "sr-only";
      ta.value = val;
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      removeEl(ta);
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
      lastStatuses = null;
      seedDiffBaseline(null);
      syncedAt = Date.now();
      applyBoardPipeline({ boardChanged: true, includeMessages: true });
      return;
    }
    var nextSnap = await api("/api/boards/" + encodeURIComponent(currentBoardId));
    syncedAt = Date.now();
    currentSnap = nextSnap;
    if (isDragging()) {
      pendingRender = true;
      pendingIncludeMessages = true;
      return;
    }
    var diff = diffSnapshot(currentSnap);
    applyBoardPipeline({
      boardChanged: diff.boardChanged,
      newTaskIds: diff.newTaskIds,
      newMsgIds: diff.newMsgIds,
      playEvents: diff.playEvents,
      includeMessages: true
    });
  }

  function setMobileView(view) {
    var next = view === "messages" ? "messages" : "board";
    if (document.body && document.body.dataset) {
      document.body.dataset.view = next;
      document.body.dataset.mobileTab = next;
    }
    var tabs = queryAll(document, ".seg [role=tab]");
    for (var i = 0; i < tabs.length; i++) {
      var v = tabs[i].dataset ? (tabs[i].dataset.view || tabs[i].dataset.tab) : "";
      tabs[i].setAttribute("aria-selected", String(v === next));
    }
    if (next === "messages") {
      nextFrame(function () {
        emitPlay({ kind: "quiet_scroll" });
        if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
          window.scrollTo({ top: root.scrollHeight || 0 });
        }
      });
    }
  }

  function activeTheme() {
    return (root && root.dataset && root.dataset.theme) || (darkScheme.matches ? "dark" : "light");
  }

  function updateThemeButtons() {
    var isDark = activeTheme() === "dark";
    var label = isDark ? t("theme_to_light") : t("theme_to_dark");
    var ids = ["themeToggleBtn", "themeToggleBtnM"];
    for (var i = 0; i < ids.length; i++) {
      var btn = $(ids[i]);
      if (!btn) continue;
      btn.textContent = label;
    }
    var forms = queryAll(document, "[data-theme-form]");
    for (var f = 0; f < forms.length; f++) {
      var hidden = typeof forms[f].querySelector === "function" ? forms[f].querySelector('input[name="theme"]') : null;
      if (hidden) hidden.value = isDark ? "light" : "dark";
    }
    var metas = queryAll(document, 'meta[name="theme-color"]');
    var wall = WALL_COLORS[isDark ? "dark" : "light"];
    for (var m = 0; m < metas.length; m++) metas[m].content = wall;
  }

  function syncMotionButtons() {
    var paused = Boolean(root && root.dataset && root.dataset.motion === "paused");
    var label = paused ? t("menu_motion_resume") : t("menu_motion_pause");
    var ids = ["motionToggleBtn", "motionToggleBtnM"];
    for (var i = 0; i < ids.length; i++) {
      var btn = $(ids[i]);
      if (!btn) continue;
      btn.setAttribute("aria-pressed", String(paused));
      btn.textContent = label;
    }
  }

  function toggleMotionPause() {
    var nextPaused = !(root && root.dataset && root.dataset.motion === "paused");
    if (root && root.dataset) {
      if (nextPaused) root.dataset.motion = "paused";
      else delete root.dataset.motion;
    }
    try { localStorage.setItem("swarm_motion", nextPaused ? "paused" : "on"); } catch (_e) {}
    if (nextPaused) emitPlay({ kind: "finish_all" });
    syncMotionButtons();
  }

  function closeMoreMenu() {
    var menu = $("moreMenu");
    if (menu && menu.open) menu.open = false;
  }

  try {
    if (typeof localStorage !== "undefined" && localStorage.getItem("swarm_motion") === "paused") {
      root.dataset.motion = "paused";
    }
  } catch (_e) {}
  syncMotionButtons();
  updateThemeButtons();
  if (darkScheme && typeof darkScheme.addEventListener === "function") {
    darkScheme.addEventListener("change", updateThemeButtons);
  }
  if (wideScreen && typeof wideScreen.addEventListener === "function") {
    wideScreen.addEventListener("change", function () {
      applyBoardPipeline({ includeMessages: false });
    });
  }

  document.addEventListener("swarm:drag-end", function () {
    if (!pendingRender) return;
    var incMsgs = pendingIncludeMessages;
    pendingRender = false;
    pendingIncludeMessages = false;
    var diff = diffSnapshot(currentSnap);
    applyBoardPipeline({
      boardChanged: diff.boardChanged,
      newTaskIds: diff.newTaskIds,
      newMsgIds: diff.newMsgIds,
      playEvents: diff.playEvents,
      includeMessages: incMsgs
    });
  });

  document.addEventListener("swarm:bee-filter", function (ev) {
    var detail = ev && ev.detail;
    var name = "";
    if (detail) {
      if (typeof detail.agentName === "string") name = detail.agentName;
      else if (typeof detail.agent === "string") name = detail.agent;
      else if (typeof detail.assignee === "string") name = detail.assignee;
      else if (typeof detail.name === "string") name = detail.name;
    }
    if (name) toggleFocus(name);
  });

  var boardSel = $("boardSelect");
  if (boardSel) {
    boardSel.addEventListener("change", function (e) {
      currentBoardId = e.target.value || null;
      activeRole = "all";
      activeAgent = "";
      cabinetOpen = false;
      closeDrawer();
      loadSnapshot().catch(function (err) { showToast(t("toast_action_failed", { reason: err.message })); });
    });
  }

  var downEl = $("down");
  if (downEl) {
    downEl.addEventListener("click", function (e) {
      var btn = closestOf(e.target, "[data-open]");
      if (btn && btn.dataset && btn.dataset.open) openDrawer(btn.dataset.open, { focus: true });
    });
  }

  var shelfEl = $("shelf");
  if (shelfEl) {
    shelfEl.addEventListener("click", function (e) {
      var cabItem = closestOf(e.target, "[data-cabinet-agent], .cabinet-item[data-agent]");
      if (cabItem && cabItem.dataset) {
        var cabAgent = cabItem.dataset.cabinetAgent || cabItem.dataset.agent;
        if (cabAgent) {
          closeCabinet();
          toggleFocus(cabAgent);
          return;
        }
      }
      var cabBtn = closestOf(e.target, "#cabinetBtn");
      if (cabBtn) {
        cabinetOpen = !cabinetOpen;
        cabBtn.setAttribute("aria-expanded", cabinetOpen ? "true" : "false");
        var pop = typeof shelfEl.querySelector === "function" ? shelfEl.querySelector("#cabinetPop") : null;
        if (pop) pop.hidden = !cabinetOpen;
        return;
      }
      var perch = closestOf(e.target, ".perch[data-agent]");
      if (perch && perch.dataset && perch.dataset.agent) {
        toggleFocus(perch.dataset.agent);
      }
    });
  }

  var searchEl = $("searchInput");
  if (searchEl) {
    searchEl.addEventListener("input", function (e) {
      searchQuery = e.target.value || "";
      applyBoardPipeline({ includeMessages: false });
    });
  }

  var clearBtn = $("clearFiltersBtn");
  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      searchQuery = "";
      activeRole = "all";
      activeAgent = "";
      if (searchEl) searchEl.value = "";
      announce("");
      applyBoardPipeline({ includeMessages: false });
    });
  }

  var roleWrap = $("roleFilters");
  if (roleWrap) {
    roleWrap.addEventListener("click", function (e) {
      var btn = closestOf(e.target, "[data-role]");
      if (!btn || !btn.dataset) return;
      activeRole = btn.dataset.role || "all";
      applyBoardPipeline({ includeMessages: false });
    });
  }

  var focusNoteEl = $("focusNote");
  if (focusNoteEl) {
    focusNoteEl.addEventListener("click", function (e) {
      if (closestOf(e.target, "#clearFocus") && activeAgent) {
        toggleFocus(activeAgent);
      }
    });
  }

  var kanbanEl = $("kanban");
  if (kanbanEl) {
    kanbanEl.addEventListener("click", function (e) {
      var bee = closestOf(e.target, ".pad .bee[data-bee]");
      if (bee && bee.dataset && bee.dataset.bee) {
        toggleFocus(bee.dataset.bee);
        return;
      }
      var laneHead = closestOf(e.target, ".lane-head");
      if (laneHead && wideScreen.matches) {
        if (typeof e.preventDefault === "function") e.preventDefault();
        return;
      }
      var openBtn = closestOf(e.target, ".card-open");
      if (openBtn) {
        var card = closestOf(openBtn, "[data-task-id]");
        if (card && card.dataset && card.dataset.taskId) openDrawer(card.dataset.taskId, { focus: true });
        return;
      }
      var fallbackCard = closestOf(e.target, "[data-task-id]");
      if (fallbackCard && fallbackCard.dataset && fallbackCard.dataset.taskId) {
        openDrawer(fallbackCard.dataset.taskId, { focus: true });
      }
    });

    kanbanEl.addEventListener("toggle", function (e) {
      var lane = closestOf(e.target, ".lane[data-lane]");
      if (lane && lane.dataset && lane.dataset.lane && !wideScreen.matches) {
        closedLanes[lane.dataset.lane] = !lane.open;
      }
    }, true);
  }

  var viewbarEl = $("viewbar");
  if (viewbarEl) {
    viewbarEl.addEventListener("click", function (e) {
      var tab = closestOf(e.target, ".seg [role=tab]");
      if (tab && tab.dataset) setMobileView(tab.dataset.view || tab.dataset.tab || "board");
    });
  }

  var msgListEl = $("msgList");
  if (msgListEl) {
    msgListEl.addEventListener("click", function (e) {
      var taskBtn = closestOf(e.target, "[data-open], [data-open-task]");
      if (taskBtn && taskBtn.dataset) {
        var tid = taskBtn.dataset.open || taskBtn.dataset.openTask;
        if (tid) { openDrawer(tid, { focus: true }); return; }
      }
      var toggleBtn = closestOf(e.target, "[data-toggle-msg]");
      if (toggleBtn && toggleBtn.dataset) {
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
      var openTaskBtn = closestOf(e.target, "[data-open], [data-open-task]");
      if (openTaskBtn && openTaskBtn.dataset) {
        var tid = openTaskBtn.dataset.open || openTaskBtn.dataset.openTask;
        if (tid) { openDrawer(tid, { focus: true }); return; }
      }

      var statusBtn = closestOf(e.target, "[data-set-status]");
      if (statusBtn && statusBtn.dataset && selectedTaskId) {
        var nextStatus = statusBtn.dataset.setStatus;
        patchTask(selectedTaskId, { status: nextStatus }, t("toast_status_updated", { status: statusLabel(nextStatus) }));
        return;
      }

      var copyArtBtn = closestOf(e.target, "[data-copy-artifact]");
      if (copyArtBtn && copyArtBtn.dataset && selectedTaskId && currentSnap) {
        var idx = Number(copyArtBtn.dataset.copyArtifact);
        var tasks = currentSnap.tasks || [];
        var tk = null;
        for (var i = 0; i < tasks.length; i++) {
          if (tasks[i].id === selectedTaskId) { tk = tasks[i]; break; }
        }
        if (tk && tk.artifacts && tk.artifacts[idx]) copyText(tk.artifacts[idx]);
        return;
      }

      var actBtn = closestOf(e.target, "[data-drawer-action]");
      if (!actBtn || !actBtn.dataset) return;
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
        if (ed && typeof ed.focus === "function") ed.focus();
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

  var drawerGrab = $("drawerGrab");
  if (drawerGrab && drawerEl) {
    var grabY0 = 0;
    var grabDy = 0;
    var grabActive = false;
    drawerGrab.addEventListener("pointerdown", function (e) {
      grabActive = true;
      grabY0 = e.clientY || 0;
      grabDy = 0;
      if (drawerEl.classList) drawerEl.classList.add("dragging");
      if (typeof drawerGrab.setPointerCapture === "function" && e.pointerId !== undefined) {
        try { drawerGrab.setPointerCapture(e.pointerId); } catch (_e) {}
      }
    });
    drawerGrab.addEventListener("pointermove", function (e) {
      if (!grabActive) return;
      grabDy = (e.clientY || 0) - grabY0;
      if (drawerEl.style) drawerEl.style.transform = "translateY(" + Math.max(-24, grabDy) + "px)";
    });
    function endGrab() {
      if (!grabActive) return;
      grabActive = false;
      if (drawerEl.classList) drawerEl.classList.remove("dragging");
      if (drawerEl.style) drawerEl.style.transform = "";
      if (grabDy > 110) closeDrawer();
      else if (grabDy < -40 && drawerEl.classList) drawerEl.classList.add("full");
      else if (Math.abs(grabDy) < 6) toggleClass(drawerEl, "full", !(drawerEl.classList && drawerEl.classList.contains("full")));
    }
    drawerGrab.addEventListener("pointerup", endGrab);
    drawerGrab.addEventListener("pointercancel", endGrab);
  }

  var backdrop = $("drawerBackdrop");
  if (backdrop) backdrop.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", function (e) {
    if (!e || e.key !== "Escape") return;
    if (selectedTaskId) { closeDrawer(); return; }
    if (comboOpen) { closeCombo(); return; }
    if (cabinetOpen) { closeCabinet(); return; }
    if (activeAgent) { toggleFocus(activeAgent); }
  });

  function handleGlobalOutside(e) {
    var target = e && e.target;
    if (comboOpen) {
      var comboEl = $("msgToCombo");
      var toRow = comboEl && typeof comboEl.querySelector === "function" ? comboEl.querySelector(".to-row") : null;
      var toHost = toRow || comboEl;
      var listbox = $("msgToListbox");
      var inTo = Boolean(toHost && typeof toHost.contains === "function" && toHost.contains(target));
      var inList = Boolean(listbox && typeof listbox.contains === "function" && listbox.contains(target));
      if (!inTo && !inList) closeCombo();
    }
    if (cabinetOpen) {
      var shelf = $("shelf");
      var cabWrap = shelf && typeof shelf.querySelector === "function" ? shelf.querySelector("#cabinetWrap") : null;
      if (!cabWrap || (typeof cabWrap.contains === "function" && !cabWrap.contains(target))) {
        closeCabinet();
      }
    }
    var menu = $("moreMenu");
    if (menu && menu.open && typeof menu.contains === "function" && !menu.contains(target)) {
      menu.open = false;
    }
  }
  document.addEventListener("pointerdown", handleGlobalOutside);
  document.addEventListener("mousedown", handleGlobalOutside);

  var newBoardBtn = $("newBoardBtn");
  var boardDlg = $("boardDlg");
  if (newBoardBtn && boardDlg) {
    newBoardBtn.addEventListener("click", function () {
      closeMoreMenu();
      if (typeof boardDlg.showModal === "function") boardDlg.showModal();
    });
  }
  var boardCancelBtn = $("boardCancelBtn");
  if (boardCancelBtn && boardDlg) {
    boardCancelBtn.addEventListener("click", function () {
      if (typeof boardDlg.close === "function") boardDlg.close();
    });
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
        if (typeof boardDlg.close === "function") boardDlg.close();
        await loadBoards(b.id);
        showToast(t("toast_board_created", { id: b.id }));
      } catch (err) {
        showToast(t("toast_action_failed", { reason: err.message }));
      }
    });
  }

  var dispatchDlg = $("dispatchDlg");
  function openDispatchDialog() {
    if (!currentBoardId) { showToast(t("toast_create_board_first")); return; }
    if (dispatchDlg && typeof dispatchDlg.showModal === "function") dispatchDlg.showModal();
  }
  var newTaskBtn = $("newTaskBtn");
  if (newTaskBtn) newTaskBtn.addEventListener("click", openDispatchDialog);
  var newTaskBtnM = $("newTaskBtnM");
  if (newTaskBtnM) newTaskBtnM.addEventListener("click", openDispatchDialog);

  var sendMailCheck = $("tSendMail");
  var dispatchSubmitBtn = $("dispatchSubmitBtn");
  if (sendMailCheck && dispatchSubmitBtn) {
    sendMailCheck.addEventListener("change", function () {
      dispatchSubmitBtn.textContent = (sendMailCheck.checked && SMTP_CONFIGURED)
        ? t("dlg_task_submit_email")
        : t("dlg_task_submit");
    });
  }
  var dispatchCancelBtn = $("dispatchCancelBtn");
  if (dispatchCancelBtn && dispatchDlg) {
    dispatchCancelBtn.addEventListener("click", function () {
      if (typeof dispatchDlg.close === "function") dispatchDlg.close();
    });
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
        if (typeof dispatchDlg.close === "function") dispatchDlg.close();
        await loadBoards(currentBoardId);
        showToast(res.email_sent ? t("toast_task_dispatched") : t("toast_task_created"));
      } catch (err) {
        showToast(t("toast_action_failed", { reason: err.message }));
      }
    });
  }

  var msgToInput = $("msgTo");
  var msgToListbox = $("msgToListbox");
  var msgToCombo = $("msgToCombo");
  if (msgToCombo && msgToInput) {
    msgToCombo.addEventListener("click", function (e) {
      if (closestOf(e.target, ".to-row") && e.target !== msgToInput && typeof msgToInput.focus === "function") {
        msgToInput.focus();
      }
    });
  }
  if (msgToInput && msgToListbox) {
    msgToInput.addEventListener("focus", function () {
      openCombo(false);
      if (typeof msgToInput.select === "function") msgToInput.select();
    });
    msgToInput.addEventListener("click", function () {
      if (!comboOpen) openCombo(false);
    });
    msgToInput.addEventListener("input", function () {
      comboQuery = msgToInput.value || "";
      comboActiveIndex = 0;
      openCombo(true);
      renderToStatus();
    });
    msgToInput.addEventListener("blur", function () {
      setTimeout(function () {
        if (document.activeElement !== msgToInput) {
          closeCombo();
          renderToStatus();
        }
      }, 0);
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
      } else if (key === "Enter" || key === "Tab") {
        if (comboOpen && comboActiveIndex >= 0 && comboVisibleOptions[comboActiveIndex]) {
          if (typeof e.preventDefault === "function") e.preventDefault();
          selectComboOption(comboVisibleOptions[comboActiveIndex].value, true);
        } else if (key === "Tab" && comboOpen) {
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
      var opt = closestOf(e && e.target, '[role="option"]');
      if (isMouseDown && typeof e.preventDefault === "function") e.preventDefault();
      if (!opt) return;
      var val = opt.dataset && opt.dataset.comboValue
        ? opt.dataset.comboValue
        : (typeof opt.getAttribute === "function" ? opt.getAttribute("data-combo-value") : "");
      if (val) selectComboOption(val, true);
    }

    msgToListbox.addEventListener("mousedown", function (e) { handleOptionPick(e, true); });
    msgToListbox.addEventListener("click", function (e) { handleOptionPick(e, false); });
  }

  var msgTextEl = $("msgText");
  function growMsgText() {
    if (!msgTextEl || !msgTextEl.style) return;
    msgTextEl.style.height = "auto";
    if (typeof msgTextEl.scrollHeight === "number" && msgTextEl.scrollHeight > 0) {
      msgTextEl.style.height = Math.min(msgTextEl.scrollHeight + 2, 128) + "px";
    }
  }

  async function submitMessage() {
    closeCombo();
    if (!currentBoardId) return;
    var toEl = $("msgTo");
    var textEl = $("msgText");
    if (!textEl) return;
    var content = String(textEl.value || "").trim();
    if (!content) return;
    var rawTo = toEl && toEl.value ? toEl.value.trim() : "@all";
    var to = normalizeRecipientHandle(rawTo || "@all") || "@all";
    var mention = content.match(/\bT-\d+\b/);
    var taskId = mention ? mention[0] : null;
    try {
      await api("/api/boards/" + encodeURIComponent(currentBoardId) + "/messages", {
        method: "POST",
        body: JSON.stringify({ from: "@human", to: to, content: content, task_id: taskId })
      });
      textEl.value = "";
      growMsgText();
      showToast(t("toast_msg_sent", { to: to }));
      await loadSnapshot();
    } catch (err) {
      showToast(t("toast_action_failed", { reason: err.message }));
    }
  }

  if (msgTextEl) {
    msgTextEl.addEventListener("input", growMsgText);
    msgTextEl.addEventListener("keydown", function (e) {
      if (e && e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        if (typeof e.preventDefault === "function") e.preventDefault();
        submitMessage();
      }
    });
  }

  var msgForm = $("msgForm");
  if (msgForm) {
    msgForm.addEventListener("submit", function (e) {
      e.preventDefault();
      submitMessage();
    });
  }

  var themeForms = queryAll(document, "[data-theme-form]");
  for (var tf = 0; tf < themeForms.length; tf++) {
    (function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        closeMoreMenu();
        var btn = typeof form.querySelector === "function" ? form.querySelector("button") : null;
        var rect = btn && typeof btn.getBoundingClientRect === "function"
          ? btn.getBoundingClientRect()
          : { left: (typeof window !== "undefined" ? window.innerWidth || 1200 : 1200) - 40, top: 24, width: 0, height: 0 };
        var next = activeTheme() === "dark" ? "light" : "dark";
        var apply = function () {
          root.dataset.theme = next;
          updateThemeButtons();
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
    })(themeForms[tf]);
  }

  var motionToggleBtn = $("motionToggleBtn");
  if (motionToggleBtn) motionToggleBtn.addEventListener("click", toggleMotionPause);
  var motionToggleBtnM = $("motionToggleBtnM");
  if (motionToggleBtnM) {
    motionToggleBtnM.addEventListener("click", function () {
      toggleMotionPause();
      closeMoreMenu();
    });
  }

  var copyMcpBtn = $("copyMcpBtn");
  if (copyMcpBtn) {
    copyMcpBtn.addEventListener("click", function () {
      var ep = $("menuMcpEndpoint");
      if (ep && ep.textContent) copyText(ep.textContent.trim());
    });
  }

  function stopFallbackPoll() {
    if (pollTimer && typeof clearInterval === "function") {
      clearInterval(pollTimer);
    }
    pollTimer = 0;
  }

  function startFallbackPoll() {
    if (pollTimer || typeof setInterval !== "function") return;
    pollTimer = setInterval(function () {
      if (reconnecting) {
        loadBoards(currentBoardId).catch(function () {});
      } else {
        stopFallbackPoll();
      }
    }, 30000);
  }

  function connectSse() {
    if (typeof EventSource !== "function") return;
    var es = new EventSource("/api/events");
    es.onopen = function () {
      reconnecting = false;
      stopFallbackPoll();
      renderLive();
    };
    es.onerror = function () {
      reconnecting = true;
      renderLive();
      startFallbackPoll();
    };
    es.onmessage = function () {
      reconnecting = false;
      stopFallbackPoll();
      loadBoards(currentBoardId).catch(function () {});
    };
  }

  if (typeof setInterval === "function") {
    setInterval(renderLive, 1000);
  }

  seedDiffBaseline(currentSnap);
  setMobileView("board");
  applyBoardPipeline({ boardChanged: true, includeMessages: true });
  connectSse();
})();
`;
