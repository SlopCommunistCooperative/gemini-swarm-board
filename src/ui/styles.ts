import { BEE_CSS } from "./play-styles.js";

const DARK_TOKENS = `
  color-scheme: dark;
  --wall: #1d242e;
  --wall-press: #27313e;
  --desk: #12171e;
  --field: #1a212b;
  --field-press: #242d3a;
  --ink: #eceae4;
  --ink-2: #a0abb8;
  --ink-wall: #a8b4c2;
  --line: #28323e;
  --edge: #6c7a89;
  --accent: #68b5d4;
  --accent-soft: #173240;
  --warn: #f2906b;
  --warn-soft: #341f19;
  --shadow: rgb(0 0 0 / 0.48);
  --scrim: rgb(0 0 0 / 0.5);

  --bee-gold: #e8b443;
  --bee-ink: #0e1318;
  --bee-eye: #f4f1ea;
  --bee-limb: #93a1b0;
  --bee-rim: #5d6b7a;
  --bee-wing: #c9d5df;
  --bee-wing-edge: #6c7a89;
  --bee-pollen: #f4c95c;
  --bee-acc-0: #68b5d4;
  --bee-acc-1: #e5a858;
  --bee-acc-2: #6bb592;
  --bee-acc-3: #f2906b;
  --bee-acc-4: #9ab0bf;
  --bee-acc-5: #b79bd6;
  --party-1: #f4c95c;
  --party-2: #e5a858;
  --party-3: #68b5d4;
  --party-4: #6bb592;
  --party-5: #f2906b;
  --trail: #6c7a89;
`;

export const TOKENS = `
:root {
  color-scheme: light dark;

  --wall: #ece6d9;
  --wall-press: #dfd7c6;
  --desk: #fbfaf6;
  --field: #f1ece1;
  --field-press: #e5dfd1;

  --ink: #1c2127;
  --ink-2: #565e66;
  --ink-wall: #4c5358;

  --line: #ded7c9;
  --edge: #857e71;

  --accent: #165e7a;
  --accent-soft: #e1eff5;
  --warn: #b43c18;
  --warn-soft: #fbeae3;
  --shadow: rgb(28 33 39 / 0.14);
  --scrim: rgb(28 33 39 / 0.32);

  --bee-gold: #dba02c;
  --bee-ink: #1e252e;
  --bee-eye: #fbfaf6;
  --bee-limb: #1e252e;
  --bee-rim: transparent;
  --bee-wing: #ffffff;
  --bee-wing-edge: #a89f8f;
  --bee-pollen: #f0c24b;
  --bee-acc-0: #1f6f8b;
  --bee-acc-1: #c9883b;
  --bee-acc-2: #4d8b6f;
  --bee-acc-3: #b45a38;
  --bee-acc-4: #6a7d8a;
  --bee-acc-5: #8a6fa8;
  --party-1: #e0a62e;
  --party-2: #c9883b;
  --party-3: #1f6f8b;
  --party-4: #4d8b6f;
  --party-5: #b45a38;
  --trail: #a89f8f;

  --sans: system-ui, -apple-system, "Segoe UI", Roboto, "PingFang SC", "Noto Sans CJK SC",
    "Noto Sans SC", "Microsoft YaHei", sans-serif;
  --mono: ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas,
    "DejaVu Sans Mono", "Noto Sans CJK SC", monospace;

  --t-xs: 0.75rem;
  --t-sm: 0.8125rem;
  --t-md: 0.9375rem;
  --t-lg: 1.0625rem;
  --t-xl: 1.375rem;
  --t-2xl: clamp(1.5rem, 1.1rem + 1.4vw, 2.125rem);

  --r-chip: 0.375rem;
  --r-field: 0.625rem;
  --r-card: 0.75rem;
  --r-panel: 1rem;
  --r-pill: 999px;

  --ease-out: cubic-bezier(0.2, 0, 0, 1);
  --ease-settle: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-spring: cubic-bezier(0.2, 1.3, 0.4, 1);
  --ease-rise: cubic-bezier(0.2, 0.7, 0.4, 1);
  --ease-fall: cubic-bezier(0.6, 0, 0.8, 0.4);
  --d-press: 80ms;
  --d-quick: 140ms;
  --d-panel: 220ms;
  --d-flip: 280ms;

  --gutter: clamp(1rem, 2.6vw, 2rem);
}

:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { ${DARK_TOKENS} }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { ${DARK_TOKENS} }
}
`;

const BASE = `
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
html, body { overflow-x: clip; }
body {
  margin: 0;
  background: var(--desk);
  color: var(--ink);
  font: 400 var(--t-md)/1.5 var(--sans);
  overflow-wrap: break-word;
}
h1, h2, h3, p, dl, dd, ul, ol, pre, figure { margin: 0; }
h1, h2, h3 { font-weight: 600; text-wrap: balance; }
h1 { font-size: var(--t-2xl); line-height: 1.2; letter-spacing: -0.02em; }
h2 { font-size: var(--t-xl); line-height: 1.3; letter-spacing: -0.012em; }
:lang(zh) h1, :lang(zh) h2, :lang(zh) h3 { letter-spacing: 0; }
ul, ol { padding: 0; list-style: none; }
code, pre, .mono { font-family: var(--mono); font-size: 0.92em; }
button, input, select, textarea { font: inherit; color: inherit; }
[hidden] { display: none !important; }
::selection { background: var(--accent); color: var(--desk); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.inline-form { display: contents; }
.sr, .sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  min-height: 2.5rem;
  padding: 0.375rem 1.125rem;
  border: 0;
  border-radius: var(--r-pill);
  background: var(--field);
  color: var(--ink);
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  text-decoration: none;
  transition: transform var(--d-quick) var(--ease-settle), background-color var(--d-quick) ease;
  -webkit-tap-highlight-color: transparent;
}
.btn:active { transform: scale(0.97); }
.btn.onwall { background: transparent; padding-inline: 0.875rem; }
.btn.primary, .btn[aria-pressed="true"] { background: var(--ink); color: var(--desk); }
.btn.sm { min-height: 2rem; padding: 0.25rem 0.875rem; font-size: var(--t-sm); }
.btn.bare { background: transparent; }
.btn.danger { background: var(--warn-soft); color: var(--warn); }
.btn:disabled { opacity: 0.55; cursor: not-allowed; }
.btn svg { flex: none; }
@media (hover: hover) {
  .btn:not(:disabled):hover { background: var(--field-press); }
  .btn.onwall:not(:disabled):hover { background: var(--wall-press); }
  .btn.primary:not(:disabled):hover,
  .btn[aria-pressed="true"]:not(:disabled):hover {
    background: color-mix(in srgb, var(--ink) 86%, var(--desk));
  }
}

.input, .pill, .textarea {
  width: 100%;
  min-height: 2.5rem;
  padding: 0.5rem 0.875rem;
  border: 1px solid var(--edge);
  border-radius: var(--r-field);
  background: var(--desk);
  color: var(--ink);
  caret-color: var(--accent);
}
.textarea {
  min-height: 5.5rem;
  line-height: 1.5;
  resize: vertical;
}
.pill {
  border: 0;
  border-radius: var(--r-pill);
  background: var(--field);
  padding-inline: 1rem;
}
.input:focus-visible, .pill:focus-visible, .textarea:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -1px;
}
.input::placeholder, .pill::placeholder, .textarea::placeholder {
  color: var(--ink-2);
  opacity: 1;
}

.note { color: var(--ink-2); font-size: var(--t-sm); }
.alert {
  padding: 0.625rem 0.875rem;
  border-radius: var(--r-field);
  background: var(--warn-soft);
  color: var(--ink);
}
.alert.bad { color: var(--warn); font-weight: 500; }
.facts { display: grid; gap: 0.625rem 1.5rem; }
.facts dt { color: var(--ink-2); font-size: var(--t-sm); }
.facts dd { overflow-wrap: anywhere; }
`;

const DASHBOARD = `
:root {
  --rail-w: clamp(340px, 27vw, 400px);
  --tools-h: 3.5rem;
  --slot-h: 3.25rem;
  --bar-h: 4rem;
}

body { min-height: 100svh; }

.page {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--rail-w);
  align-items: start;
  min-height: 100svh;
}
.main { min-width: 0; }

.wall { background: var(--wall); }
.bar {
  display: flex;
  align-items: center;
  gap: 0.25rem 0.5rem;
  min-height: var(--bar-h);
  padding: 0.75rem var(--gutter);
}
.brand {
  font-size: var(--t-lg);
  font-weight: 600;
  letter-spacing: -0.01em;
  margin-inline-end: 0.5rem;
  white-space: nowrap;
}
.board-select {
  flex: none;
  width: auto;
  min-width: 0;
  max-width: 20rem;
  min-height: 2.25rem;
  padding-block: 0.25rem;
  border: 1px solid color-mix(in srgb, var(--edge) 45%, transparent);
  background: var(--desk);
  font-weight: 500;
  font-size: var(--t-sm);
  cursor: pointer;
  text-overflow: ellipsis;
}
.spacer { flex: 1 1 auto; min-width: 0.5rem; }
.live {
  color: var(--ink-2);
  font-size: var(--t-xs);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.live.bad { color: var(--warn); font-weight: 500; }
.bar > .btn.primary { margin-inline-start: 0.25rem; }

.menu { position: relative; }
.menu > summary { list-style: none; }
.menu > summary::-webkit-details-marker { display: none; }
.menu[open] > summary { background: var(--wall-press); }
.menu-body {
  position: absolute;
  z-index: 50;
  inset-inline-end: 0;
  top: calc(100% + 0.5rem);
  width: min(21rem, calc(100vw - 2 * var(--gutter)));
  padding: 1.125rem;
  border-radius: var(--r-panel);
  background: var(--desk);
  box-shadow: 0 1px 2px var(--shadow), 0 12px 32px var(--shadow);
}
.menu-body .facts { grid-template-columns: 1fr; gap: 0.75rem; }
.menu-body code {
  display: block;
  padding: 0.375rem 0.625rem;
  border-radius: var(--r-chip);
  background: var(--field);
  font-size: var(--t-sm);
  overflow-wrap: anywhere;
}
.menu-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1rem;
  padding-top: 0.875rem;
  border-top: 1px solid var(--line);
}
.menu-only { display: none; }

.head { padding: 0.25rem var(--gutter) 1rem; }
.head h1 { max-width: 34ch; }
.board-goal {
  margin-top: 0.25rem;
  color: var(--ink-wall);
  font-size: var(--t-sm);
  max-width: 68ch;
}
.sub {
  margin-top: 0.375rem;
  color: var(--ink-wall);
  font-size: var(--t-lg);
  font-variant-numeric: tabular-nums;
}
.down { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem; }
.down .btn {
  min-height: 2.25rem;
  padding-inline: 0.875rem;
  background: var(--desk);
  font-weight: 400;
  font-size: var(--t-sm);
  max-width: 100%;
}
.down .btn b { color: var(--warn); font-weight: 600; }
.down .btn span { overflow: hidden; text-overflow: ellipsis; }
.conn { width: fit-content; margin-top: 0.75rem; }
.noscript-bar { margin-top: 0.75rem; }

.shelf-wrap {
  position: relative;
  background: var(--desk);
}
.shelf-wrap::before {
  content: "";
  position: absolute;
  inset: 0 0 auto 0;
  height: var(--slot-h);
  background: var(--wall);
  pointer-events: none;
}
.shelf {
  position: relative;
  display: flex;
  gap: 0.25rem;
  padding-inline: var(--gutter);
}
.perch-empty {
  padding: calc(var(--slot-h) + 0.375rem) 0 0.75rem;
  color: var(--ink-2);
  font-size: var(--t-sm);
}
.perch {
  flex: 1 1 0;
  min-width: 5.75rem;
  max-width: 9.5rem;
  display: grid;
  grid-template-rows: var(--slot-h) auto;
  justify-items: center;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
  text-align: center;
  -webkit-tap-highlight-color: transparent;
}
.perch:focus-visible { outline: none; }
.perch:focus-visible .perch-tag { outline: 2px solid var(--accent); outline-offset: 2px; }
.perch-slot {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: 100%;
  height: var(--slot-h);
}
.perch-slot .bee { --bee-size: 42px; margin-bottom: -3px; cursor: grab; }
.perch-slot::before {
  content: "";
  position: absolute;
  left: 50%;
  bottom: 0.25rem;
  width: 2rem;
  height: 1.75rem;
  margin-left: -1rem;
  background: var(--wall-press);
  clip-path: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%);
}
.perch-slot:has(.bee)::before { left: 62%; }
.perch-tag {
  display: grid;
  justify-items: center;
  max-width: 100%;
  margin: 0.375rem 0 0.75rem;
  padding: 0.25rem 0.625rem;
  border-radius: 0.75rem;
  line-height: 1.3;
  transition: background-color var(--d-quick) ease, color var(--d-quick) ease;
}
.perch-tag b {
  max-width: 100%;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.perch-tag span {
  max-width: 100%;
  color: var(--ink-2);
  font-size: var(--t-xs);
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.perch.is-blocked .perch-tag span { color: var(--warn); }
.perch[aria-pressed="true"] .perch-tag { background: var(--ink); color: var(--desk); }
.perch[aria-pressed="true"] .perch-tag span { color: inherit; }
@media (hover: hover) {
  .perch:hover .perch-tag { background: var(--field); }
  .perch[aria-pressed="true"]:hover .perch-tag { background: var(--ink); }
}

.cabinet-wrap {
  position: relative;
  flex: 0 0 auto;
  display: flex;
}
.perch-cabinet .perch-slot::before { display: none; }
.cabinet-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.375rem;
  height: 2rem;
  margin-bottom: 0.25rem;
  border-radius: var(--r-chip);
  background: var(--wall-press);
  color: var(--ink);
  font: 600 var(--t-xs) var(--mono);
  font-variant-numeric: tabular-nums;
}
.cabinet-icon svg { width: 1.5rem; height: 1.3rem; fill: var(--bee-gold); }
.cabinet-pop {
  position: absolute;
  inset-inline-end: 0;
  top: calc(100% + 0.25rem);
  background: var(--desk);
  border: 1px solid var(--line);
  border-radius: var(--r-panel);
  box-shadow: 0 1px 2px var(--shadow), 0 12px 32px var(--shadow);
  z-index: 35;
  width: min(21rem, calc(100vw - 2 * var(--gutter)));
  max-height: min(24rem, 58dvh);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0.5rem;
}
.cabinet-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.375rem 0.625rem 0.5rem;
  border-bottom: 1px solid var(--line);
  color: var(--ink-2);
  font-size: var(--t-xs);
  font-weight: 600;
}
.cabinet-item {
  display: grid;
  grid-template-columns: 2rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.625rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.375rem 0.625rem;
  border: 0;
  border-radius: var(--r-field);
  background: transparent;
  color: var(--ink);
  text-align: start;
  cursor: pointer;
  transition: background-color var(--d-quick) ease;
}
.cabinet-item .art { display: grid; place-items: center; width: 2rem; height: 1.625rem; }
.cabinet-item .art .bee { --bee-size: 30px; }
.cabinet-item .art .bee *, .cabinet-item .art .bee-svg { animation: none !important; }
.cabinet-item .who { display: grid; min-width: 0; line-height: 1.3; }
.cabinet-item .nm {
  font-weight: 600;
  font-size: var(--t-sm);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cabinet-item .rl {
  color: var(--ink-2);
  font-size: var(--t-xs);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cabinet-item .st {
  color: var(--ink-2);
  font-size: var(--t-xs);
  text-align: end;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.cabinet-item .st.bad { color: var(--warn); font-weight: 500; }
.cabinet-item[aria-pressed="true"] { background: var(--ink); color: var(--desk); }
.cabinet-item[aria-pressed="true"] .rl,
.cabinet-item[aria-pressed="true"] .st { color: inherit; opacity: 0.85; }
@media (hover: hover) {
  .cabinet-item:not([aria-pressed="true"]):hover { background: var(--field); }
}

.viewbar { display: none; }

.tools {
  position: sticky;
  top: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: var(--tools-h);
  padding: 0.5rem var(--gutter);
  background: var(--desk);
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.search { flex: none; width: 15rem; min-height: 2.25rem; font-size: var(--t-sm); }
.chips {
  display: flex;
  gap: 0.375rem;
  flex: 1 1 auto;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.chips::-webkit-scrollbar { display: none; }
.chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2rem;
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--line);
  border-radius: var(--r-pill);
  background: var(--desk);
  color: var(--ink-2);
  font-size: var(--t-sm);
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: transform var(--d-quick) var(--ease-settle), background-color var(--d-quick) ease;
}
.chip:active { transform: scale(0.97); }
.chip .n { font: var(--t-xs) var(--mono); font-variant-numeric: tabular-nums; opacity: 0.8; }
.chip[aria-pressed="true"] {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--desk);
}
@media (hover: hover) {
  .chip:not([aria-pressed="true"]):hover { background: var(--field); color: var(--ink); }
}
.focus-note {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: var(--t-sm);
  white-space: nowrap;
}
.focus-note b { font-weight: 600; }

.lanes {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
  align-items: start;
  padding: 1rem var(--gutter) 4rem;
}
.empty-board {
  grid-column: 1 / -1;
  padding: 3rem var(--gutter);
  text-align: center;
  color: var(--ink-2);
}
.empty-board h2 { color: var(--ink); margin-bottom: 0.5rem; }
.lane {
  min-width: 0;
  padding: 0 0.5rem 0.5rem;
  border-radius: var(--r-panel);
  background: var(--field);
}
.lane-head {
  position: sticky;
  top: var(--tools-h);
  z-index: 3;
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0.75rem 0.375rem 0.5rem;
  background: var(--field);
  list-style: none;
  cursor: default;
}
.lane-head::-webkit-details-marker { display: none; }
.lane-head h2 { font-size: var(--t-sm); font-weight: 600; letter-spacing: 0; }
.lane-head .n { color: var(--ink-2); font: var(--t-xs) var(--mono); font-variant-numeric: tabular-nums; }
.lane-head .chev {
  display: none;
  margin-inline-start: auto;
  color: var(--ink-2);
  transition: transform var(--d-quick) var(--ease-out);
}
.lane-body { display: grid; gap: 0.5rem; }
.lane-empty {
  padding: 1.5rem 0.5rem;
  color: var(--ink-2);
  font-size: var(--t-sm);
  text-align: center;
}

.card {
  position: relative;
  display: grid;
  gap: 0.3125rem;
  min-width: 0;
  padding: 0.6875rem 0.8125rem 0.75rem;
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  background: var(--desk);
  transition: border-color var(--d-quick) ease, opacity var(--d-quick) ease, transform var(--d-quick) var(--ease-out);
}
.card-open {
  position: absolute;
  inset: -1px;
  z-index: 1;
  padding: 0;
  border: 0;
  border-radius: inherit;
  background: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.card-top {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  min-height: 1.375rem;
}
.tid { color: var(--ink-2); font: 600 var(--t-xs)/1 var(--mono); }
.role {
  color: var(--ink-2);
  font-size: var(--t-xs);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pad { position: relative; z-index: 2; width: 2.5rem; height: 1.375rem; pointer-events: none; }
.pad .bee {
  --bee-size: 33px;
  position: absolute;
  right: -3px;
  bottom: -2px;
  pointer-events: auto;
  cursor: grab;
}
.card-title {
  font-size: var(--t-md);
  font-weight: 600;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.card-sum {
  color: var(--ink-2);
  font-size: var(--t-sm);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.card-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.5rem;
  margin-top: 0.125rem;
  color: var(--ink-2);
  font-size: var(--t-xs);
}
.card-foot .who b { color: var(--ink); font-weight: 600; }
.tag {
  padding: 0.0625rem 0.4375rem;
  border-radius: var(--r-chip);
  background: var(--field);
  color: var(--ink-2);
  font-size: var(--t-xs);
  white-space: nowrap;
}
.tag.id { font-family: var(--mono); }
.tag.blocked { background: var(--warn-soft); color: var(--warn); font-weight: 600; }
.why { color: var(--warn); font-size: var(--t-xs); line-height: 1.4; }
.card.dim { opacity: 0.36; }
.card.mine { border-color: var(--ink); }
.card.landed { animation: landed 1.4s ease-out; }
.card.lifting { z-index: 30; transform: none !important; }
@keyframes landed { from { background-color: var(--accent-soft); } }
@media (hover: hover) {
  .card:hover {
    border-color: color-mix(in srgb, var(--edge) 55%, var(--line));
    transform: translateY(-1px);
  }
  .card.mine:hover { border-color: var(--ink); }
}

.rail {
  position: sticky;
  top: 0;
  height: 100dvh;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border-inline-start: 1px solid var(--line);
  background: var(--desk);
}
.rail-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: var(--bar-h);
  padding: 1.125rem 1.25rem 0.75rem;
  border-bottom: 1px solid var(--line);
}
.rail-head h2 { font-size: var(--t-lg); }
.msgs {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0 1.25rem;
  scrollbar-width: thin;
}
.day {
  padding: 1rem 0 0.375rem;
  border-bottom: 1px solid var(--line);
  color: var(--ink-2);
  font-size: var(--t-xs);
  font-weight: 600;
}
.msg { padding: 0.75rem 0; border-bottom: 1px solid var(--line); }
.msg:last-child { border-bottom: 0; }
.mhead {
  display: flex;
  align-items: baseline;
  gap: 0.375rem;
  color: var(--ink-2);
  font-size: var(--t-sm);
  min-width: 0;
}
.mhead b { color: var(--ink); font-weight: 600; flex: none; }
.mhead .to { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mhead .mtask, .mhead time { flex: none; }
.mhead time {
  margin-inline-start: auto;
  font: var(--t-xs) var(--mono);
  font-variant-numeric: tabular-nums;
}
.mtask {
  padding: 0 0.375rem;
  border: 0;
  border-radius: var(--r-chip);
  background: var(--field);
  color: var(--ink);
  font: var(--t-xs)/1.6 var(--mono);
  cursor: pointer;
}
@media (hover: hover) {
  .mtask:hover { background: var(--field-press); }
}
.mbody { margin-top: 0.25rem; font-size: var(--t-sm); line-height: 1.55; }
.mbody code {
  padding: 0.0625rem 0.3125rem;
  border-radius: var(--r-chip);
  background: var(--field);
  font-size: 0.86em;
}
.mbody.collapsed { max-height: 9.5em; overflow: hidden; }
.msg-toggle {
  margin-top: 0.375rem;
  padding: 0.125rem 0.5rem;
  border: 1px solid var(--line);
  border-radius: var(--r-chip);
  background: var(--desk);
  color: var(--accent);
  font-size: var(--t-xs);
  cursor: pointer;
}
@media (hover: hover) {
  .msg-toggle:hover { background: var(--field); }
}
.msg.new { animation: landed 1.6s ease-out; }

.md-content { font-size: var(--t-sm); line-height: 1.6; color: var(--ink); }
.md-content .md-p { margin: 0 0 0.5rem; }
.md-content .md-p:last-child { margin-bottom: 0; }
.md-content strong { font-weight: 600; color: var(--ink); }
.md-content .md-h {
  margin: 0.75rem 0 0.375rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--ink);
}
.md-content .md-h1 { font-size: var(--t-md); }
.md-content .md-h2,
.md-content .md-h3,
.md-content .md-h4 { font-size: var(--t-sm); }
.md-content .md-list { margin: 0.25rem 0 0.5rem; padding-inline-start: 1.25rem; list-style: disc; }
.md-content ol.md-list { list-style: decimal; }
.md-content .md-list li { margin-bottom: 0.25rem; }
.md-content .md-code {
  font-family: var(--mono);
  font-size: 0.875em;
  background: var(--field);
  border: 1px solid var(--line);
  padding: 0.0625rem 0.3125rem;
  border-radius: var(--r-chip);
}
.md-content .md-pre {
  position: relative;
  margin: 0.5rem 0;
  padding: 0.6875rem 0.875rem;
  background: var(--field);
  border: 1px solid var(--line);
  border-radius: var(--r-field);
  overflow-x: auto;
  font-family: var(--mono);
  font-size: 0.8125rem;
  line-height: 1.5;
}
.md-content .md-lang {
  position: absolute;
  top: 0.375rem;
  inset-inline-end: 0.5rem;
  font-size: 0.6875rem;
  color: var(--ink-2);
  text-transform: uppercase;
}
.md-content .md-link {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.composer {
  position: relative;
  padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  background: var(--desk);
}
.compose {
  border: 1px solid var(--edge);
  border-radius: var(--r-panel);
  background: var(--desk);
  transition: border-color var(--d-quick) ease, box-shadow var(--d-quick) ease;
}
.compose:focus-within { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.to-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  padding: 0 0.75rem 0 0.875rem;
  border-bottom: 1px solid var(--line);
  cursor: text;
}
.to-row label { flex: none; color: var(--ink-2); font-size: var(--t-sm); }
.to-input {
  flex: 1 1 auto;
  min-width: 3rem;
  height: 2.375rem;
  padding: 0;
  border: 0;
  background: none;
  font-weight: 600;
  caret-color: var(--accent);
  text-overflow: ellipsis;
}
.to-input:focus-visible, .text-input:focus-visible { outline: none; }
.to-status {
  flex: 0 1 auto;
  min-width: 0;
  color: var(--ink-2);
  font-size: var(--t-xs);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.to-status.bad { color: var(--warn); font-weight: 500; }
.to-row .chev { flex: none; color: var(--ink-2); }
.text-row {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  padding: 0.3125rem 0.3125rem 0.3125rem 0.875rem;
}
.text-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 2.25rem;
  min-height: 2.25rem;
  max-height: 8rem;
  padding: 0.4375rem 0;
  border: 0;
  background: none;
  line-height: 1.4;
  resize: none;
  overflow-y: auto;
  caret-color: var(--accent);
}
.text-input::placeholder { color: var(--ink-2); opacity: 1; }
.composer .send { flex: none; height: 2.25rem; min-height: 2.25rem; padding-inline: 1rem; }
.combo-pop {
  position: absolute;
  z-index: 30;
  left: 1rem;
  bottom: calc(100% + 6px);
  width: min(23.5rem, calc(100% - 2rem));
  max-height: min(25rem, 58dvh);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0.375rem;
  border: 1px solid var(--line);
  border-radius: var(--r-panel);
  background: var(--desk);
  box-shadow: 0 1px 2px var(--shadow), 0 12px 32px var(--shadow);
  transform-origin: 1.5rem 100%;
  animation: rise 160ms var(--ease-out);
}
@keyframes rise { from { opacity: 0; transform: translateY(6px) scale(0.98); } }
.combo-group {
  padding: 0.5rem 0.625rem 0.25rem;
  color: var(--ink-2);
  font-size: var(--t-xs);
  font-weight: 600;
}
.opt {
  display: grid;
  grid-template-columns: 2rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.625rem;
  min-height: 2.875rem;
  padding: 0.375rem 0.625rem;
  border-radius: var(--r-field);
  cursor: pointer;
}
.opt .art { display: grid; place-items: center; width: 2rem; height: 1.625rem; }
.opt .art .bee { --bee-size: 30px; }
.opt .art .bee *, .opt .art .bee-svg { animation: none !important; }
.opt .hive, .opt .human { width: 1.5rem; height: 1.3rem; }
.opt .hive path { fill: var(--bee-gold); }
.opt .human { fill: var(--ink-2); }
.opt .who { display: grid; min-width: 0; line-height: 1.3; }
.opt .nm { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.opt .rl {
  color: var(--ink-2);
  font-size: var(--t-xs);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.opt .st {
  color: var(--ink-2);
  font-size: var(--t-xs);
  text-align: end;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.opt .st.bad { color: var(--warn); font-weight: 500; }
.opt[aria-selected="true"] { background: var(--field); }
.opt mark {
  background: none;
  color: inherit;
  text-decoration: underline 2px var(--accent);
  text-underline-offset: 2px;
}
.combo-empty { padding: 0.875rem 0.625rem; color: var(--ink-2); font-size: var(--t-sm); }
.combo-foot {
  margin-top: 0.25rem;
  padding: 0.5rem 0.625rem 0.25rem;
  border-top: 1px solid var(--line);
  color: var(--ink-2);
  font-size: var(--t-xs);
}

.scrim {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: var(--scrim);
  opacity: 0;
  transition: opacity var(--d-panel) var(--ease-out);
}
.scrim.open { opacity: 1; }
.drawer {
  position: fixed;
  z-index: 41;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(34rem, 100vw);
  display: flex;
  flex-direction: column;
  background: var(--desk);
  border-inline-start: 1px solid var(--line);
  box-shadow: -12px 0 36px var(--shadow);
  transform: translateX(100%);
  transition: transform var(--d-panel) var(--ease-out);
}
.drawer.open { transform: none; }
.grab { display: none; }
.dhead {
  position: relative;
  display: grid;
  gap: 0.5rem;
  padding: 1rem 1.25rem 1.125rem;
  background: var(--wall);
}
.dmeta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.625rem;
  padding-inline-end: 5rem;
  color: var(--ink-wall);
  font-size: var(--t-sm);
}
.dmeta .tid { color: var(--ink); font-size: var(--t-sm); }
.dmeta .bad { color: var(--warn); font-weight: 600; }
.dhead h2 { font-size: var(--t-xl); overflow-wrap: anywhere; }
.dhead .close { position: absolute; top: 0.75rem; right: 0.75rem; }
.dwho {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  color: var(--ink-wall);
  font-size: var(--t-sm);
}
.dwho .bee { --bee-size: 36px; }
.dbody {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: grid;
  align-content: start;
  gap: 1.125rem;
  padding: 1.125rem 1.25rem 2.5rem;
}
.dsec { display: grid; gap: 0.5rem; }
.dsec + .dsec { padding-top: 1.125rem; border-top: 1px solid var(--line); }
.dsec h3 { color: var(--ink-2); font-size: var(--t-sm); font-weight: 600; }
.dsec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.statuses { display: flex; flex-wrap: wrap; gap: 0.375rem; }
.statuses .chip[data-s="blocked"][aria-pressed="true"] {
  background: var(--warn);
  border-color: var(--warn);
  color: var(--desk);
}
.acts { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.assignee-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}
.assignee-row .input { flex: 1 1 11rem; }
.drawer-hint { font-size: var(--t-xs); color: var(--ink-2); }
.drawer-empty { font-size: var(--t-sm); color: var(--ink-2); }
.prose { font-size: var(--t-md); line-height: 1.6; }
.prose p + p, .prose p + ul, .prose ul + p { margin-top: 0.5rem; }
.prose ul { padding-inline-start: 1.25rem; list-style: disc; }
.prose code {
  padding: 0.0625rem 0.3125rem;
  border-radius: var(--r-chip);
  background: var(--field);
  font-size: 0.86em;
}
.files li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0;
  border-bottom: 1px solid var(--line);
}
.files li:last-child { border-bottom: 0; }
.files code {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.files .artifact-acts { display: inline-flex; gap: 0.375rem; flex: none; }
.related .msg:first-child { padding-top: 0.25rem; }

dialog.modal {
  width: min(32rem, calc(100vw - 2rem));
  padding: 1.375rem;
  border: 0;
  border-radius: var(--r-panel);
  background: var(--desk);
  color: var(--ink);
  box-shadow: 0 1px 2px var(--shadow), 0 24px 56px var(--shadow);
}
dialog.modal:not([open]) { display: none; }
dialog.modal[open] { animation: rise 180ms var(--ease-out); }
dialog.modal::backdrop { background: var(--scrim); }
dialog.modal h2 { margin-bottom: 1rem; }
.field + .field { margin-top: 0.875rem; }
.field label { display: block; margin-bottom: 0.375rem; font-weight: 500; font-size: var(--t-sm); }
.field textarea { resize: vertical; min-height: 6rem; }
.check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.875rem;
  font-size: var(--t-sm);
}
.check input { width: 1rem; height: 1rem; accent-color: var(--ink); }
.row-end { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1.25rem; }

.toast {
  position: fixed;
  z-index: 70;
  left: 50%;
  bottom: 1.25rem;
  max-width: calc(100vw - 2rem);
  padding: 0.5rem 1rem;
  border-radius: var(--r-pill);
  background: var(--ink);
  color: var(--desk);
  font-size: var(--t-sm);
  box-shadow: 0 8px 24px var(--shadow);
  opacity: 0;
  transform: translate(-50%, 8px);
  pointer-events: none;
  transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out);
}
.toast.show { opacity: 1; transform: translate(-50%, 0); }

@media (max-width: 1179px) {
  :root { --rail-w: 340px; }
  .lanes { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .search { width: 12rem; }
}

@media (max-width: 899px) {
  :root { --tools-h: 0px; --slot-h: 3rem; --bar-h: 3.5rem; --view-h: 3.5rem; }
  .page { display: block; }
  .hide-m { display: none !important; }
  .menu-only { display: flex; }
  .bar { gap: 0.25rem 0.375rem; padding-block: 0.5rem; }
  .brand { font-size: var(--t-md); margin-inline-end: 0.25rem; }
  .board-select { flex: 1 1 auto; max-width: none; }
  .bar .menu { position: static; }
  .menu-body { inset-inline: var(--gutter); top: 3.25rem; width: auto; }
  .head { padding-bottom: 0.875rem; }
  .head h1 { font-size: 1.5rem; }
  .sub { font-size: var(--t-md); }

  .shelf {
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
    gap: 0;
    scroll-padding-inline: var(--gutter);
  }
  .shelf::-webkit-scrollbar { display: none; }
  .perch { flex: 0 0 6.5rem; max-width: none; scroll-snap-align: start; }
  .perch-slot .bee { --bee-size: 38px; }
  .perch-tag { padding-inline: 0.375rem; margin-bottom: 0.625rem; }

  .viewbar {
    position: sticky;
    top: 0;
    z-index: 8;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: var(--view-h);
    padding: 0 var(--gutter);
    background: var(--desk);
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
  }
  .seg {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    padding: 0.1875rem;
    border-radius: var(--r-pill);
    background: var(--field);
  }
  .seg button {
    flex: 1 1 0;
    min-width: 0;
    min-height: 2.25rem;
    padding: 0 0.75rem;
    border: 0;
    border-radius: var(--r-pill);
    background: none;
    color: var(--ink-2);
    font-weight: 500;
    font-size: var(--t-sm);
    cursor: pointer;
    white-space: nowrap;
    transition: background-color var(--d-quick) ease, color var(--d-quick) ease;
  }
  .seg button[aria-selected="true"] {
    background: var(--desk);
    color: var(--ink);
    box-shadow: 0 0 0 1px var(--line);
  }
  .seg .n { font: var(--t-xs) var(--mono); margin-inline-start: 0.25rem; }
  .viewbar .btn { flex: none; min-height: 2.25rem; padding-inline: 0.875rem; font-size: var(--t-sm); }

  .tools { position: static; flex-wrap: wrap; border-top: 0; padding-block: 0.625rem; }
  .search { flex: 1 1 100%; width: auto; font-size: 1rem; }
  .chips {
    flex: 1 1 100%;
    margin-inline: calc(-1 * var(--gutter));
    padding-inline: var(--gutter);
    scroll-padding-inline: var(--gutter);
  }
  .focus-note { flex: 1 1 100%; }

  .lanes { display: block; padding: 0.75rem var(--gutter) 3rem; }
  .lane { padding: 0 0.375rem 0.375rem; }
  .lane + .lane { margin-top: 0.625rem; }
  .lane-head { top: var(--view-h); cursor: pointer; padding: 0.75rem 0.5rem; border-radius: var(--r-panel); }
  .lane[open] > .lane-head { border-radius: var(--r-panel) var(--r-panel) 0 0; }
  .lane-head .chev { display: block; }
  .lane[open] > .lane-head .chev { transform: rotate(180deg); }
  .lane:not([open]) { padding-bottom: 0; }

  [data-view="board"] .rail { display: none; }
  [data-view="messages"] .tools,
  [data-view="messages"] .lanes { display: none; }
  .rail { position: static; height: auto; border-inline-start: 0; }
  .rail-head { display: none; }
  .msgs { overflow: visible; padding: 0 var(--gutter) 1rem; }
  .composer { position: sticky; bottom: 0; z-index: 7; padding-inline: var(--gutter); }
  .combo-pop { left: 0.625rem; right: 0.625rem; width: auto; max-height: min(26rem, 52dvh); }
  .combo-foot { display: none; }

  .drawer {
    top: auto;
    left: 0;
    right: 0;
    width: auto;
    height: var(--sheet-h, 74dvh);
    max-height: calc(100dvh - 2.5rem);
    border-inline-start: 0;
    border-radius: 1.125rem 1.125rem 0 0;
    box-shadow: 0 -12px 36px var(--shadow);
    transform: translateY(102%);
    transition: transform 260ms var(--ease-out), height 260ms var(--ease-out);
  }
  .drawer.full { --sheet-h: calc(100dvh - 2.5rem); }
  .drawer.dragging { transition: none; }
  .dhead { border-radius: 1.125rem 1.125rem 0 0; padding-top: 1.625rem; }
  .grab {
    display: block;
    position: absolute;
    top: 0;
    left: 50%;
    width: 4rem;
    height: 1.5rem;
    margin-left: -2rem;
    padding: 0;
    border: 0;
    background: none;
    cursor: grab;
    touch-action: none;
  }
  .grab::before {
    content: "";
    display: block;
    width: 2.5rem;
    height: 4px;
    margin: 0.5rem auto 0;
    border-radius: 2px;
    background: var(--edge);
  }
  .dbody { padding-bottom: calc(2.5rem + env(safe-area-inset-bottom)); }
  .statuses { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .statuses .chip { justify-content: center; }

  dialog.modal {
    width: 100vw;
    max-width: none;
    max-height: 92dvh;
    margin: auto 0 0;
    border-radius: 1.125rem 1.125rem 0 0;
    padding-bottom: calc(1.375rem + env(safe-area-inset-bottom));
  }
  .toast { bottom: calc(5rem + env(safe-area-inset-bottom)); }
}

@media (max-width: 359px) {
  .brand { display: none; }
}
`;

const SOLO = `
body {
  --floor: max(4rem, 22svh);
  position: relative;
  display: grid;
  grid-template-rows: auto 1fr;
  min-height: 100svh;
  background: var(--desk);
}
body::before {
  content: "";
  position: absolute;
  inset: 0 0 var(--floor) 0;
  background: var(--wall);
  pointer-events: none;
  z-index: 0;
}
.bar, .stage { position: relative; z-index: 1; }
.bar { display: flex; align-items: center; gap: 0.25rem; padding: 0.875rem var(--gutter); }
.brand {
  margin-inline-end: auto;
  font-size: var(--t-lg);
  font-weight: 600;
  letter-spacing: -0.01em;
}
.bar form { display: contents; }
.stage {
  display: grid;
  align-items: end;
  justify-items: center;
  padding: 1.5rem var(--gutter) var(--floor);
}
.solo { position: relative; width: min(100%, 30rem); }
.solo.wide { width: min(100%, 37rem); }
.sheet {
  position: relative;
  display: grid;
  gap: 1rem;
  padding: clamp(1.5rem, 5vw, 2.25rem);
  border: 1px solid var(--line);
  border-radius: var(--r-panel);
  background: var(--desk);
}
.sheet h1 {
  font-size: var(--t-xl);
  line-height: 1.35;
  letter-spacing: -0.012em;
  overflow-wrap: anywhere;
}
.sheet h1 + p { margin-top: -0.5rem; color: var(--ink-2); }
.ledge {
  height: 0.5rem;
  margin: 0 -1.75rem;
  border-radius: 0.25rem 0.25rem 0 0;
  background: var(--wall-press);
}
.perched {
  --bee-size: 46px;
  position: absolute;
  right: 1.75rem;
  bottom: 100%;
  margin-bottom: -5px;
}
.field { display: grid; gap: 0.375rem; }
.field label { font-weight: 500; }
.field .input { font-size: 1rem; min-height: 2.75rem; }
.acts { display: flex; flex-wrap: wrap; gap: 0.625rem; }
.acts .btn { flex: 1 1 9rem; min-height: 2.75rem; }
.alert b { color: var(--warn); font-weight: 600; }
.sheet .facts {
  grid-template-columns: 8.5rem minmax(0, 1fr);
  gap: 0.75rem 1rem;
  padding: 1rem 0;
  border-block: 1px solid var(--line);
}
.sheet .facts dd { min-width: 0; }
.sheet .facts code { font-size: var(--t-sm); overflow-wrap: anywhere; }
.sheet .facts .note { margin-top: 0.125rem; }
.stack { display: grid; gap: 1rem; }
@media (max-width: 37.5rem), (max-height: 40rem) {
  body { --floor: 1rem; background: var(--wall); }
  body::before { display: none; }
  .stage { align-items: start; padding-top: 2.75rem; }
  .ledge { display: none; }
  .sheet .facts { grid-template-columns: 1fr; gap: 0.25rem; }
  .sheet .facts dd + dt { margin-top: 0.5rem; }
}
`;

export const DASHBOARD_CSS = TOKENS + BASE + DASHBOARD;
export const SOLO_CSS = TOKENS + BASE + BEE_CSS + SOLO;
