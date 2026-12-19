export const BEE_CSS = `
.bee {
  --bee-size: 34px;
  position: relative;
  display: inline-block;
  flex: none;
  width: var(--bee-size);
  aspect-ratio: 44 / 34;
  line-height: 0;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
}
.bee-p0 { --bee-acc: var(--bee-acc-0); }
.bee-p1 { --bee-acc: var(--bee-acc-1); }
.bee-p2 { --bee-acc: var(--bee-acc-2); }
.bee-p3 { --bee-acc: var(--bee-acc-3); }
.bee-p4 { --bee-acc: var(--bee-acc-4); }
.bee-p5 { --bee-acc: var(--bee-acc-5); }
.bee-svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  transform-origin: 50% 90%;
}
.bee.face-left .bee-svg { scale: -1 1; }
.bee .gold { fill: var(--bee-gold); }
.bee .ink { fill: var(--bee-ink); }
.bee .acc { fill: var(--bee-acc, var(--bee-acc-0)); }
.bee .head { stroke: var(--bee-rim); stroke-width: 0.9; }
.bee .legs, .bee .ant {
  fill: none;
  stroke: var(--bee-limb);
  stroke-width: 1.25;
  stroke-linecap: round;
}
.bee .eye {
  fill: var(--bee-eye);
  transform-box: fill-box;
  transform-origin: center;
}
.bee .lid {
  fill: none;
  stroke: var(--bee-eye);
  stroke-width: 1.25;
  stroke-linecap: round;
  opacity: 0;
}
.bee .w path {
  fill: var(--bee-wing);
  fill-opacity: 0.92;
  stroke: var(--bee-wing-edge);
  stroke-width: 0.9;
  stroke-linejoin: round;
}
.bee .wf { transform-box: view-box; transform-origin: 19.4px 14.2px; }
.bee .wb { transform-box: view-box; transform-origin: 21px 14px; }
.bee .pollen { opacity: 0; }
.bee .pollen circle { fill: var(--bee-pollen); stroke: var(--bee-ink); stroke-width: 0.6; }
.bee .loupe {
  opacity: 0;
  fill: color-mix(in srgb, var(--bee-eye) 50%, transparent);
  stroke: var(--bee-ink);
  stroke-width: 1.4;
  stroke-linecap: round;
  transform-box: view-box;
  transform-origin: 36px 29px;
}
.bee .puff {
  opacity: 0;
  fill: none;
  stroke: var(--warn);
  stroke-width: 1.6;
  stroke-linecap: round;
  transform-box: view-box;
  transform-origin: 36px 9px;
}
.bee .zz {
  opacity: 0;
  fill: none;
  stroke: var(--ink-wall);
  stroke-width: 1.3;
  stroke-linecap: round;
  stroke-linejoin: round;
  transform-box: view-box;
  transform-origin: 38px 6px;
}

.bee[data-state="resting"] .wf { transform: rotate(-52deg); }
.bee[data-state="resting"] .wb { transform: rotate(-80deg); }
.bee[data-state="resting"] .eye { opacity: 0; }
.bee[data-state="resting"] .lid { opacity: 1; }
.bee[data-state="resting"] .zz { opacity: 1; animation: bee-z 3.2s ease-out infinite; }
.bee[data-state="resting"] .bee-svg { animation: bee-breathe 2.6s ease-in-out infinite alternate; }

.bee[data-state="claimed"] .wf { transform: rotate(-16deg); }
.bee[data-state="claimed"] .wb { transform: rotate(-26deg); }
.bee[data-state="claimed"] .eye { animation: bee-blink 4.6s infinite; }

.bee[data-state="working"] .pollen { opacity: 1; }
.bee[data-state="working"] .bee-svg { animation: bee-hover 1.6s ease-in-out infinite alternate; }
.bee[data-state="working"] .wf { animation: bee-flap 95ms ease-in-out infinite alternate; }
.bee[data-state="working"] .wb { animation: bee-flap-b 95ms ease-in-out infinite alternate; }

.bee[data-state="review"] .loupe { opacity: 1; }
.bee[data-state="review"] .bee-svg { animation: bee-inspect 2.4s ease-in-out infinite alternate; }
.bee[data-state="review"] .wf { animation: bee-flap 170ms ease-in-out infinite alternate; }
.bee[data-state="review"] .wb { animation: bee-flap-b 170ms ease-in-out infinite alternate; }

.bee[data-state="blocked"] .wf { transform: rotate(-66deg); }
.bee[data-state="blocked"] .wb { transform: rotate(-88deg); }
.bee[data-state="blocked"] .puff { opacity: 1; animation: bee-puff 3.2s ease-out infinite; }
.bee[data-state="blocked"] .bee-svg { animation: bee-bump 3.2s ease-out infinite; }

.bee[data-state="offline"] { opacity: 0.5; filter: grayscale(0.85); }
.bee[data-state="offline"] .wf { transform: rotate(-52deg); }
.bee[data-state="offline"] .wb { transform: rotate(-80deg); }
.bee[data-state="offline"] .eye { opacity: 0; }
.bee[data-state="offline"] .lid { opacity: 1; }

.bee[data-state="flying"] .wf,
.bee[data-state="dragged"] .wf { animation: bee-flap 70ms linear infinite alternate; }
.bee[data-state="flying"] .wb,
.bee[data-state="dragged"] .wb { animation: bee-flap-b 70ms linear infinite alternate; }
.bee[data-state="dragged"] .eye { transform: scale(1.35); }

@keyframes bee-breathe { to { transform: scale(1.015, 1.05); } }
@keyframes bee-hover { from { transform: translateY(0); } to { transform: translateY(-3px); } }
@keyframes bee-inspect { from { transform: translateY(0) rotate(-4deg); } to { transform: translateY(-2px) rotate(3deg); } }
@keyframes bee-flap { from { transform: rotate(10deg) scaleY(1); } to { transform: rotate(-16deg) scaleY(0.55); } }
@keyframes bee-flap-b { from { transform: rotate(4deg) scaleY(0.9); } to { transform: rotate(-20deg) scaleY(0.5); } }
@keyframes bee-blink { 0%, 95%, 100% { transform: none; } 97% { transform: scaleY(0.12); } }
@keyframes bee-z { 0% { transform: translate(0, 3px) scale(0.8); opacity: 0; } 30% { opacity: 1; } 100% { transform: translate(3px, -5px) scale(1.05); opacity: 0; } }
@keyframes bee-bump { 0%, 22%, 100% { transform: none; } 4% { transform: translateX(-2px) rotate(-7deg); } 9% { transform: translateX(2px) rotate(6deg); } 14% { transform: translateX(-1px) rotate(-3deg); } }
@keyframes bee-puff { 0% { transform: scale(0.7); opacity: 0.2; } 8% { transform: scale(1.12); opacity: 1; } 40%, 100% { transform: none; opacity: 0.85; } }

:root[data-motion="paused"] .bee *,
:root[data-motion="paused"] .bee-svg { animation-play-state: paused !important; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
:root[data-motion="reduced"] *,
:root[data-motion="reduced"] *::before,
:root[data-motion="reduced"] *::after { animation: none !important; transition: none !important; }
@media (forced-colors: active) {
  .btn, .card, .perch-tag { border: 1px solid ButtonBorder; }
  .bee { forced-color-adjust: none; }
}
`;

const PLAY_TRANSIENT_CSS = `
.bee-card {
  position: absolute;
  z-index: 40;
  right: -0.5rem;
  bottom: calc(100% + 0.5rem);
  width: 15.5rem;
  padding: 0.625rem 0.75rem;
  border-radius: var(--r-field);
  background: var(--ink);
  color: var(--desk);
  font-size: var(--t-sm);
  line-height: 1.4;
  text-align: start;
  box-shadow: 0 8px 24px var(--shadow);
  pointer-events: none;
  animation: pop 140ms var(--ease-out);
}
.bee-card b { font-weight: 600; }
.bee-card .m {
  display: block;
  opacity: 0.72;
  font-size: var(--t-xs);
  margin-top: 0.25rem;
}
.bee-card .s { display: block; margin-top: 0.125rem; }
.bee-card .s.bad { color: color-mix(in srgb, var(--warn) 55%, var(--desk)); }
.bee-card.below { bottom: auto; top: calc(100% + 0.5rem); }
.bee-card.left { right: auto; left: -0.5rem; }
.perch-slot .bee-card { right: auto; left: 50%; margin-left: -7.75rem; }
@keyframes pop { from { opacity: 0; transform: translateY(3px) scale(0.98); } }

#fx {
  position: fixed;
  inset: 0;
  z-index: 60;
  pointer-events: none;
  overflow: hidden;
  contain: strict;
}
#fx > * { position: absolute; left: 0; top: 0; }
#fx .bee { will-change: transform; }
.dot { width: 4px; height: 4px; margin: -2px; border-radius: 50%; background: var(--trail); }
.grain {
  width: 8px;
  height: 8px;
  margin: -4px;
  border-radius: 50%;
  background: var(--bee-pollen);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bee-ink) 70%, transparent);
}
.paper {
  width: 16px;
  height: 12px;
  margin: -6px -8px;
  border-radius: 2px;
  background: var(--desk);
  box-shadow: inset 0 0 0 1px var(--edge);
}
.paper::after {
  content: "";
  position: absolute;
  left: 3px;
  right: 3px;
  top: 5px;
  height: 1px;
  background: var(--edge);
}
.scrap { width: 7px; height: 11px; border-radius: 1px; background: var(--p, var(--party-1)); }
.p1 { --p: var(--party-1); }
.p2 { --p: var(--party-2); }
.p3 { --p: var(--party-3); }
.p4 { --p: var(--party-4); }
.p5 { --p: var(--party-5); }
.spark { width: 7px; height: 2px; margin: -1px -3.5px; border-radius: 1px; background: var(--warn); }
.held { z-index: 31; cursor: grabbing !important; }
.holding, .holding * { cursor: grabbing !important; user-select: none; -webkit-user-select: none; }

::view-transition-old(root),
::view-transition-new(root) {
  animation: none;
  mix-blend-mode: normal;
}
`;

export const PLAY_CSS = BEE_CSS + PLAY_TRANSIENT_CSS;
