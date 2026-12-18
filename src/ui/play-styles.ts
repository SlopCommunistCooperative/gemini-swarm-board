export const PLAY_CSS = `
#swarm-fx {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 60;
  overflow: hidden;
}
#swarm-fx > * {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
  will-change: transform, opacity;
}

#swarm-magpie {
  position: absolute;
  left: 1.25rem;
  bottom: -1px;
  width: 38px;
  height: 28px;
  pointer-events: none;
  transform-origin: 50% 92%;
  will-change: transform;
  z-index: 5;
}
#swarm-magpie svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.magpie-body { fill: var(--bird-ink); }
.magpie-belly { fill: var(--bird-belly); }
.magpie-wing-glint { fill: var(--bird-wing); }
.magpie-beak { fill: var(--bird-beak); }
.magpie-wing { transform-box: fill-box; transform-origin: 25% 50%; }
.magpie-tail { transform-box: fill-box; transform-origin: 100% 45%; }
.magpie-head { transform-box: fill-box; transform-origin: 35% 70%; }

.play-slip {
  width: 18px;
  height: 12px;
  overflow: visible;
}
.play-slip-body { fill: var(--note-paper); stroke: var(--edge); stroke-width: 1; }
.play-slip-fold { fill: none; stroke: var(--accent); stroke-width: 1.2; stroke-linecap: round; stroke-linejoin: round; }

.play-confetti {
  width: 7px;
  height: 10px;
  border-radius: 1px;
  background: var(--celebrate-1);
}
.play-confetti.c1 { background: var(--celebrate-1); }
.play-confetti.c2 { background: var(--celebrate-2); }
.play-confetti.c3 { background: var(--celebrate-3); }
.play-confetti.c4 { background: var(--celebrate-4); }

.landed {
  animation: swarm-landed 900ms ease-out;
}
@keyframes swarm-landed {
  from { background-color: var(--accent-soft); }
}

::view-transition-old(root),
::view-transition-new(root) {
  animation: none;
  mix-blend-mode: normal;
}

@media (prefers-reduced-motion: reduce) {
  #swarm-fx { display: none; }
  .landed { animation: none; }
}
:root[data-motion="paused"] #swarm-fx { display: none; }
:root[data-motion="paused"] .landed { animation: none; }
`;
