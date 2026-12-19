import { BEE_SVG, HIVE_SVG, HUMAN_SVG } from "./bee-state.js";

export const PLAY_TEMPLATES: string =
  '<template id="swarm-play-templates" aria-hidden="true">' +
  `<span class="bee" data-state="resting" aria-hidden="true">${BEE_SVG}</span>` +
  `<span class="tpl-hive" aria-hidden="true">${HIVE_SVG}</span>` +
  `<span class="tpl-human" aria-hidden="true">${HUMAN_SVG}</span>` +
  "</template>";

export const PLAY_CLIENT: string = String.raw`
(function () {
  "use strict";

  var win = typeof window !== "undefined" ? window : null;
  var root = document.documentElement;
  var BEE_SELECTOR = ".pad .bee[data-bee], .perch-slot .bee[data-bee]";
  var IGNORED_SCROLL_IDS = {
    msgList: true,
    msgToListbox: true,
    drawerBody: true,
    cabinetPop: true
  };
  var STATE_RULES = [
    { status: "blocked", state: "blocked" },
    { status: "in_progress", state: "working" },
    { status: "claimed", state: "claimed" },
    { status: "review", state: "review" }
  ];

  function safeMatchMedia(query) {
    if (win && typeof win.matchMedia === "function") return win.matchMedia(query);
    if (typeof matchMedia === "function") return matchMedia(query);
    return { matches: false };
  }

  var reducedMotion = safeMatchMedia("(prefers-reduced-motion: reduce)");
  var finePointer = safeMatchMedia("(hover: hover) and (pointer: fine)");

  function nowMs() {
    if (typeof performance !== "undefined" && performance && typeof performance.now === "function") {
      return performance.now();
    }
    return Date.now();
  }

  function viewportWidth() {
    return win && typeof win.innerWidth === "number" ? win.innerWidth : 1280;
  }

  function viewportHeight() {
    return win && typeof win.innerHeight === "number" ? win.innerHeight : 800;
  }

  function rnd(min, max) {
    return min + Math.random() * (max - min);
  }

  function getById(id) {
    return typeof document.getElementById === "function" ? document.getElementById(id) : null;
  }

  function queryOne(selector) {
    return typeof document.querySelector === "function" ? document.querySelector(selector) : null;
  }

  function queryAll(selector) {
    if (typeof document.querySelectorAll !== "function") return [];
    return Array.prototype.slice.call(document.querySelectorAll(selector));
  }

  function on(target, eventName, handler, opts) {
    if (target && typeof target.addEventListener === "function") {
      target.addEventListener(eventName, handler, opts);
    }
  }

  function off(target, eventName, handler, opts) {
    if (target && typeof target.removeEventListener === "function") {
      target.removeEventListener(eventName, handler, opts);
    }
  }

  function addClass(el, cls) {
    if (!el || !cls) return;
    if (el.classList && typeof el.classList.add === "function") {
      el.classList.add(cls);
      return;
    }
    var current = String(el.className || "");
    if ((" " + current + " ").indexOf(" " + cls + " ") === -1) {
      el.className = (current + " " + cls).trim();
    }
  }

  function removeClass(el, cls) {
    if (!el || !cls) return;
    if (el.classList && typeof el.classList.remove === "function") {
      el.classList.remove(cls);
      return;
    }
    var parts = String(el.className || "").split(/\s+/);
    var kept = [];
    for (var i = 0; i < parts.length; i++) {
      if (parts[i] && parts[i] !== cls) kept.push(parts[i]);
    }
    el.className = kept.join(" ");
  }

  function setDataState(el, value) {
    if (!el) return;
    if (el.dataset) el.dataset.state = value;
    if (typeof el.setAttribute === "function") el.setAttribute("data-state", value);
  }

  function removeNode(node) {
    if (!node) return;
    if (node.parentNode && typeof node.parentNode.removeChild === "function") {
      node.parentNode.removeChild(node);
    } else if (typeof node.remove === "function") {
      node.remove();
    }
  }

  function safeAnimate(el, frames, opts) {
    if (!el || typeof el.animate !== "function") return null;
    try {
      return el.animate(frames, opts);
    } catch (_err) {
      return null;
    }
  }

  function setTimeoutRaw(fn, ms) {
    if (win && typeof win.setTimeout === "function") return win.setTimeout(fn, ms);
    if (typeof setTimeout === "function") return setTimeout(fn, ms);
    return 0;
  }

  function clearTimeoutRaw(id) {
    if (win && typeof win.clearTimeout === "function") {
      win.clearTimeout(id);
    } else if (typeof clearTimeout === "function") {
      clearTimeout(id);
    }
  }

  function dispatchDocumentEvent(type, detail) {
    if (typeof document.dispatchEvent !== "function") return;
    var EventCtor = typeof CustomEvent === "function"
      ? CustomEvent
      : (win && typeof win.CustomEvent === "function" ? win.CustomEvent : null);
    if (EventCtor) {
      document.dispatchEvent(new EventCtor(type, detail !== undefined ? { detail: detail } : undefined));
    } else {
      document.dispatchEvent({ type: type, detail: detail });
    }
  }

  function tpl(selector) {
    var host = getById("swarm-play-templates");
    if (!host || !host.content || typeof host.content.querySelector !== "function") return null;
    var node = host.content.querySelector(selector);
    return node && typeof node.cloneNode === "function" ? node.cloneNode(true) : null;
  }

  function rectOf(el) {
    if (!el || typeof el.getBoundingClientRect !== "function") return null;
    var r = el.getBoundingClientRect();
    if (!r) return null;
    var left = typeof r.left === "number" ? r.left : 0;
    var top = typeof r.top === "number" ? r.top : 0;
    var width = typeof r.width === "number" ? r.width : 0;
    var height = typeof r.height === "number" ? r.height : 0;
    var right = typeof r.right === "number" ? r.right : left + width;
    var bottom = typeof r.bottom === "number" ? r.bottom : top + height;
    return { left: left, top: top, width: width, height: height, right: right, bottom: bottom };
  }

  function centerOf(el) {
    var r = rectOf(el);
    if (!r) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  }

  function normalizeHandle(value) {
    if (!value) return "";
    return String(value).trim().replace(/^@+/, "").toLowerCase();
  }

  function displayHandle(name) {
    var raw = String(name || "");
    if (!raw) return "";
    return raw.charAt(0) === "@" ? raw : "@" + raw;
  }

  function formatString(template, vars) {
    var text = String(template || "");
    if (!vars) return text;
    var keys = Object.keys(vars);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      text = text.split("{" + k + "}").join(String(vars[k]));
    }
    return text;
  }

  var fx = getById("fx");
  if (!fx && typeof document.createElement === "function") {
    fx = document.createElement("div");
    fx.id = "fx";
    if (typeof fx.setAttribute === "function") fx.setAttribute("aria-hidden", "true");
    if (document.body && typeof document.body.appendChild === "function") {
      document.body.appendChild(fx);
    }
  }

  var strings = {};
  var latestAgents = [];
  var latestTasks = [];
  var latestStatuses = Object.create(null);
  var paletteByName = Object.create(null);
  var paletteByNorm = Object.create(null);

  try {
    var bootNode = getById("swarm-boot");
    if (bootNode && bootNode.textContent) {
      var parsedBoot = JSON.parse(bootNode.textContent);
      if (parsedBoot && parsedBoot.strings) strings = parsedBoot.strings;
      if (parsedBoot && parsedBoot.initial && parsedBoot.initial.snapshot) {
        var snap = parsedBoot.initial.snapshot;
        if (Array.isArray(snap.agents)) latestAgents = snap.agents;
        if (Array.isArray(snap.tasks)) latestTasks = snap.tasks;
      }
    }
  } catch (_bootErr) {}

  var flights = new Set();
  var timers = new Set();
  var hiddenTargets = new Set();
  var quietUntil = 0;
  var lastPartyByBoard = Object.create(null);
  var themeTransitioning = false;
  var dragging = false;
  var hoverBee = null;
  var hoverCard = null;

  function scheduleTimer(fn, ms) {
    var id = setTimeoutRaw(function () {
      timers.delete(id);
      fn();
    }, ms);
    if (id) timers.add(id);
    return id;
  }

  function motionAllowed() {
    var motion = root && root.dataset ? root.dataset.motion : "";
    return !reducedMotion.matches && motion !== "reduced" && motion !== "paused" && !document.hidden;
  }

  function canPlay(el) {
    if (!motionAllowed()) return false;
    if (!el) return true;
    var r = rectOf(el);
    if (!r) return false;
    return r.width > 0 && r.bottom > 0 && r.top < viewportHeight() && r.right > 0 && r.left < viewportWidth();
  }

  function isMoreRecentTask(candidate, current) {
    var candTs = Date.parse(candidate.updated_at || "");
    var currTs = Date.parse(current.updated_at || "");
    if (isFinite(candTs) && isFinite(currTs) && candTs !== currTs) {
      return candTs > currTs;
    }
    return String(candidate.updated_at || "") > String(current.updated_at || "");
  }

  function str(key, fallback) {
    return strings && strings[key] ? strings[key] : fallback;
  }

  function seenMinutesFor(agent, status) {
    if (status && typeof status.seenMinutes === "number" && isFinite(status.seenMinutes)) {
      return Math.max(0, Math.floor(status.seenMinutes));
    }
    if (!agent) return 0;
    if (typeof agent.seen === "number" && isFinite(agent.seen)) return Math.max(0, Math.floor(agent.seen));
    if (agent.last_seen) {
      var ts = Date.parse(agent.last_seen);
      if (isFinite(ts)) {
        return Math.max(0, Math.floor((Date.now() - ts) / 60000));
      }
    }
    return 0;
  }

  function deriveStatuses(agents, tasks) {
    var out = Object.create(null);
    for (var i = 0; i < agents.length; i++) {
      var agent = agents[i];
      if (!agent || !agent.name) continue;
      var norm = normalizeHandle(agent.name);
      var assigned = [];
      for (var t = 0; t < tasks.length; t++) {
        var task = tasks[t];
        if (!task) continue;
        if (task.assignee === agent.name || (norm && normalizeHandle(task.assignee) === norm)) {
          assigned.push(task);
        }
      }
      var chosen = null;
      var chosenState = "";
      for (var r = 0; r < STATE_RULES.length && !chosen; r++) {
        var rule = STATE_RULES[r];
        for (var j = 0; j < assigned.length; j++) {
          if (assigned[j].status !== rule.status) continue;
          if (!chosen || isMoreRecentTask(assigned[j], chosen)) {
            chosen = assigned[j];
            chosenState = rule.state;
          }
        }
      }
      var palette = typeof agent.palette === "number" ? agent.palette % 6 : i % 6;
      if (chosen) {
        out[agent.name] = {
          agentName: agent.name,
          role: agent.role || "worker",
          state: chosenState,
          taskId: chosen.id,
          taskTitle: chosen.title || null,
          paletteIndex: palette
        };
      } else {
        var mins = seenMinutesFor(agent);
        out[agent.name] = {
          agentName: agent.name,
          role: agent.role || "worker",
          state: mins > 15 ? "offline" : "resting",
          taskId: null,
          taskTitle: null,
          paletteIndex: palette
        };
      }
    }
    return out;
  }

  function normalizeStatuses(rawStatuses, agents, tasks) {
    var out = Object.create(null);
    if (Array.isArray(rawStatuses)) {
      for (var i = 0; i < rawStatuses.length; i++) {
        var item = rawStatuses[i];
        var key = item && (item.agentName || item.name);
        if (key) out[key] = item;
      }
      return out;
    }
    if (rawStatuses && typeof rawStatuses === "object") {
      var keys = Object.keys(rawStatuses);
      for (var k = 0; k < keys.length; k++) {
        out[keys[k]] = rawStatuses[keys[k]];
      }
      return out;
    }
    return deriveStatuses(agents, tasks);
  }

  function rebuildPalettes(agents, statuses) {
    paletteByName = Object.create(null);
    paletteByNorm = Object.create(null);
    for (var i = 0; i < agents.length; i++) {
      var agent = agents[i];
      if (!agent || !agent.name) continue;
      var st = statuses[agent.name];
      var idx = typeof agent.palette === "number"
        ? agent.palette % 6
        : (st && typeof st.paletteIndex === "number" ? st.paletteIndex % 6 : i % 6);
      paletteByName[agent.name] = idx;
      var norm = normalizeHandle(agent.name);
      if (norm) paletteByNorm[norm] = idx;
    }
  }

  if (latestAgents.length > 0) {
    latestStatuses = deriveStatuses(latestAgents, latestTasks);
    rebuildPalettes(latestAgents, latestStatuses);
  }

  function paletteFor(name, el) {
    if (typeof paletteByName[name] === "number") return paletteByName[name];
    var norm = normalizeHandle(name);
    if (norm && typeof paletteByNorm[norm] === "number") return paletteByNorm[norm];
    if (el && el.className) {
      var match = String(el.className).match(/\bbee-p([0-5])\b/);
      if (match) return Number(match[1]);
    }
    return 0;
  }

  function agentOf(name) {
    var norm = normalizeHandle(name);
    for (var i = 0; i < latestAgents.length; i++) {
      var agent = latestAgents[i];
      if (!agent) continue;
      if (agent.name === name || (norm && normalizeHandle(agent.name) === norm)) return agent;
    }
    return null;
  }

  function taskOf(id) {
    if (!id) return null;
    for (var i = 0; i < latestTasks.length; i++) {
      if (latestTasks[i] && latestTasks[i].id === id) return latestTasks[i];
    }
    return null;
  }

  function statusOf(name) {
    if (latestStatuses[name]) return latestStatuses[name];
    var norm = normalizeHandle(name);
    var keys = Object.keys(latestStatuses);
    for (var i = 0; i < keys.length; i++) {
      if (normalizeHandle(keys[i]) === norm) return latestStatuses[keys[i]];
    }
    return null;
  }

  function liveBees() {
    var map = Object.create(null);
    var nodes = queryAll(BEE_SELECTOR);
    for (var i = 0; i < nodes.length; i++) {
      var b = nodes[i];
      var name = b && b.dataset ? b.dataset.bee : "";
      if (name) map[name] = b;
    }
    return map;
  }

  function findLiveBee(handle, beesMap) {
    if (!handle) return null;
    var bees = beesMap || liveBees();
    if (bees[handle]) return bees[handle];
    var norm = normalizeHandle(handle);
    if (!norm) return null;
    var keys = Object.keys(bees);
    for (var i = 0; i < keys.length; i++) {
      if (normalizeHandle(keys[i]) === norm) return bees[keys[i]];
    }
    return null;
  }

  function quad(a, c, b, k) {
    var u = 1 - k;
    return {
      x: u * u * a.x + 2 * u * k * c.x + k * k * b.x,
      y: u * u * a.y + 2 * u * k * c.y + k * k * b.y
    };
  }

  function easeInOut(k) {
    return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  }

  function arcFor(a, b) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var dist = Math.hypot(dx, dy);
    var lift = Math.min(150, 36 + dist * 0.28);
    return {
      c: { x: a.x + dx * 0.5 - dy * 0.12, y: Math.min(a.y, b.y) - lift },
      dist: dist
    };
  }

  function spawn(cls) {
    if (!fx || typeof document.createElement !== "function") return null;
    var node = document.createElement("i");
    node.className = cls;
    if (typeof node.setAttribute === "function") node.setAttribute("aria-hidden", "true");
    if (typeof fx.appendChild === "function") fx.appendChild(node);
    return node;
  }

  function gone(node, animation) {
    if (!animation) {
      removeNode(node);
      return;
    }
    var cleanup = function () { removeNode(node); };
    animation.onfinish = cleanup;
    animation.oncancel = cleanup;
  }

  function revealAllHiddenBees() {
    hiddenTargets.forEach(function (el) {
      if (el && el.style) el.style.visibility = "";
    });
    hiddenTargets.clear();
    var nodes = queryAll(BEE_SELECTOR);
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i] && nodes[i].style && nodes[i].style.visibility === "hidden") {
        nodes[i].style.visibility = "";
      }
    }
  }

  function finishAll() {
    timers.forEach(function (id) {
      clearTimeoutRaw(id);
    });
    timers.clear();

    var active = [];
    flights.forEach(function (f) {
      active.push(f);
    });
    flights.clear();
    for (var i = 0; i < active.length; i++) {
      try {
        active[i].finish();
      } catch (_err) {}
    }

    if (fx) {
      while (fx.firstChild) {
        removeNode(fx.firstChild);
      }
      var leftovers = queryAll("#fx > *");
      for (var j = 0; j < leftovers.length; j++) {
        removeNode(leftovers[j]);
      }
    }

    revealAllHiddenBees();
  }

  function trail(a, c, b, duration) {
    var n = Math.min(34, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 13));
    for (var i = 2; i < n - 1; i++) {
      var k = i / n;
      var p = quad(a, c, b, easeInOut(k));
      var dot = spawn("dot");
      if (!dot) break;
      if (dot.style) dot.style.transform = "translate(" + p.x + "px," + p.y + "px)";
      gone(
        dot,
        safeAnimate(
          dot,
          [{ opacity: 0 }, { opacity: 0.85, offset: 0.04 }, { opacity: 0 }],
          { duration: 760, delay: k * duration, fill: "backwards", easing: "ease-in" }
        )
      );
    }
  }

  function land(el) {
    if (!el || !canPlay(el)) return;
    safeAnimate(
      el,
      [
        { transform: "translateY(-2px) scale(1.12, 0.86)" },
        { transform: "scale(0.95, 1.06)", offset: 0.55 },
        { transform: "none" }
      ],
      { duration: 340, easing: "ease-out" }
    );
  }

  function hop(el, height) {
    if (!el || !canPlay(el)) return;
    var h = typeof height === "number" && height > 0 ? height : 10;
    safeAnimate(
      el,
      [
        { transform: "none", easing: "cubic-bezier(.2,.7,.4,1)" },
        { transform: "translateY(-" + h + "px)", easing: "cubic-bezier(.6,0,.8,.4)" },
        { transform: "none" }
      ],
      { duration: 300 }
    );
  }

  function waggle(el, delay) {
    if (!el || !canPlay(el)) return;
    safeAnimate(
      el,
      [
        { transform: "none" },
        { transform: "translateY(-4px) rotate(-12deg)" },
        { transform: "translateY(-4px) rotate(12deg)" },
        { transform: "translateY(-2px) rotate(-8deg)" },
        { transform: "none" }
      ],
      { duration: 560, delay: delay || 0, easing: "ease-in-out" }
    );
  }

  function sparks(el) {
    if (!el || !canPlay(el)) return;
    var c = centerOf(el);
    if (!c) return;
    for (var i = 0; i < 6; i++) {
      var angle = -Math.PI / 2 + (i - 2.5) * 0.42;
      var deg = (angle * 180) / Math.PI;
      var s = spawn("spark");
      if (!s) break;
      gone(
        s,
        safeAnimate(
          s,
          [
            {
              transform:
                "translate(" +
                (c.x + Math.cos(angle) * 10) +
                "px," +
                (c.y - 4 + Math.sin(angle) * 10) +
                "px) rotate(" +
                deg +
                "deg) scaleX(.4)",
              opacity: 1
            },
            {
              transform:
                "translate(" +
                (c.x + Math.cos(angle) * 28) +
                "px," +
                (c.y - 4 + Math.sin(angle) * 28) +
                "px) rotate(" +
                deg +
                "deg)",
              opacity: 0
            }
          ],
          { duration: 480, easing: "cubic-bezier(.1,.8,.3,1)" }
        )
      );
    }
  }

  function pollenBurst(c) {
    if (!c || !motionAllowed()) return;
    for (var i = 0; i < 7; i++) {
      var g = spawn("grain");
      if (!g) break;
      var x = c.x + rnd(-26, 26);
      var y = c.y + rnd(-26, -8);
      gone(
        g,
        safeAnimate(
          g,
          [
            { transform: "translate(" + c.x + "px," + c.y + "px) scale(.6)", opacity: 1 },
            { transform: "translate(" + x + "px," + y + "px) scale(1)", opacity: 1, offset: 0.4 },
            { transform: "translate(" + x + "px," + (y + 22) + "px) scale(.8)", opacity: 0 }
          ],
          { duration: rnd(560, 760), easing: "cubic-bezier(.2,.7,.4,1)" }
        )
      );
    }
  }

  function flyBee(name, from, toEl, to) {
    if (!toEl || !from || !to || !fx || !canPlay(toEl)) {
      if (toEl && toEl.style) toEl.style.visibility = "";
      hiddenTargets.delete(toEl);
      return;
    }

    var arc = arcFor(from, to);
    var duration = Math.min(950, 460 + arc.dist * 0.4);
    var ghost = tpl(".bee");
    if (!ghost && typeof document.createElement === "function") {
      ghost = document.createElement("span");
      ghost.className = "bee";
    }
    if (!ghost) {
      if (toEl.style) toEl.style.visibility = "";
      hiddenTargets.delete(toEl);
      return;
    }

    var palette = paletteFor(name, toEl);
    var left = to.x < from.x;
    ghost.className = "bee bee-p" + palette + (left ? " face-left" : "");
    setDataState(ghost, "flying");
    if (typeof ghost.setAttribute === "function") ghost.setAttribute("aria-hidden", "true");

    var toW = typeof to.w === "number" && to.w > 0 ? to.w : 34;
    var toH = typeof to.h === "number" && to.h > 0 ? to.h : 26;
    var fromW = typeof from.w === "number" && from.w > 0 ? from.w : toW;
    if (ghost.style && typeof ghost.style.setProperty === "function") {
      ghost.style.setProperty("--bee-size", toW + "px");
    }
    if (typeof fx.appendChild === "function") fx.appendChild(ghost);

    var startScale = fromW / toW;
    var frames = [];
    for (var i = 0; i <= 30; i++) {
      var k = i / 30;
      var p = quad(from, arc.c, to, easeInOut(k));
      var tilt = (left ? 1 : -1) * 12 * Math.sin(Math.PI * k) * (k < 0.5 ? 1 : -0.6);
      var scale = startScale + (1 - startScale) * k;
      frames.push({
        transform:
          "translate(" +
          (p.x - toW / 2) +
          "px," +
          (p.y - toH / 2) +
          "px) rotate(" +
          tilt +
          "deg) scale(" +
          scale +
          ")"
      });
    }

    if (toEl.style) toEl.style.visibility = "hidden";
    hiddenTargets.add(toEl);

    var animation = safeAnimate(ghost, frames, { duration: duration, easing: "linear", fill: "forwards" });
    if (!animation) {
      removeNode(ghost);
      if (toEl.style) toEl.style.visibility = "";
      hiddenTargets.delete(toEl);
      return;
    }

    trail(from, arc.c, to, duration);

    var settled = false;
    function settle(shouldLand) {
      if (settled) return;
      settled = true;
      flights.delete(flight);
      removeNode(ghost);
      if (toEl.style) toEl.style.visibility = "";
      hiddenTargets.delete(toEl);
      if (shouldLand) land(toEl);
    }

    var flight = {
      finish: function () {
        if (animation.playState !== "finished" && typeof animation.finish === "function") {
          try { animation.finish(); } catch (_err) {}
        }
        settle(false);
      }
    };
    flights.add(flight);
    animation.onfinish = function () { settle(true); };
    animation.oncancel = function () { settle(false); };
  }

  function flyThing(cls, from, toEl, after) {
    var activeThings = 0;
    flights.forEach(function (f) {
      if (f.thing) activeThings++;
    });
    if (!toEl || !from || activeThings >= 4 || !canPlay(toEl)) {
      if (after) after(false);
      return;
    }
    var to = centerOf(toEl);
    if (!to) {
      if (after) after(false);
      return;
    }
    var arc = arcFor(from, to);
    var duration = Math.min(900, 420 + arc.dist * 0.35);
    var node = spawn(cls);
    if (!node) {
      if (after) after(false);
      return;
    }
    var frames = [];
    for (var i = 0; i <= 24; i++) {
      var k = i / 24;
      var p = quad(from, arc.c, to, easeInOut(k));
      var spin = cls === "paper" ? Math.sin(k * Math.PI * 2) * 18 : 0;
      frames.push({
        transform:
          "translate(" +
          p.x +
          "px," +
          p.y +
          "px) rotate(" +
          spin +
          "deg) scale(" +
          (1 - 0.35 * k * k) +
          ")",
        opacity: k > 0.92 ? 0.4 : 1
      });
    }
    var animation = safeAnimate(node, frames, { duration: duration, easing: "linear", fill: "forwards" });
    if (!animation) {
      removeNode(node);
      if (after) after(false);
      return;
    }

    var settled = false;
    function settle(arrived) {
      if (settled) return;
      settled = true;
      flights.delete(flight);
      removeNode(node);
      if (after) after(arrived);
    }

    var flight = {
      thing: true,
      finish: function () {
        if (animation.playState !== "finished" && typeof animation.finish === "function") {
          try { animation.finish(); } catch (_err) {}
        }
        settle(false);
      }
    };
    flights.add(flight);
    animation.onfinish = function () { settle(true); };
    animation.oncancel = function () { settle(false); };
  }

  function confetti(count) {
    var wall = rectOf(queryOne(".wall"));
    if (!wall || wall.width <= 0) return;
    var shelfRect = rectOf(getById("shelf") || queryOne(".shelf"));
    var floor = shelfRect ? shelfRect.top + 30 : wall.bottom + 30;
    if (floor < 40) return;
    var maxX = Math.max(wall.left + 8, wall.right - 8);
    for (var i = 0; i < count; i++) {
      var c = spawn("scrap p" + (1 + (i % 5)));
      if (!c) break;
      var x = rnd(wall.left + 8, maxX);
      var x2 = x + rnd(-40, 40);
      var y = rnd(Math.max(40, floor - 120), floor);
      var spin = "rotate3d(1,.4,.6,";
      gone(
        c,
        safeAnimate(
          c,
          [
            { transform: "translate(" + x + "px,-20px) " + spin + "0deg)", opacity: 1 },
            { transform: "translate(" + x2 + "px," + y + "px) " + spin + rnd(500, 1300) + "deg)", opacity: 1, offset: 0.85 },
            { transform: "translate(" + x2 + "px," + y + "px) " + spin + "1300deg)", opacity: 0 }
          ],
          { duration: rnd(1500, 2600), delay: rnd(0, 500), fill: "backwards", easing: "cubic-bezier(.3,.3,.6,1)" }
        )
      );
    }
  }

  function runCelebration() {
    if (!motionAllowed()) return;
    var homeBees = queryAll(".perch-slot .bee");
    for (var i = 0; i < homeBees.length; i++) {
      (function (bee, idx) {
        if (!canPlay(bee)) return;
        var before = bee.dataset && bee.dataset.state ? bee.dataset.state : "resting";
        var frames = [];
        for (var k = 0; k <= 32; k++) {
          var p = k / 32;
          var lift = 20 * Math.sin(Math.PI * p);
          frames.push({
            transform:
              "translate(" +
              12 * Math.sin(4 * Math.PI * p) +
              "px," +
              (-lift - 6 * Math.sin(8 * Math.PI * p) * Math.sin(Math.PI * p)) +
              "px) rotate(" +
              14 * Math.cos(4 * Math.PI * p) * Math.sin(Math.PI * p) +
              "deg)"
          });
        }
        setDataState(bee, "flying");
        var dance = safeAnimate(bee, frames, { duration: 1800, delay: idx * 90, easing: "linear" });
        if (!dance) {
          setDataState(bee, before);
          return;
        }
        var ended = false;
        function done() {
          if (ended) return;
          ended = true;
          flights.delete(flight);
          setDataState(bee, before);
        }
        var flight = {
          finish: function () {
            if (dance.playState !== "finished" && typeof dance.finish === "function") {
              try { dance.finish(); } catch (_err) {}
            }
            done();
          }
        };
        flights.add(flight);
        dance.onfinish = done;
        dance.oncancel = done;
      })(homeBees[i], i);
    }
    confetti(64);
  }

  function hideBeeCard(force) {
    if (!hoverCard && !hoverBee) return;
    if (!force && !hoverCard) return;
    removeNode(hoverCard);
    hoverCard = null;
    hoverBee = null;
  }

  function statusLineFor(agent, status) {
    var st = status && status.state ? status.state : "resting";
    var taskId = status && status.taskId ? status.taskId : "";
    if (st === "working") return formatString(str("bee_working", "Working on {id}"), { id: taskId });
    if (st === "claimed") return formatString(str("bee_claimed", "Claimed {id}"), { id: taskId });
    if (st === "review") return formatString(str("bee_reviewing", "Reviewing {id}"), { id: taskId });
    if (st === "blocked") return formatString(str("bee_blocked", "Blocked on {id}"), { id: taskId });
    if (st === "offline") return formatString(str("bee_offline", "Seen {m} min ago"), { m: Math.max(1, seenMinutesFor(agent, status)) });
    return str("bee_resting", "Resting");
  }

  function showBeeCard(bee) {
    hideBeeCard(true);
    if (!bee || !bee.parentNode || typeof bee.parentNode.appendChild !== "function") return;
    var name = bee.dataset ? bee.dataset.bee : "";
    if (!name) return;

    var agent = agentOf(name);
    var status = statusOf(name) || {
      state: bee.dataset && bee.dataset.state ? bee.dataset.state : "resting",
      taskId: null,
      taskTitle: null
    };
    var task = status.taskId ? taskOf(status.taskId) : null;
    var taskTitle = status.taskTitle || (task && task.title) || "";
    var roleText = (agent && agent.role) || status.role || "";
    var statusText = statusLineFor(agent, status) + (taskTitle ? " \u2014 " + taskTitle : "");
    var seenMins = seenMinutesFor(agent, status);
    var seenText = seenMins > 0
      ? formatString(str("bee_offline", "Seen {m} min ago"), { m: seenMins })
      : str("bee_seen_now", "Active just now");
    var cleanName = name.replace(/^@+/, "");
    var hintText = formatString(
      str("bee_card_hint", "Click to show only {name}\u2019s tasks"),
      { name: cleanName }
    );

    var card = document.createElement("span");
    card.className = "bee-card";
    if (typeof card.setAttribute === "function") card.setAttribute("aria-hidden", "true");

    var nameEl = document.createElement("b");
    nameEl.textContent = displayHandle(name);
    card.appendChild(nameEl);
    if (roleText && typeof document.createTextNode === "function") {
      card.appendChild(document.createTextNode(" \u00b7 " + roleText));
    }

    var stateEl = document.createElement("span");
    stateEl.className = status.state === "blocked" ? "s bad" : "s";
    stateEl.textContent = statusText;
    card.appendChild(stateEl);

    var metaEl = document.createElement("span");
    metaEl.className = "m";
    metaEl.textContent = seenText + " \u00b7 " + hintText;
    card.appendChild(metaEl);

    bee.parentNode.appendChild(card);
    var rect = rectOf(card);
    if (rect) {
      if (rect.top < 8) addClass(card, "below");
      if (rect.left < 8) addClass(card, "left");
    }
    hoverBee = bee;
    hoverCard = card;
  }

  function dizzy(bee) {
    if (!bee || !canPlay(bee)) return;
    var c = centerOf(bee);
    if (!c) return;
    for (var i = 0; i < 3; i++) {
      var d = spawn("grain");
      if (!d) break;
      var frames = [];
      for (var k = 0; k <= 20; k++) {
        var a = (k / 20) * Math.PI * 4 + i * ((Math.PI * 2) / 3);
        frames.push({
          transform:
            "translate(" +
            (c.x + Math.cos(a) * 12) +
            "px," +
            (c.y - c.h * 0.6 + Math.sin(a) * 4) +
            "px) scale(.6)",
          opacity: k > 16 ? 0 : 1
        });
      }
      gone(d, safeAnimate(d, frames, { duration: 900, easing: "linear" }));
    }
  }

  function flingBack(bee, h, done) {
    var speed = Math.hypot(h.vx, h.vy);
    var dist = Math.hypot(h.x, h.y);
    var lift = 30 + Math.min(70, dist * 0.25 + speed * 20);
    var spin = speed > 1.2 ? (h.vx >= 0 ? 360 : -360) : 0;
    if (bee.style) bee.style.transform = "";
    var back = safeAnimate(
      bee,
      [
        { transform: "translate(" + h.x + "px," + h.y + "px) scale(1.12)" },
        {
          transform:
            "translate(" +
            (h.x * 0.45 + h.vx * 40) +
            "px," +
            (h.y * 0.45 - lift) +
            "px) rotate(" +
            spin * 0.6 +
            "deg) scale(1.06)",
          offset: 0.45
        },
        { transform: "translate(0px,3px) rotate(" + spin + "deg) scale(1.08,.9)", offset: 0.86 },
        { transform: "rotate(" + spin + "deg)" }
      ],
      { duration: Math.min(820, 480 + dist * 0.35), easing: "cubic-bezier(.3,.6,.3,1)" }
    );
    if (!back) {
      if (spin) dizzy(bee);
      done();
      return;
    }
    var ended = false;
    function finishFling(playDizzy) {
      if (ended) return;
      ended = true;
      flights.delete(flight);
      if (playDizzy && spin) dizzy(bee);
      done();
    }
    var flight = {
      finish: function () {
        if (back.playState !== "finished" && typeof back.finish === "function") {
          try { back.finish(); } catch (_err) {}
        }
        finishFling(false);
      }
    };
    flights.add(flight);
    back.onfinish = function () { finishFling(true); };
    back.oncancel = function () { finishFling(false); };
  }

  function handleSwarmSync(detail) {
    if (Array.isArray(detail.agents)) latestAgents = detail.agents;
    if (Array.isArray(detail.tasks)) latestTasks = detail.tasks;
    latestStatuses = normalizeStatuses(detail.statuses, latestAgents, latestTasks);
    rebuildPalettes(latestAgents, latestStatuses);
    hideBeeCard(false);

    if (!motionAllowed()) {
      revealAllHiddenBees();
      return;
    }

    var movers = Array.isArray(detail.movers) ? detail.movers : [];
    var fromCenters = detail.fromCenters || null;
    var targetCenters = detail.targetCenters || null;
    if (movers.length === 0) return;

    var bees = liveBees();
    for (var i = 0; i < movers.length; i++) {
      var name = movers[i];
      var toEl = findLiveBee(name, bees);
      var fromPt = fromCenters ? fromCenters[name] : null;
      var toPt = targetCenters ? targetCenters[name] : null;
      if (!toEl || !fromPt || !toPt || !canPlay(toEl)) {
        if (toEl && toEl.style) toEl.style.visibility = "";
        hiddenTargets.delete(toEl);
        continue;
      }
      if (toEl.style) toEl.style.visibility = "hidden";
      hiddenTargets.add(toEl);
      (function (agentName, startPt, targetEl, endPt, delayMs) {
        if (delayMs === 0) {
          flyBee(agentName, startPt, targetEl, endPt);
        } else {
          scheduleTimer(function () {
            flyBee(agentName, startPt, targetEl, endPt);
          }, delayMs);
        }
      })(name, fromPt, toEl, toPt, i * 80);
    }
  }

  function handleTaskMoved(detail) {
    if (!motionAllowed()) return;
    if (detail.toStatus === "blocked" && detail.assignee) {
      var assignee = String(detail.assignee);
      scheduleTimer(function () {
        sparks(findLiveBee(assignee));
      }, 320);
    } else if (detail.toStatus === "done" && detail.fromCenter) {
      pollenBurst(detail.fromCenter);
    }
  }

  function handleMessageSent(detail) {
    if (!motionAllowed()) return;
    var from = detail.from ? String(detail.from) : "";
    var to = detail.to ? String(detail.to) : "";
    var bees = liveBees();

    if (!to || to === "@all") {
      var fromNorm = normalizeHandle(from);
      var names = Object.keys(bees);
      var idx = 0;
      for (var i = 0; i < names.length; i++) {
        if (normalizeHandle(names[i]) === fromNorm) continue;
        waggle(bees[names[i]], idx * 60);
        idx++;
      }
      return;
    }

    var targetEl = findLiveBee(to, bees);
    var isHuman = normalizeHandle(from) === "human";
    var sourceEl = isHuman ? getById("sendBtn") : findLiveBee(from, bees);
    if (!targetEl || !sourceEl || !canPlay(sourceEl)) return;
    var sourceCenter = centerOf(sourceEl);
    if (!sourceCenter) return;
    flyThing(isHuman ? "paper" : "grain", sourceCenter, targetEl, function (arrived) {
      if (arrived) hop(targetEl, 7);
    });
  }

  function handleBoardCompleted(detail) {
    if (!motionAllowed()) return;
    if (typeof detail.taskCount === "number" && detail.taskCount < 1) return;
    var boardKey = detail.boardId ? String(detail.boardId) : "__default__";
    var now = Date.now();
    if (!detail.force && lastPartyByBoard[boardKey] && now - lastPartyByBoard[boardKey] < 300000) {
      return;
    }
    lastPartyByBoard[boardKey] = now;
    scheduleTimer(runCelebration, 1000);
  }

  function handleThemeToggle(detail) {
    var apply = detail && typeof detail.apply === "function" ? detail.apply : null;
    if (!apply) return;
    if (typeof document.startViewTransition !== "function" || !motionAllowed() || themeTransitioning) {
      apply();
      return;
    }
    themeTransitioning = true;
    var vw = viewportWidth();
    var vh = viewportHeight();
    var x = typeof detail.x === "number" ? detail.x : vw * 0.85;
    var y = typeof detail.y === "number" ? detail.y : 24;
    var radius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
    var vt;
    try {
      vt = document.startViewTransition(function () { apply(); });
    } catch (_err) {
      themeTransitioning = false;
      apply();
      return;
    }
    if (vt && vt.ready && typeof vt.ready.then === "function") {
      vt.ready.then(
        function () {
          safeAnimate(
            root,
            {
              clipPath: [
                "circle(0px at " + x + "px " + y + "px)",
                "circle(" + radius + "px at " + x + "px " + y + "px)"
              ]
            },
            { duration: 420, easing: "cubic-bezier(0.2, 0, 0, 1)", pseudoElement: "::view-transition-new(root)" }
          );
        },
        function () {}
      );
    }
    var clearThemeLock = function () { themeTransitioning = false; };
    if (vt && vt.finished && typeof vt.finished.then === "function") {
      vt.finished.then(clearThemeLock, clearThemeLock);
    } else {
      clearThemeLock();
    }
  }

  on(document, "scroll", function (e) {
    if (nowMs() < quietUntil) return;
    var target = e ? e.target : null;
    if (target && (target.nodeType === undefined || target.nodeType === 1) && target.id && IGNORED_SCROLL_IDS[target.id]) {
      return;
    }
    finishAll();
  }, { capture: true, passive: true });

  on(win, "resize", finishAll);

  on(document, "visibilitychange", function () {
    if (document.hidden) finishAll();
  });

  on(document, "pointerover", function (e) {
    if (!finePointer.matches || dragging) return;
    var target = e ? e.target : null;
    var bee = target && typeof target.closest === "function" ? target.closest(BEE_SELECTOR) : null;
    if (bee && bee !== hoverBee) showBeeCard(bee);
  });

  on(document, "pointerout", function (e) {
    if (!hoverBee) return;
    var related = e ? e.relatedTarget : null;
    if (related && typeof hoverBee.contains === "function" && hoverBee.contains(related)) return;
    hideBeeCard(false);
  });

  on(document, "pointerdown", function (e) {
    var target = e ? e.target : null;
    var bee = target && typeof target.closest === "function" ? target.closest(BEE_SELECTOR) : null;
    if (!bee) return;
    if ((typeof e.button === "number" && e.button !== 0) || e.pointerType === "touch" || !motionAllowed()) {
      return;
    }
    var x0 = e.clientX;
    var y0 = e.clientY;
    var h = { moving: false, x: 0, y: 0, vx: 0, vy: 0, t: nowMs(), before: "" };
    var card = typeof bee.closest === "function" ? bee.closest(".card") : null;

    function move(m) {
      var x = m.clientX - x0;
      var y = m.clientY - y0;
      if (!h.moving && Math.hypot(x, y) < 8) return;
      if (!h.moving) {
        h.moving = true;
        dragging = true;
        h.before = bee.dataset && bee.dataset.state ? bee.dataset.state : "resting";
        setDataState(bee, "dragged");
        addClass(bee, "held");
        if (card) addClass(card, "lifting");
        addClass(root, "holding");
        hideBeeCard(true);
      }
      var now = nowMs();
      var dt = Math.max(1, now - h.t);
      h.vx = (x - h.x) / dt;
      h.vy = (y - h.y) / dt;
      h.x = x;
      h.y = y;
      h.t = now;
      var tilt = Math.max(-28, Math.min(28, h.vx * 18));
      if (bee.style) {
        bee.style.transform = "translate(" + x + "px," + y + "px) rotate(" + tilt + "deg) scale(1.12)";
      }
    }

    function drop() {
      off(win, "pointermove", move);
      off(win, "pointerup", drop);
      off(win, "pointercancel", drop);
      if (!h.moving) return;

      var swallow = function (c) {
        if (c && typeof c.stopImmediatePropagation === "function") c.stopImmediatePropagation();
        if (c && typeof c.preventDefault === "function") c.preventDefault();
      };
      on(win, "click", swallow, true);
      setTimeoutRaw(function () { off(win, "click", swallow, true); }, 0);

      flingBack(bee, h, function () {
        setDataState(bee, h.before);
        removeClass(bee, "held");
        if (card) removeClass(card, "lifting");
        removeClass(root, "holding");
        dragging = false;
        dispatchDocumentEvent("swarm:drag-end");
      });
    }

    on(win, "pointermove", move);
    on(win, "pointerup", drop);
    on(win, "pointercancel", drop);
  });

  on(document, "swarm:play", function (ev) {
    var detail = ev && ev.detail;
    if (!detail || !detail.kind) return;
    if (detail.kind === "finish_all") {
      finishAll();
      hideBeeCard(true);
    } else if (detail.kind === "quiet_scroll") {
      quietUntil = nowMs() + (typeof detail.ms === "number" && detail.ms > 0 ? detail.ms : 250);
    } else if (detail.kind === "swarm_sync") {
      handleSwarmSync(detail);
    } else if (detail.kind === "task_moved") {
      handleTaskMoved(detail);
    } else if (detail.kind === "message_sent") {
      handleMessageSent(detail);
    } else if (detail.kind === "board_completed") {
      handleBoardCompleted(detail);
    } else if (detail.kind === "bee_hop") {
      hop(findLiveBee(detail.agentName), detail.height || 10);
    } else if (detail.kind === "theme_toggle") {
      handleThemeToggle(detail);
    }
  });
})();
`;
