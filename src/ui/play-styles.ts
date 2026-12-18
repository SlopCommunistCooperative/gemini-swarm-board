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

#swarm-bees {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 30;
  overflow: hidden;
}

.bee-ledge {
  position: absolute;
  left: 1.25rem;
  right: 1.25rem;
  bottom: -1px;
  height: 26px;
  display: flex;
  align-items: flex-end;
  gap: 0.75rem;
  pointer-events: none;
  z-index: 5;
}
.bee-ledge.hydrated {
  display: none;
}

.bee-ssr {
  display: inline-block;
  width: 34px;
  height: 25px;
  flex-shrink: 0;
}

.bee {
  position: absolute;
  left: 0;
  top: 0;
  width: 34px;
  height: 25px;
  pointer-events: auto;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  will-change: transform, opacity;
  -webkit-tap-highlight-color: transparent;
}
.bee.bee-dragging {
  cursor: grabbing;
  z-index: 5;
}
.bee.bee-filtered {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  border-radius: var(--r-pill);
}
.bee.bee-filtered .bee-svg {
  transform: scale(1.08);
}
.bee.bee-filtered.bee-face-left .bee-svg {
  transform: scaleX(-1.08) scaleY(1.08);
}
.bee.bee-hidden {
  opacity: 0;
  pointer-events: none;
}

.bee-svg {
  display: block;
  width: 34px;
  height: 25px;
  overflow: visible;
  transform-origin: 50% 50%;
}
.bee.bee-face-left .bee-svg {
  transform: scaleX(-1);
}

.bee-p0 { --bee-accent: var(--bee-accent-0, #165e7a); }
.bee-p1 { --bee-accent: var(--bee-accent-1, #b4532a); }
.bee-p2 { --bee-accent: var(--bee-accent-2, #3b7a57); }
.bee-p3 { --bee-accent: var(--bee-accent-3, #9a6b24); }
.bee-p4 { --bee-accent: var(--bee-accent-4, #2f6c78); }
.bee-p5 { --bee-accent: var(--bee-accent-5, #8a4b52); }

.bee-body { fill: var(--bee-gold, #dfa436); }
.bee-ink, .bee-head { fill: var(--bee-ink, #1c2127); }
.bee-outline {
  fill: none;
  stroke: var(--bee-ink, #1c2127);
  stroke-width: 1.25;
}
.bee-accent { fill: var(--bee-accent, var(--accent, #165e7a)); }
.bee-antenna, .bee-legs {
  fill: none;
  stroke: var(--bee-ink, #1c2127);
  stroke-width: 1.15;
  stroke-linecap: round;
}
.bee-eye { fill: var(--desk, #fbfaf6); }
.bee-lid {
  fill: none;
  stroke: var(--desk, #fbfaf6);
  stroke-width: 1.15;
  stroke-linecap: round;
  opacity: 0;
}
.bee-wing-l path, .bee-wing-r path {
  fill: var(--bee-wing, #fbfaf6);
  fill-opacity: 0.82;
  stroke: var(--bee-wing-edge, #857e71);
  stroke-width: 1;
  stroke-linejoin: round;
}
.bee-wing-l {
  transform-box: fill-box;
  transform-origin: 82% 92%;
}
.bee-wing-r {
  transform-box: fill-box;
  transform-origin: 15% 92%;
}
.bee-body-group {
  transform-box: fill-box;
  transform-origin: 50% 88%;
}
.bee-pollen {
  fill: var(--bee-pollen, #e8b63a);
  stroke: var(--bee-ink, #1c2127);
  stroke-width: 0.55;
  opacity: 0;
}
.bee-puff {
  fill: none;
  stroke: var(--warn, #b43c18);
  stroke-width: 1.25;
  stroke-linecap: round;
  opacity: 0;
  transform-box: fill-box;
  transform-origin: 20% 80%;
}
.bee-z {
  fill: none;
  stroke: var(--ink-wall, #4c5358);
  stroke-width: 1.1;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0;
  transform-box: fill-box;
  transform-origin: 50% 80%;
}

.bee-working .bee-pollen { opacity: 1; }
.bee.bee-working .bee-body-group {
  animation: bee-bob 1.45s ease-in-out infinite alternate;
}
.bee.bee-working .bee-wing-l {
  animation: bee-wing-l 120ms ease-in-out infinite alternate;
}
.bee.bee-working .bee-wing-r {
  animation: bee-wing-r 120ms ease-in-out infinite alternate;
}

.bee.bee-review .bee-body-group {
  animation: bee-inspect 2.1s ease-in-out infinite alternate;
}
.bee.bee-review .bee-wing-l {
  animation: bee-wing-l 185ms ease-in-out infinite alternate;
}
.bee.bee-review .bee-wing-r {
  animation: bee-wing-r 185ms ease-in-out infinite alternate;
}

.bee-blocked .bee-puff { opacity: 1; }
.bee.bee-blocked .bee-body-group {
  animation: bee-bump 1.55s ease-in-out infinite;
}
.bee.bee-blocked .bee-wing-l {
  animation: bee-wing-l 210ms ease-in-out infinite alternate;
}
.bee.bee-blocked .bee-wing-r {
  animation: bee-wing-r 210ms ease-in-out infinite alternate;
}
.bee.bee-blocked .bee-puff {
  animation: bee-puff-pulse 1.55s ease-out infinite;
}

.bee-resting .bee-wing-l {
  transform: rotate(-30deg) translateY(2px);
}
.bee-resting .bee-wing-r {
  transform: rotate(-56deg) translate(-2px, 2.5px);
}
.bee-resting .bee-eye { opacity: 0; }
.bee-resting .bee-lid { opacity: 1; }
.bee-resting .bee-z { opacity: 0.72; }
.bee.bee-resting .bee-body-group {
  animation: bee-breathe 2.1s ease-in-out infinite alternate;
}
.bee.bee-resting .bee-z {
  animation: bee-z-float 2.6s ease-out infinite;
}

.bee.bee-dragging .bee-body-group { animation: none; }
.bee.bee-dragging .bee-wing-l {
  transform: none;
  animation: bee-wing-l 65ms ease-in-out infinite alternate;
}
.bee.bee-dragging .bee-wing-r {
  transform: none;
  animation: bee-wing-r 65ms ease-in-out infinite alternate;
}
.bee.bee-dragging .bee-eye { opacity: 1; }
.bee.bee-dragging .bee-lid { opacity: 0; }
.bee.bee-dragging .bee-z { opacity: 0; animation: none; }

.bee-tip {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 6px);
  transform: translate3d(-50%, 2px, 0);
  background: var(--ink);
  color: var(--desk);
  border-radius: var(--r-chip);
  padding: 0.1875rem 0.5rem;
  font-size: var(--t-xs);
  line-height: 1.3;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 120ms var(--ease-out), transform 120ms var(--ease-out);
  z-index: 10;
}
.bee.bee-tip-left .bee-tip {
  left: 0;
  transform: translate3d(0, 2px, 0);
}
.bee.bee-tip-right .bee-tip {
  left: auto;
  right: 0;
  transform: translate3d(0, 2px, 0);
}
.bee:hover .bee-tip,
.bee:focus-visible .bee-tip {
  opacity: 1;
  transform: translate3d(-50%, 0, 0);
}
.bee.bee-tip-left:hover .bee-tip,
.bee.bee-tip-left:focus-visible .bee-tip,
.bee.bee-tip-right:hover .bee-tip,
.bee.bee-tip-right:focus-visible .bee-tip {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}
.bee.bee-dragging .bee-tip {
  opacity: 0;
}

@keyframes bee-bob {
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(0, -2.5px, 0); }
}
@keyframes bee-inspect {
  from { transform: translate3d(0, 0, 0) rotate(-3deg); }
  to { transform: translate3d(0, -1.8px, 0) rotate(4deg); }
}
@keyframes bee-bump {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
  20% { transform: translate3d(-2px, -1px, 0) rotate(-5deg); }
  42% { transform: translate3d(2px, 0, 0) rotate(4deg); }
  65% { transform: translate3d(-1.5px, -1px, 0) rotate(-3deg); }
}
@keyframes bee-breathe {
  from { transform: scale(1, 1); }
  to { transform: scale(1.01, 1.05); }
}
@keyframes bee-wing-l {
  from { transform: rotate(-16deg); }
  to { transform: rotate(12deg); }
}
@keyframes bee-wing-r {
  from { transform: rotate(16deg); }
  to { transform: rotate(-12deg); }
}
@keyframes bee-puff-pulse {
  0% { transform: translate3d(0, 1px, 0) scale(0.82); opacity: 0.9; }
  65% { transform: translate3d(1.5px, -2px, 0) scale(1.08); opacity: 0.75; }
  100% { transform: translate3d(2.5px, -3.5px, 0) scale(1.18); opacity: 0; }
}
@keyframes bee-z-float {
  0% { transform: translate3d(0, 1.5px, 0) scale(0.85); opacity: 0; }
  28% { opacity: 0.8; }
  100% { transform: translate3d(2.5px, -4px, 0) scale(1.05); opacity: 0; }
}

.play-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--edge);
}
.play-pollen {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--bee-pollen, #e8b63a);
  border: 1px solid var(--bee-ink, #1c2127);
}
.play-puff {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 1.5px solid var(--warn, #b43c18);
  background: transparent;
}
.play-confetti {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--bee-pollen, #e8b63a);
}
.play-confetti.c1 { background: var(--celebrate-1, #e0a62e); }
.play-confetti.c2 { background: var(--celebrate-2, #c9883b); }
.play-confetti.c3 { background: var(--celebrate-3, #165e7a); }
.play-confetti.c4 { background: var(--celebrate-4, #4d8b6f); }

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
  .landed { animation: none !important; }
  .bee, .bee *, .bee-ssr, .bee-ssr * {
    animation: none !important;
    transition: none !important;
  }
}
:root[data-motion="paused"] #swarm-fx { display: none; }
:root[data-motion="paused"] .landed { animation: none; }
:root[data-motion="paused"] .bee,
:root[data-motion="paused"] .bee *,
:root[data-motion="paused"] .bee-ssr,
:root[data-motion="paused"] .bee-ssr * {
  animation-play-state: paused !important;
  transition: none !important;
}
`;
