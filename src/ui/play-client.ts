export const MAGPIE_SVG = `<span id="swarm-magpie" aria-hidden="true"><svg viewBox="0 0 42 30" width="38" height="28" focusable="false" aria-hidden="true"><g class="magpie-tail"><polygon class="magpie-body" points="2,24 14,17 16,20 3,27"/></g><path class="magpie-body" d="M13 17c3-5 8-7 13-6 2 1 3 3 3 5 0 4-4 7-10 7-3 0-5-1-6-6z"/><path class="magpie-belly" d="M16 18c2-2 5-3 8-2 2 1 2 4-1 6-3 1-6 0-7-4z"/><g class="magpie-wing"><path class="magpie-body" d="M14 15c4-3 9-3 12 0-3 2-8 3-12 0z"/><path class="magpie-wing-glint" d="M16 15.2c3-1.4 6.5-1.2 8.8 0.3-2.6 1.2-6 1.2-8.8-0.3z"/></g><g class="magpie-head"><circle class="magpie-body" cx="28" cy="11" r="4.2"/><circle class="magpie-belly" cx="29.2" cy="10.2" r="0.85"/><polygon class="magpie-beak" points="31.5,10 37.5,11.3 31.5,12.6"/></g><path class="magpie-body" d="M21 23h1.4v5.5H21zm4 0h1.4v5.5H25z"/></svg></span>`;

export const PLAY_TEMPLATES = `<template id="swarm-play-templates" aria-hidden="true"><svg class="play-slip" viewBox="0 0 18 12" width="18" height="12" focusable="false" aria-hidden="true"><rect class="play-slip-body" x="0.5" y="0.5" width="17" height="11" rx="1.5"/><path class="play-slip-fold" d="M1.5 1.5L9 7l7.5-5.5"/></svg><i class="play-confetti"></i></template>`;

export const PLAY_CLIENT = `
(function () {
  "use strict";

  var root = document.documentElement;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var fx = document.createElement("div");
  fx.id = "swarm-fx";
  fx.setAttribute("aria-hidden", "true");
  document.body.appendChild(fx);

  var lastHopAt = 0;
  var lastMoveCueAt = 0;
  var activeSlips = 0;
  var celebratedBoards = Object.create(null);
  var themeTransitioning = false;
  var currentPerchX = 0;

  function canAnimate() {
    return !reducedMotion.matches && root.dataset.motion !== "paused" && !document.hidden;
  }

  function tpl(selector) {
    var host = document.getElementById("swarm-play-templates");
    if (!host || !host.content) return null;
    var node = host.content.querySelector(selector);
    return node ? node.cloneNode(true) : null;
  }

  function findMagpie() {
    return document.getElementById("swarm-magpie");
  }

  function perchOffsetFor(agentName) {
    var wrap = document.querySelector(".perch-wrap");
    if (!wrap) return 0;
    var wrapRect = wrap.getBoundingClientRect();
    var target = null;
    if (agentName) {
      var buttons = wrap.querySelectorAll("[data-agent-name]");
      for (var i = 0; i < buttons.length; i++) {
        if (buttons[i].dataset.agentName === agentName) {
          target = buttons[i];
          break;
        }
      }
    }
    if (!target) {
      target = wrap.querySelector("[data-agent-name]");
    }
    if (!target) return 0;
    var targetRect = target.getBoundingClientRect();
    var baseLeft = 20;
    var maxX = Math.max(0, wrapRect.width - 64);
    var desired = targetRect.left - wrapRect.left + targetRect.width * 0.5 - 19 - baseLeft;
    return Math.max(0, Math.min(maxX, Math.round(desired)));
  }

  function placeMagpie(agentName) {
    var bird = findMagpie();
    if (!bird) return;
    currentPerchX = perchOffsetFor(agentName);
    bird.style.transform = "translate3d(" + currentPerchX + "px, 0, 0)";
  }

  function hopToAgent(agentName) {
    var bird = findMagpie();
    if (!bird) return;
    var nextX = perchOffsetFor(agentName);
    var prevX = currentPerchX;
    currentPerchX = nextX;
    bird.style.transform = "translate3d(" + nextX + "px, 0, 0)";

    var now = Date.now();
    if (!canAnimate() || typeof bird.animate !== "function" || now - lastHopAt < 800) {
      return;
    }
    lastHopAt = now;
    var midX = (prevX + nextX) * 0.5;
    var dir = nextX >= prevX ? 1 : -1;
    bird.animate(
      [
        { transform: "translate3d(" + prevX + "px, 0, 0) scaleX(" + dir + ")" },
        { transform: "translate3d(" + midX + "px, -11px, 0) rotate(" + (dir * -7) + "deg) scaleX(" + dir + ")", offset: 0.45 },
        { transform: "translate3d(" + nextX + "px, 1px, 0) scale(1.04, 0.94) scaleX(" + dir + ")", offset: 0.85 },
        { transform: "translate3d(" + nextX + "px, 0, 0)" }
      ],
      { duration: 340, easing: "cubic-bezier(0.22, 1.12, 0.36, 1)" }
    );

    var tail = bird.querySelector(".magpie-tail");
    if (tail && typeof tail.animate === "function") {
      tail.animate(
        [
          { transform: "rotate(0deg)" },
          { transform: "rotate(-16deg)", offset: 0.45 },
          { transform: "rotate(0deg)" }
        ],
        { duration: 180, delay: 220, easing: "cubic-bezier(0.2, 0, 0, 1)" }
      );
    }
  }

  function reactToTaskMove(toStatus) {
    var bird = findMagpie();
    var now = Date.now();
    if (!bird || !canAnimate() || now - lastMoveCueAt < 600) return;
    lastMoveCueAt = now;

    if (toStatus === "done") {
      var wing = bird.querySelector(".magpie-wing");
      if (wing && typeof wing.animate === "function") {
        wing.animate(
          [
            { transform: "rotate(0deg)" },
            { transform: "rotate(-22deg) translateY(-1px)", offset: 0.45 },
            { transform: "rotate(0deg)" }
          ],
          { duration: 220, easing: "cubic-bezier(0.22, 1.12, 0.36, 1)" }
        );
      }
      return;
    }

    if (toStatus === "blocked") {
      var head = bird.querySelector(".magpie-head");
      if (head && typeof head.animate === "function") {
        head.animate(
          [
            { transform: "rotate(0deg)" },
            { transform: "rotate(-12deg)", offset: 0.3 },
            { transform: "rotate(10deg)", offset: 0.65 },
            { transform: "rotate(0deg)" }
          ],
          { duration: 260, easing: "cubic-bezier(0.2, 0, 0, 1)" }
        );
      }
    }
  }

  function flyMessageSlip(fromAgent) {
    if (!canAnimate() || activeSlips >= 3) return;
    var slip = tpl(".play-slip");
    var busHead = document.querySelector(".sidebar-head");
    if (!slip || !busHead) return;

    var busRect = busHead.getBoundingClientRect();
    if (busRect.width === 0 && busRect.height === 0) return;

    var source = null;
    if (fromAgent) {
      var buttons = document.querySelectorAll("[data-agent-name]");
      for (var i = 0; i < buttons.length; i++) {
        if (buttons[i].dataset.agentName === fromAgent) {
          source = buttons[i];
          break;
        }
      }
    }
    if (!source) source = document.getElementById("msgForm") || findMagpie();
    if (!source) return;

    var fromRect = source.getBoundingClientRect();
    var x0 = fromRect.left + fromRect.width * 0.5 - 9;
    var y0 = fromRect.top + fromRect.height * 0.5 - 6;
    var x1 = busRect.left + busRect.width * 0.5 - 9;
    var y1 = busRect.top + busRect.height * 0.5 - 6;
    var mx = (x0 + x1) * 0.5;
    var my = Math.min(y0, y1) - 34;

    activeSlips++;
    fx.appendChild(slip);
    var anim = slip.animate(
      [
        { transform: "translate3d(" + x0 + "px," + y0 + "px,0) scale(0.85) rotate(-8deg)", opacity: 0.95 },
        { transform: "translate3d(" + mx + "px," + my + "px,0) scale(1.04) rotate(6deg)", opacity: 1, offset: 0.5 },
        { transform: "translate3d(" + x1 + "px," + y1 + "px,0) scale(0.72) rotate(12deg)", opacity: 0 }
      ],
      { duration: 320, easing: "cubic-bezier(0.2, 0, 0, 1)" }
    );
    var done = function () {
      activeSlips = Math.max(0, activeSlips - 1);
      if (slip.parentNode) slip.parentNode.removeChild(slip);
    };
    anim.onfinish = done;
    anim.oncancel = done;
  }

  function celebrateBoard(boardId, taskCount) {
    if (!boardId || !taskCount || taskCount < 1 || !canAnimate()) return;
    var now = Date.now();
    if (celebratedBoards[boardId] && now - celebratedBoards[boardId] < 300000) return;
    celebratedBoards[boardId] = now;

    var wall = document.querySelector(".wall-band");
    if (!wall) return;
    var rect = wall.getBoundingClientRect();
    var count = 24;
    for (var i = 0; i < count; i++) {
      var scrap = tpl(".play-confetti");
      if (!scrap) break;
      scrap.classList.add("c" + (1 + (i % 4)));
      var x = rect.left + 20 + Math.random() * Math.max(40, rect.width - 40);
      var drift = (Math.random() - 0.5) * 68;
      var yStart = Math.max(0, rect.bottom - 18);
      var yEnd = yStart + 64 + Math.random() * 76;
      var rot = 220 + Math.random() * 440;
      var dur = 1400 + Math.random() * 700;
      fx.appendChild(scrap);
      (function (node) {
        var anim = node.animate(
          [
            { transform: "translate3d(" + x + "px," + yStart + "px,0) rotate(0deg)", opacity: 0.95 },
            { transform: "translate3d(" + (x + drift) + "px," + yEnd + "px,0) rotate(" + rot + "deg)", opacity: 0 }
          ],
          { duration: dur, delay: i * 18, easing: "cubic-bezier(0.2, 0.5, 0.4, 1)", fill: "backwards" }
        );
        var removeNode = function () { if (node.parentNode) node.parentNode.removeChild(node); };
        anim.onfinish = removeNode;
        anim.oncancel = removeNode;
      })(scrap);
    }

    var bird = findMagpie();
    if (bird && typeof bird.animate === "function") {
      bird.animate(
        [
          { transform: "translate3d(" + currentPerchX + "px, 0, 0)" },
          { transform: "translate3d(" + currentPerchX + "px, -13px, 0) rotate(-6deg)", offset: 0.42 },
          { transform: "translate3d(" + currentPerchX + "px, 0, 0)" }
        ],
        { duration: 360, easing: "cubic-bezier(0.22, 1.12, 0.36, 1)" }
      );
    }
  }

  function animateThemeToggle(detail) {
    var apply = typeof detail.apply === "function" ? detail.apply : null;
    if (!apply) return;
    if (themeTransitioning) return;
    if (!canAnimate() || typeof document.startViewTransition !== "function") {
      apply();
      return;
    }
    themeTransitioning = true;
    var x = typeof detail.x === "number" ? detail.x : window.innerWidth * 0.85;
    var y = typeof detail.y === "number" ? detail.y : 24;
    var radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );
    var vt;
    try {
      vt = document.startViewTransition(function () { apply(); });
    } catch (err) {
      themeTransitioning = false;
      apply();
      return;
    }
    vt.ready.then(
      function () {
        root.animate(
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

  document.addEventListener("swarm:play", function (ev) {
    var detail = ev && ev.detail;
    if (!detail || !detail.kind) return;
    if (detail.kind === "perch_sync") {
      placeMagpie(detail.assignee || "");
    } else if (detail.kind === "task_claimed") {
      hopToAgent(detail.assignee || "");
    } else if (detail.kind === "task_moved") {
      reactToTaskMove(detail.toStatus || "");
    } else if (detail.kind === "message_sent") {
      flyMessageSlip(detail.from || "");
    } else if (detail.kind === "board_completed") {
      celebrateBoard(detail.boardId || "", Number(detail.taskCount || 0));
    } else if (detail.kind === "theme_toggle") {
      animateThemeToggle(detail);
    }
  });

  window.addEventListener("resize", function () {
    placeMagpie("");
  });

  placeMagpie("");
})();
`;
