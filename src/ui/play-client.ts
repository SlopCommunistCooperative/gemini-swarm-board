import { BEE_SVG } from "./bee-state.js";

export const PLAY_TEMPLATES =
  '<template id="swarm-play-templates" aria-hidden="true">' +
  `<span class="bee"><span class="bee-tip"></span>${BEE_SVG}</span>` +
  '<i class="play-dot"></i>' +
  '<i class="play-pollen"></i>' +
  '<i class="play-puff"></i>' +
  '<i class="play-confetti"></i>' +
  "</template>";

export const PLAY_CLIENT = String.raw`
(function () {
  "use strict";

  var BEE_W = 34;
  var BEE_H = 25;
  var MAX_POLLEN = 4;
  var MAX_DOTS = 24;
  var STATE_CLASSES = ["bee-working", "bee-review", "bee-blocked", "bee-resting"];
  var PALETTE_CLASSES = ["bee-p0", "bee-p1", "bee-p2", "bee-p3", "bee-p4", "bee-p5"];
  var STATE_RULES = [
    { status: "blocked", state: "blocked" },
    { status: "in_progress", state: "working" },
    { status: "claimed", state: "working" },
    { status: "review", state: "review" }
  ];

  var root = document.documentElement;
  var reducedMotion = typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  var beesLayer = document.createElement("div");
  beesLayer.id = "swarm-bees";
  beesLayer.setAttribute("aria-hidden", "true");
  document.body.appendChild(beesLayer);

  var fx = document.createElement("div");
  fx.id = "swarm-fx";
  fx.setAttribute("aria-hidden", "true");
  document.body.appendChild(fx);

  var strings = {};
  var bootSnapshot = null;
  try {
    var bootNode = typeof document.getElementById === "function" ? document.getElementById("swarm-boot") : null;
    if (bootNode && bootNode.textContent) {
      var parsedBoot = JSON.parse(bootNode.textContent);
      if (parsedBoot && parsedBoot.strings) strings = parsedBoot.strings;
      if (parsedBoot && parsedBoot.initial && parsedBoot.initial.snapshot) {
        bootSnapshot = parsedBoot.initial.snapshot;
      }
    }
  } catch (_bootErr) {}

  var beesByName = Object.create(null);
  var agentOrder = [];
  var activeAgentFilter = "";
  var activePollen = 0;
  var activeDots = 0;
  var lastWaggleAt = 0;
  var celebratedBoards = Object.create(null);
  var themeTransitioning = false;
  var reanchorQueued = false;
  var kanbanBound = null;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function canAnimate() {
    var paused = Boolean(root && root.dataset && root.dataset.motion === "paused");
    return !reducedMotion.matches && !paused && !document.hidden;
  }

  function nextFrame(fn) {
    if (typeof window.requestAnimationFrame === "function") return window.requestAnimationFrame(fn);
    if (typeof requestAnimationFrame === "function") return requestAnimationFrame(fn);
    fn();
    return 0;
  }

  function defer(fn, ms) {
    if (typeof window.setTimeout === "function") return window.setTimeout(fn, ms);
    if (typeof setTimeout === "function") return setTimeout(fn, ms);
    return 0;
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
    var cur = String(el.className || "");
    if ((" " + cur + " ").indexOf(" " + cls + " ") === -1) {
      el.className = (cur + " " + cls).trim();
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

  function setClass(el, cls, active) {
    if (active) addClass(el, cls);
    else removeClass(el, cls);
  }

  function safeAnimate(el, frames, opts) {
    if (!el || typeof el.animate !== "function") return null;
    try {
      return el.animate(frames, opts);
    } catch (_animErr) {
      return null;
    }
  }

  function removeNode(node) {
    if (!node) return;
    if (node.parentNode && typeof node.parentNode.removeChild === "function") {
      node.parentNode.removeChild(node);
    } else if (typeof node.remove === "function") {
      node.remove();
    }
  }

  function dispatchDocumentEvent(type, detail) {
    if (typeof document.dispatchEvent !== "function") return;
    var EventCtor = typeof CustomEvent === "function"
      ? CustomEvent
      : (window && typeof window.CustomEvent === "function" ? window.CustomEvent : null);
    if (EventCtor) {
      document.dispatchEvent(new EventCtor(type, { detail: detail }));
    } else {
      document.dispatchEvent({ type: type, detail: detail });
    }
  }

  function tpl(selector) {
    var host = typeof document.getElementById === "function"
      ? document.getElementById("swarm-play-templates")
      : null;
    if (!host || !host.content || typeof host.content.querySelector !== "function") return null;
    var node = host.content.querySelector(selector);
    return node && typeof node.cloneNode === "function" ? node.cloneNode(true) : null;
  }

  function boxOf(el) {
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

  function normalizeHandle(value) {
    if (!value) return "";
    return String(value).trim().replace(/^@+/, "").toLowerCase();
  }

  function paletteFor(name, role) {
    var key = String(role || "worker").trim().toLowerCase() + ":" + String(name || "").trim().toLowerCase();
    var hash = 5381;
    for (var i = 0; i < key.length; i++) {
      hash = (hash * 33 + key.charCodeAt(i)) >>> 0;
    }
    return hash % 6;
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

  function resolveAgentState(agent, tasks) {
    var role = agent.role || "worker";
    var paletteIndex = paletteFor(agent.name, role);
    var assigned = tasksForAgent(agent.name, tasks);
    for (var r = 0; r < STATE_RULES.length; r++) {
      var rule = STATE_RULES[r];
      var matching = [];
      for (var i = 0; i < assigned.length; i++) {
        if (assigned[i].status === rule.status) matching.push(assigned[i]);
      }
      var chosen = pickMostRecent(matching);
      if (chosen) {
        return {
          role: role,
          state: rule.state,
          taskId: chosen.id,
          taskTitle: chosen.title || null,
          paletteIndex: paletteIndex
        };
      }
    }
    return {
      role: role,
      state: "resting",
      taskId: null,
      taskTitle: null,
      paletteIndex: paletteIndex
    };
  }

  function statusCopy(state, taskId) {
    var tplText = "";
    if (state === "working") tplText = strings.bee_working || "Working on {id}";
    else if (state === "review") tplText = strings.bee_reviewing || "Reviewing {id}";
    else if (state === "blocked") tplText = strings.bee_blocked || "Blocked on {id}";
    else tplText = strings.bee_resting || "Resting";
    return String(tplText).split("{id}").join(taskId || "");
  }

  function findBee(handle) {
    if (!handle) return null;
    if (beesByName[handle]) return beesByName[handle];
    var norm = normalizeHandle(handle);
    if (!norm) return null;
    for (var i = 0; i < agentOrder.length; i++) {
      var name = agentOrder[i];
      if (normalizeHandle(name) === norm && beesByName[name]) {
        return beesByName[name];
      }
    }
    return null;
  }

  function findBeeByTask(taskId) {
    if (!taskId) return null;
    for (var i = 0; i < agentOrder.length; i++) {
      var rec = beesByName[agentOrder[i]];
      if (rec && rec.taskId === taskId) return rec;
    }
    return null;
  }

  function queryCardById(taskId) {
    if (!taskId) return null;
    var kanban = typeof document.getElementById === "function" ? document.getElementById("kanban") : null;
    if (!kanban || typeof kanban.querySelectorAll !== "function") return null;
    var cards = kanban.querySelectorAll("[data-task-id]");
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var id = c && c.dataset ? c.dataset.taskId : null;
      if (id === taskId) return c;
    }
    return null;
  }

  function computeAnchors() {
    var vw = window.innerWidth || 1200;
    var vh = window.innerHeight || 800;
    var kanban = typeof document.getElementById === "function" ? document.getElementById("kanban") : null;
    var kanbanBox = boxOf(kanban);
    var hasKanbanBounds = Boolean(kanbanBox && kanbanBox.width > 0 && kanbanBox.height > 0);
    var perchWrap = typeof document.querySelector === "function" ? document.querySelector(".perch-wrap") : null;
    var perchBox = boxOf(perchWrap);
    var hasPerchBounds = Boolean(perchBox && perchBox.width > 0 && perchBox.height > 0);

    var buttonsByAgent = Object.create(null);
    if (perchWrap && typeof perchWrap.querySelectorAll === "function") {
      var btns = perchWrap.querySelectorAll("[data-agent-name]");
      for (var b = 0; b < btns.length; b++) {
        var btnName = btns[b] && btns[b].dataset ? btns[b].dataset.agentName : "";
        if (btnName) buttonsByAgent[btnName] = btns[b];
      }
    }

    var cardsById = Object.create(null);
    if (kanban && typeof kanban.querySelectorAll === "function") {
      var cards = kanban.querySelectorAll("[data-task-id]");
      for (var c = 0; c < cards.length; c++) {
        var tid = cards[c] && cards[c].dataset ? cards[c].dataset.taskId : "";
        if (tid) cardsById[tid] = cards[c];
      }
    }

    var anchors = Object.create(null);
    var cardSlotCount = Object.create(null);
    var placedLedgeXs = [];

    for (var i = 0; i < agentOrder.length; i++) {
      var name = agentOrder[i];
      var rec = beesByName[name];
      if (!rec) continue;

      var cardEl = rec.state !== "resting" && rec.taskId ? cardsById[rec.taskId] : null;
      if (cardEl) {
        var cardBox = boxOf(cardEl);
        if (cardBox && (cardBox.width > 0 || cardBox.height > 0)) {
          var outsideKanban = hasKanbanBounds && (
            cardBox.bottom < kanbanBox.top + 8 ||
            cardBox.top > kanbanBox.bottom - 8 ||
            cardBox.right < kanbanBox.left + 8 ||
            cardBox.left > kanbanBox.right - 8
          );
          var slotIdx = cardSlotCount[rec.taskId] || 0;
          cardSlotCount[rec.taskId] = slotIdx + 1;
          var tx = clamp(cardBox.right - BEE_W - 6 - slotIdx * 26, 8, Math.max(8, vw - BEE_W - 8));
          var ty = clamp(cardBox.top - 10, 8, Math.max(8, vh - BEE_H - 8));
          anchors[name] = { x: Math.round(tx), y: Math.round(ty), hidden: outsideKanban };
          continue;
        }
      }

      var ledgeX = 20 + i * 44;
      var ledgeY = 76;
      if (hasPerchBounds) {
        var minX = perchBox.left + 8;
        var maxX = Math.max(minX, perchBox.right - BEE_W - 8);
        ledgeY = clamp(perchBox.bottom - BEE_H + 1, 8, Math.max(8, vh - BEE_H - 8));
        var btn = buttonsByAgent[name];
        var btnBox = btn ? boxOf(btn) : null;
        if (btnBox && btnBox.width > 0) {
          ledgeX = clamp(btnBox.left + btnBox.width * 0.5 - BEE_W * 0.5, minX, maxX);
        } else {
          ledgeX = clamp(perchBox.left + 20 + placedLedgeXs.length * 42, minX, maxX);
        }
        var guard = 0;
        while (guard < 8) {
          var collided = false;
          for (var p = 0; p < placedLedgeXs.length; p++) {
            if (Math.abs(placedLedgeXs[p] - ledgeX) < 30) {
              collided = true;
              break;
            }
          }
          if (!collided) break;
          ledgeX += 34;
          if (ledgeX > maxX) ledgeX = minX + ((ledgeX - maxX) % Math.max(34, maxX - minX + 1));
          guard++;
        }
        placedLedgeXs.push(ledgeX);
      }
      anchors[name] = {
        x: Math.round(clamp(ledgeX, 8, Math.max(8, vw - BEE_W - 8))),
        y: Math.round(ledgeY),
        hidden: false
      };
    }

    return anchors;
  }

  function updateTipAlignment(rec, x) {
    var vw = window.innerWidth || 1200;
    setClass(rec.el, "bee-tip-left", x < 96);
    setClass(rec.el, "bee-tip-right", x > vw - 130);
  }

  function placeBee(rec, x, y, hidden) {
    rec.x = x;
    rec.y = y;
    rec.positioned = true;
    rec.hidden = Boolean(hidden);
    setClass(rec.el, "bee-hidden", rec.hidden);
    updateTipAlignment(rec, x);
    if (rec.el && rec.el.style) {
      rec.el.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    }
  }

  function spawnTrailDots(x0, y0, cx, cy, x1, y1, durationMs) {
    if (!canAnimate() || activeDots >= MAX_DOTS) return;
    var count = 5;
    for (var i = 1; i <= count; i++) {
      if (activeDots >= MAX_DOTS) break;
      var dot = tpl(".play-dot");
      if (!dot) break;
      var u = 0.14 + (i / (count + 1)) * 0.7;
      var v = 1 - u;
      var px = Math.round(v * v * x0 + 2 * u * v * cx + u * u * x1 + BEE_W * 0.5 - 2);
      var py = Math.round(v * v * y0 + 2 * u * v * cy + u * u * y1 + BEE_H * 0.5 - 2);
      activeDots++;
      fx.appendChild(dot);
      (function (node, dx, dy, delayMs) {
        var anim = safeAnimate(
          node,
          [
            { transform: "translate3d(" + dx + "px," + dy + "px,0) scale(1)", opacity: 0.72 },
            { transform: "translate3d(" + dx + "px," + dy + "px,0) scale(0.35)", opacity: 0 }
          ],
          { duration: 420, delay: delayMs, easing: "ease-out", fill: "backwards" }
        );
        var cleanup = function () {
          activeDots = Math.max(0, activeDots - 1);
          removeNode(node);
        };
        if (anim) {
          anim.onfinish = cleanup;
          anim.oncancel = cleanup;
        } else {
          cleanup();
        }
      })(dot, px, py, Math.round(u * durationMs * 0.7));
    }
  }

  function flyBeeTo(rec, tx, ty, fromOverride) {
    var x0 = fromOverride ? fromOverride.x : rec.x;
    var y0 = fromOverride ? fromOverride.y : rec.y;
    if (tx < x0 - 4) addClass(rec.el, "bee-face-left");
    else if (tx > x0 + 4) removeClass(rec.el, "bee-face-left");

    placeBee(rec, tx, ty, false);

    if (!canAnimate()) return;
    if (rec.flightAnim && typeof rec.flightAnim.cancel === "function") {
      try { rec.flightAnim.cancel(); } catch (_cancelErr) {}
    }

    var dist = Math.hypot(tx - x0, ty - y0);
    var mx = (x0 + tx) * 0.5;
    var arcLift = Math.min(88, Math.max(24, dist * 0.28));
    var cy = Math.max(8, Math.min(y0, ty) - arcLift);
    var dur = clamp(Math.round(320 + dist * 0.45), 340, 720);
    var steps = 10;
    var frames = [];

    for (var s = 0; s <= steps; s++) {
      var u = s / steps;
      var v = 1 - u;
      var px = v * v * x0 + 2 * u * v * mx + u * u * tx;
      var py = v * v * y0 + 2 * u * v * cy + u * u * ty;
      var ddx = 2 * v * (mx - x0) + 2 * u * (tx - mx);
      var ddy = 2 * v * (cy - y0) + 2 * u * (ty - cy);
      var tilt = s === steps ? 0 : clamp((ddy / Math.max(48, Math.abs(ddx))) * 16, -16, 16);
      var scaleStr = s === steps - 1 ? " scale(1.04,0.96)" : "";
      frames.push({
        transform: "translate3d(" + Math.round(px) + "px," + Math.round(py) + "px,0) rotate(" + tilt.toFixed(1) + "deg)" + scaleStr
      });
    }

    var anim = safeAnimate(rec.el, frames, {
      duration: dur,
      easing: "cubic-bezier(0.22, 1.08, 0.36, 1)"
    });
    rec.flightAnim = anim;
    if (anim) {
      var clearRef = function () { if (rec.flightAnim === anim) rec.flightAnim = null; };
      anim.onfinish = clearRef;
      anim.oncancel = clearRef;
    }

    spawnTrailDots(x0, y0, mx, cy, tx, ty, dur);
  }

  function hopBuzz(rec) {
    if (!rec || rec.hidden || rec.dragging || !canAnimate()) return;
    var x = rec.x;
    var y = rec.y;
    safeAnimate(
      rec.el,
      [
        { transform: "translate3d(" + x + "px," + y + "px,0)" },
        { transform: "translate3d(" + x + "px," + (y - 12) + "px,0) rotate(-7deg) scale(1.06,0.95)", offset: 0.38 },
        { transform: "translate3d(" + x + "px," + (y - 6) + "px,0) rotate(6deg)", offset: 0.68 },
        { transform: "translate3d(" + x + "px," + (y + 1) + "px,0) scale(1.03,0.97)", offset: 0.86 },
        { transform: "translate3d(" + x + "px," + y + "px,0)" }
      ],
      { duration: 340, easing: "cubic-bezier(0.22, 1.12, 0.36, 1)" }
    );
  }

  function bumpBlocked(rec) {
    if (!rec || rec.hidden || rec.dragging || !canAnimate()) return;
    var x = rec.x;
    var y = rec.y;
    safeAnimate(
      rec.el,
      [
        { transform: "translate3d(" + x + "px," + y + "px,0)" },
        { transform: "translate3d(" + (x - 7) + "px," + (y - 3) + "px,0) rotate(-9deg)", offset: 0.22 },
        { transform: "translate3d(" + (x + 7) + "px," + (y + 2) + "px,0) rotate(8deg)", offset: 0.48 },
        { transform: "translate3d(" + (x - 4) + "px," + (y - 2) + "px,0) rotate(-5deg)", offset: 0.74 },
        { transform: "translate3d(" + x + "px," + y + "px,0)" }
      ],
      { duration: 360, easing: "cubic-bezier(0.2, 0, 0, 1)" }
    );

    var offsets = [
      { dx: 18, dy: -16 },
      { dx: 26, dy: -8 },
      { dx: 12, dy: -22 }
    ];
    for (var i = 0; i < offsets.length; i++) {
      var puff = tpl(".play-puff");
      if (!puff) break;
      fx.appendChild(puff);
      (function (node, ox, oy, delayMs) {
        var sx = Math.round(x + BEE_W * 0.7);
        var sy = Math.round(y + 4);
        var anim = safeAnimate(
          node,
          [
            { transform: "translate3d(" + sx + "px," + sy + "px,0) scale(0.55)", opacity: 0.9 },
            { transform: "translate3d(" + (sx + ox) + "px," + (sy + oy) + "px,0) scale(1.25)", opacity: 0 }
          ],
          { duration: 480, delay: delayMs, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" }
        );
        var done = function () { removeNode(node); };
        if (anim) {
          anim.onfinish = done;
          anim.oncancel = done;
        } else {
          done();
        }
      })(puff, offsets[i].dx, offsets[i].dy, i * 65);
    }
  }

  function waggleSwarm(staggerMs) {
    if (!canAnimate()) return;
    var index = 0;
    for (var i = 0; i < agentOrder.length; i++) {
      var rec = beesByName[agentOrder[i]];
      if (!rec || rec.hidden || rec.dragging) continue;
      var x = rec.x;
      var y = rec.y;
      safeAnimate(
        rec.el,
        [
          { transform: "translate3d(" + x + "px," + y + "px,0)" },
          { transform: "translate3d(" + (x - 5) + "px," + (y - 6) + "px,0) rotate(-10deg)", offset: 0.25 },
          { transform: "translate3d(" + (x + 5) + "px," + (y - 4) + "px,0) rotate(10deg)", offset: 0.52 },
          { transform: "translate3d(" + (x - 3) + "px," + (y - 7) + "px,0) rotate(-6deg)", offset: 0.78 },
          { transform: "translate3d(" + x + "px," + y + "px,0)" }
        ],
        { duration: 460, delay: index * staggerMs, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
      index++;
    }
  }

  function bindBeeInteractions(rec) {
    on(rec.el, "pointerdown", function (ev) {
      if (ev && typeof ev.button === "number" && ev.button !== 0) return;
      var startClientX = ev ? ev.clientX : 0;
      var startClientY = ev ? ev.clientY : 0;
      var lastClientX = startClientX;
      var startBeeX = rec.x;
      var startBeeY = rec.y;
      var curX = startBeeX;
      var curY = startBeeY;
      var moved = false;
      var pointerId = ev ? ev.pointerId : null;

      function handleMove(m) {
        var dx = m.clientX - startClientX;
        var dy = m.clientY - startClientY;
        if (!moved) {
          if (Math.hypot(dx, dy) <= 8) return;
          moved = true;
          rec.dragging = true;
          if (rec.flightAnim && typeof rec.flightAnim.cancel === "function") {
            try { rec.flightAnim.cancel(); } catch (_err) {}
          }
          addClass(rec.el, "bee-dragging");
          if (pointerId !== null && typeof rec.el.setPointerCapture === "function") {
            try { rec.el.setPointerCapture(pointerId); } catch (_capErr) {}
          }
        }
        var vw = window.innerWidth || 1200;
        var vh = window.innerHeight || 800;
        var vx = m.clientX - lastClientX;
        lastClientX = m.clientX;
        curX = Math.round(clamp(startBeeX + dx, 4, Math.max(4, vw - BEE_W - 4)));
        curY = Math.round(clamp(startBeeY + dy, 4, Math.max(4, vh - BEE_H - 4)));
        var tilt = clamp(vx * 1.4, -24, 24);
        if (vx < -1.5) addClass(rec.el, "bee-face-left");
        else if (vx > 1.5) removeClass(rec.el, "bee-face-left");
        if (rec.el && rec.el.style) {
          rec.el.style.transform = "translate3d(" + curX + "px," + curY + "px,0) rotate(" + tilt.toFixed(1) + "deg)";
        }
      }

      function handleEnd() {
        off(window, "pointermove", handleMove);
        off(window, "pointerup", handleEnd);
        off(window, "pointercancel", handleEnd);
        if (!moved) return;
        rec.dragging = false;
        rec.suppressClick = true;
        defer(function () { rec.suppressClick = false; }, 60);
        removeClass(rec.el, "bee-dragging");
        rec.x = curX;
        rec.y = curY;
        var anchors = computeAnchors();
        var target = anchors[rec.name] || { x: startBeeX, y: startBeeY, hidden: false };
        if (target.hidden || !canAnimate()) {
          placeBee(rec, target.x, target.y, target.hidden);
        } else {
          flyBeeTo(rec, target.x, target.y, { x: curX, y: curY });
        }
      }

      on(window, "pointermove", handleMove);
      on(window, "pointerup", handleEnd);
      on(window, "pointercancel", handleEnd);
    });

    on(rec.el, "click", function (ev) {
      if (rec.suppressClick) {
        rec.suppressClick = false;
        if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
        if (ev && typeof ev.stopPropagation === "function") ev.stopPropagation();
        return;
      }
      hopBuzz(rec);
      dispatchDocumentEvent("swarm:bee-filter", { agentName: rec.name });
    });
  }

  function createBeeRecord(agentName) {
    var el = tpl(".bee");
    if (!el) {
      el = document.createElement("span");
      el.className = "bee";
    }
    beesLayer.appendChild(el);
    var rec = {
      name: agentName,
      role: "worker",
      state: "resting",
      taskId: null,
      paletteIndex: 0,
      el: el,
      x: 20,
      y: 76,
      positioned: false,
      hidden: false,
      dragging: false,
      suppressClick: false,
      lastClaimFlightAt: 0,
      lastMoveCueAt: 0,
      flightAnim: null
    };
    bindBeeInteractions(rec);
    return rec;
  }

  function applyBeeMetadata(rec, resolved, isFiltered) {
    rec.role = resolved.role;
    rec.state = resolved.state;
    rec.taskId = resolved.taskId;
    rec.paletteIndex = resolved.paletteIndex;

    for (var s = 0; s < STATE_CLASSES.length; s++) removeClass(rec.el, STATE_CLASSES[s]);
    for (var p = 0; p < PALETTE_CLASSES.length; p++) removeClass(rec.el, PALETTE_CLASSES[p]);
    addClass(rec.el, "bee-p" + resolved.paletteIndex);
    addClass(rec.el, "bee-" + resolved.state);
    setClass(rec.el, "bee-filtered", isFiltered);

    if (rec.el && rec.el.dataset) {
      rec.el.dataset.beeAgent = rec.name;
      rec.el.dataset.beeState = resolved.state;
    }

    var tip = rec.el && typeof rec.el.querySelector === "function" ? rec.el.querySelector(".bee-tip") : null;
    if (tip) {
      tip.textContent = rec.name + " \u00b7 " + resolved.role + " \u00b7 " + statusCopy(resolved.state, resolved.taskId);
    }
  }

  function bindKanbanScroll() {
    var kanban = typeof document.getElementById === "function" ? document.getElementById("kanban") : null;
    if (kanban && kanban !== kanbanBound) {
      kanbanBound = kanban;
      on(kanban, "scroll", scheduleReanchor, { passive: true });
    }
  }

  function reanchorBees(allowFlight) {
    bindKanbanScroll();
    var anchors = computeAnchors();
    for (var i = 0; i < agentOrder.length; i++) {
      var name = agentOrder[i];
      var rec = beesByName[name];
      var target = anchors[name];
      if (!rec || !target || rec.dragging) continue;
      var dist = Math.hypot(target.x - rec.x, target.y - rec.y);
      if (!allowFlight || !rec.positioned || !canAnimate() || rec.hidden || target.hidden || dist <= 18) {
        placeBee(rec, target.x, target.y, target.hidden);
      } else {
        flyBeeTo(rec, target.x, target.y, null);
      }
    }
  }

  function scheduleReanchor() {
    if (reanchorQueued) return;
    reanchorQueued = true;
    nextFrame(function () {
      reanchorQueued = false;
      reanchorBees(false);
    });
  }

  function syncSwarm(detail) {
    var agents = detail && Array.isArray(detail.agents) ? detail.agents : [];
    var tasks = detail && Array.isArray(detail.tasks) ? detail.tasks : [];
    activeAgentFilter = detail && typeof detail.activeAgent === "string" ? detail.activeAgent : "";

    var ledge = typeof document.getElementById === "function" ? document.getElementById("swarm-bee-ledge") : null;
    if (ledge) addClass(ledge, "hydrated");

    var seen = Object.create(null);
    var nextOrder = [];
    for (var i = 0; i < agents.length; i++) {
      var agent = agents[i];
      if (!agent || !agent.name || seen[agent.name]) continue;
      seen[agent.name] = true;
      nextOrder.push(agent.name);
      var rec = beesByName[agent.name];
      if (!rec) {
        rec = createBeeRecord(agent.name);
        beesByName[agent.name] = rec;
      }
      var resolved = resolveAgentState(agent, tasks);
      applyBeeMetadata(rec, resolved, activeAgentFilter === agent.name);
    }

    for (var k = 0; k < agentOrder.length; k++) {
      var prevName = agentOrder[k];
      if (!seen[prevName] && beesByName[prevName]) {
        removeNode(beesByName[prevName].el);
        delete beesByName[prevName];
      }
    }
    agentOrder = nextOrder;
    reanchorBees(true);
  }

  function handleTaskClaimed(detail) {
    var assignee = detail && detail.assignee ? String(detail.assignee) : "";
    var taskId = detail && detail.taskId ? String(detail.taskId) : "";
    var rec = findBee(assignee);
    if (!rec) return;
    var now = Date.now();
    if (now - rec.lastClaimFlightAt < 600) return;
    rec.lastClaimFlightAt = now;

    var anchors = computeAnchors();
    var target = anchors[rec.name] || { x: rec.x, y: rec.y, hidden: rec.hidden };
    var card = queryCardById(taskId);
    if (card) {
      var cardBox = boxOf(card);
      if (cardBox && (cardBox.width > 0 || cardBox.height > 0)) {
        var vw = window.innerWidth || 1200;
        var vh = window.innerHeight || 800;
        target = {
          x: Math.round(clamp(cardBox.right - BEE_W - 6, 8, Math.max(8, vw - BEE_W - 8))),
          y: Math.round(clamp(cardBox.top - 10, 8, Math.max(8, vh - BEE_H - 8))),
          hidden: false
        };
      }
    }

    if (!canAnimate() || rec.dragging) {
      if (!rec.dragging) placeBee(rec, target.x, target.y, target.hidden);
      return;
    }

    var dist = Math.hypot(target.x - rec.x, target.y - rec.y);
    var fromPt = dist > 18
      ? { x: rec.x, y: rec.y }
      : { x: Math.max(8, target.x - 32), y: Math.max(8, target.y - 24) };
    flyBeeTo(rec, target.x, target.y, fromPt);
  }

  function handleTaskMoved(detail) {
    var taskId = detail && detail.taskId ? String(detail.taskId) : "";
    var toStatus = detail && detail.toStatus ? String(detail.toStatus) : "";
    var assignee = detail && detail.assignee ? String(detail.assignee) : "";
    var rec = findBee(assignee) || findBeeByTask(taskId);
    if (!rec || !canAnimate() || rec.dragging) return;

    var now = Date.now();
    if (now - rec.lastMoveCueAt < 350) return;
    rec.lastMoveCueAt = now;

    var card = queryCardById(taskId);
    if (card && toStatus !== "done") {
      var cardBox = boxOf(card);
      if (cardBox && (cardBox.width > 0 || cardBox.height > 0)) {
        var vw = window.innerWidth || 1200;
        var vh = window.innerHeight || 800;
        var tx = Math.round(clamp(cardBox.right - BEE_W - 6, 8, Math.max(8, vw - BEE_W - 8)));
        var ty = Math.round(clamp(cardBox.top - 10, 8, Math.max(8, vh - BEE_H - 8)));
        if (Math.hypot(tx - rec.x, ty - rec.y) > 18) {
          flyBeeTo(rec, tx, ty, null);
        }
      }
    }

    if (toStatus === "blocked") {
      bumpBlocked(rec);
    } else if (toStatus === "done") {
      hopBuzz(rec);
    }
  }

  function pointForSource(handle) {
    var bee = findBee(handle);
    if (bee && !bee.hidden) {
      return { x: bee.x + BEE_W * 0.5, y: bee.y + BEE_H * 0.5 };
    }
    var form = typeof document.getElementById === "function" ? document.getElementById("msgForm") : null;
    var formBox = boxOf(form);
    if (formBox && (formBox.width > 0 || formBox.height > 0)) {
      return { x: formBox.left + formBox.width * 0.5, y: formBox.top + formBox.height * 0.5 };
    }
    var perch = typeof document.querySelector === "function" ? document.querySelector(".perch-wrap") : null;
    var perchBox = boxOf(perch);
    if (perchBox && (perchBox.width > 0 || perchBox.height > 0)) {
      return { x: perchBox.left + perchBox.width * 0.5, y: perchBox.top + perchBox.height * 0.5 };
    }
    return { x: 140, y: 90 };
  }

  function pointForTarget(handle) {
    var bee = findBee(handle);
    if (bee && !bee.hidden) {
      return { x: bee.x + BEE_W * 0.5, y: bee.y + BEE_H * 0.5 };
    }
    var head = typeof document.querySelector === "function" ? document.querySelector(".sidebar-head") : null;
    var headBox = boxOf(head);
    if (headBox && (headBox.width > 0 || headBox.height > 0)) {
      return { x: headBox.left + headBox.width * 0.5, y: headBox.top + headBox.height * 0.5 };
    }
    return { x: Math.max(120, (window.innerWidth || 1200) - 180), y: 120 };
  }

  function spawnPollenArc(x0, y0, x1, y1, durationMs, delayMs) {
    if (activePollen >= MAX_POLLEN || !canAnimate()) return;
    var pollen = tpl(".play-pollen");
    if (!pollen) return;
    var mx = (x0 + x1) * 0.5;
    var my = Math.min(y0, y1) - 36;
    activePollen++;
    fx.appendChild(pollen);
    var anim = safeAnimate(
      pollen,
      [
        { transform: "translate3d(" + Math.round(x0 - 3.5) + "px," + Math.round(y0 - 3.5) + "px,0) scale(0.8)", opacity: 0.95 },
        { transform: "translate3d(" + Math.round(mx - 3.5) + "px," + Math.round(my - 3.5) + "px,0) scale(1.15)", opacity: 1, offset: 0.5 },
        { transform: "translate3d(" + Math.round(x1 - 3.5) + "px," + Math.round(y1 - 3.5) + "px,0) scale(0.6)", opacity: 0 }
      ],
      { duration: durationMs, delay: delayMs || 0, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" }
    );
    var cleanup = function () {
      activePollen = Math.max(0, activePollen - 1);
      removeNode(pollen);
    };
    if (anim) {
      anim.onfinish = cleanup;
      anim.oncancel = cleanup;
    } else {
      cleanup();
    }
  }

  function handleMessageSent(detail) {
    if (!canAnimate()) return;
    var from = detail && detail.from ? String(detail.from) : "";
    var to = detail && detail.to ? String(detail.to) : "";
    var src = pointForSource(from);

    if (!to || to === "@all") {
      var now = Date.now();
      if (now - lastWaggleAt >= 500) {
        lastWaggleAt = now;
        waggleSwarm(45);
      }
      spawnPollenArc(src.x, src.y, src.x - 36, src.y - 20, 420, 0);
      spawnPollenArc(src.x, src.y, src.x + 36, src.y - 22, 420, 60);
      return;
    }

    var dst = pointForTarget(to);
    spawnPollenArc(src.x, src.y, dst.x, dst.y, 380, 0);
  }

  function celebrateBoard(boardId, taskCount) {
    if (!boardId || !taskCount || taskCount < 1 || !canAnimate()) return;
    var now = Date.now();
    if (celebratedBoards[boardId] && now - celebratedBoards[boardId] < 300000) return;
    celebratedBoards[boardId] = now;

    waggleSwarm(55);

    var wall = typeof document.querySelector === "function" ? document.querySelector(".wall-band") : null;
    var rect = boxOf(wall);
    if (!rect) return;

    var count = 24;
    for (var i = 0; i < count; i++) {
      var grain = tpl(".play-confetti");
      if (!grain) break;
      addClass(grain, "c" + (1 + (i % 4)));
      var x = rect.left + 20 + Math.random() * Math.max(40, rect.width - 40);
      var drift = (Math.random() - 0.5) * 72;
      var yStart = Math.max(0, rect.bottom - 18);
      var yEnd = yStart + 64 + Math.random() * 82;
      var dur = 1400 + Math.random() * 700;
      fx.appendChild(grain);
      (function (node, sx, dx, sy, ey, durationMs, delayMs) {
        var anim = safeAnimate(
          node,
          [
            { transform: "translate3d(" + Math.round(sx) + "px," + Math.round(sy) + "px,0) scale(1)", opacity: 0.95 },
            { transform: "translate3d(" + Math.round(sx + dx) + "px," + Math.round(ey) + "px,0) scale(0.55)", opacity: 0 }
          ],
          { duration: durationMs, delay: delayMs, easing: "cubic-bezier(0.2, 0.5, 0.4, 1)", fill: "backwards" }
        );
        var done = function () { removeNode(node); };
        if (anim) {
          anim.onfinish = done;
          anim.oncancel = done;
        } else {
          done();
        }
      })(grain, x, drift, yStart, yEnd, dur, i * 18);
    }
  }

  function animateThemeToggle(detail) {
    var apply = detail && typeof detail.apply === "function" ? detail.apply : null;
    if (!apply) return;
    if (themeTransitioning) return;
    if (!canAnimate() || typeof document.startViewTransition !== "function") {
      apply();
      return;
    }
    themeTransitioning = true;
    var x = typeof detail.x === "number" ? detail.x : (window.innerWidth || 1200) * 0.85;
    var y = typeof detail.y === "number" ? detail.y : 24;
    var radius = Math.hypot(
      Math.max(x, (window.innerWidth || 1200) - x),
      Math.max(y, (window.innerHeight || 800) - y)
    );
    var vt;
    try {
      vt = document.startViewTransition(function () { apply(); });
    } catch (_err) {
      themeTransitioning = false;
      apply();
      return;
    }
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
    Promise.resolve(vt.finished).then(
      function () { themeTransitioning = false; },
      function () { themeTransitioning = false; }
    );
  }

  on(document, "swarm:play", function (ev) {
    var detail = ev && ev.detail;
    if (!detail || !detail.kind) return;
    if (detail.kind === "swarm_sync") {
      syncSwarm(detail);
    } else if (detail.kind === "task_claimed") {
      handleTaskClaimed(detail);
    } else if (detail.kind === "task_moved") {
      handleTaskMoved(detail);
    } else if (detail.kind === "message_sent") {
      handleMessageSent(detail);
    } else if (detail.kind === "board_completed") {
      celebrateBoard(detail.boardId || "", Number(detail.taskCount || 0));
    } else if (detail.kind === "theme_toggle") {
      animateThemeToggle(detail);
    }
  });

  on(window, "resize", scheduleReanchor);
  bindKanbanScroll();

  if (bootSnapshot && Array.isArray(bootSnapshot.agents) && bootSnapshot.agents.length > 0) {
    syncSwarm({
      agents: bootSnapshot.agents,
      tasks: Array.isArray(bootSnapshot.tasks) ? bootSnapshot.tasks : [],
      activeAgent: ""
    });
  }
})();
`;
