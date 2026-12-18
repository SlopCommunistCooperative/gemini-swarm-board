const DARK_TOKENS = `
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

  --bee-gold: #eab340;
  --bee-ink: #10151c;
  --bee-wing: #e8eef4;
  --bee-wing-edge: #6c7a89;
  --bee-pollen: #f2c357;
  --bee-accent-0: #68b5d4;
  --bee-accent-1: #e5a858;
  --bee-accent-2: #6bb592;
  --bee-accent-3: #f2906b;
  --bee-accent-4: #9ab0bf;
  --bee-accent-5: #c9b571;
  --celebrate-1: #f2c357;
  --celebrate-2: #e5a858;
  --celebrate-3: #68b5d4;
  --celebrate-4: #6bb592;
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

  --bee-gold: #d99b26;
  --bee-ink: #1e252e;
  --bee-wing: #fbfaf6;
  --bee-wing-edge: #857e71;
  --bee-pollen: #e0a62e;
  --bee-accent-0: #165e7a;
  --bee-accent-1: #c9883b;
  --bee-accent-2: #4d8b6f;
  --bee-accent-3: #b45a38;
  --bee-accent-4: #6a7d8a;
  --bee-accent-5: #8a7846;
  --celebrate-1: #e0a62e;
  --celebrate-2: #c9883b;
  --celebrate-3: #165e7a;
  --celebrate-4: #4d8b6f;

  --sans: system-ui, -apple-system, "Segoe UI", Roboto, "PingFang SC", "Noto Sans CJK SC",
    "Noto Sans SC", "Microsoft YaHei", sans-serif;
  --mono: ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas,
    "DejaVu Sans Mono", "Noto Sans CJK SC", monospace;

  --t-xs: 0.75rem;
  --t-sm: 0.8125rem;
  --t-md: 0.9375rem;
  --t-lg: 1.125rem;
  --t-xl: clamp(1.5rem, 1.15rem + 1.4vw, 2.125rem);

  --r-chip: 0.375rem;
  --r-field: 0.5rem;
  --r-card: 0.625rem;
  --r-panel: 0.875rem;
  --r-pill: 999px;

  --ease-out: cubic-bezier(0.2, 0, 0, 1);
  --ease-settle: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-spring: cubic-bezier(0.22, 1.12, 0.36, 1);
}

:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; ${DARK_TOKENS}}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { ${DARK_TOKENS}}
}
`;

const BASE = `
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; height: 100%; }
body {
  margin: 0;
  min-height: 100%;
  background: var(--desk);
  color: var(--ink);
  font: 400 var(--t-md)/1.55 var(--sans);
  overflow-wrap: break-word;
  -webkit-font-smoothing: antialiased;
}
h1, h2, h3, h4, p, dl, dd, ul, ol, pre { margin: 0; }
h1, h2, h3, h4 { font-weight: 600; color: var(--ink); }
h1 { font-size: var(--t-xl); line-height: 1.2; letter-spacing: -0.02em; }
h2 { font-size: var(--t-lg); line-height: 1.35; letter-spacing: -0.01em; }
:lang(zh) h1, :lang(zh) h2, :lang(zh) h3 { letter-spacing: 0; }
code, pre, .mono { font-family: var(--mono); }
button, input, select, textarea { font: inherit; color: inherit; }
[hidden] { display: none !important; }
::selection { background: var(--accent); color: var(--desk); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.inline-form { display: inline-flex; margin: 0; }
.sr-only {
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
  min-height: 2.125rem;
  padding: 0.375rem 0.9375rem;
  border: 1px solid var(--line);
  border-radius: var(--r-pill);
  background: var(--field);
  color: var(--ink);
  font-size: var(--t-sm);
  font-weight: 500;
  line-height: 1.2;
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 140ms var(--ease-settle), background-color 140ms ease, border-color 140ms ease;
  -webkit-tap-highlight-color: transparent;
}
.btn:active:not(:disabled) { transform: scale(0.97); transition-duration: 80ms; }
.btn.primary {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--desk);
}
.btn.onwall {
  background: transparent;
  border-color: transparent;
  color: var(--ink);
}
.btn.subtle {
  background: var(--desk);
  border-color: var(--line);
  color: var(--ink);
}
.btn.sm {
  min-height: 1.75rem;
  padding: 0.25rem 0.6875rem;
  font-size: var(--t-xs);
}
.btn:disabled { opacity: 0.48; cursor: not-allowed; }
@media (hover: hover) {
  .btn:not(:disabled):hover { background: var(--field-press); border-color: var(--edge); }
  .btn.primary:not(:disabled):hover { background: color-mix(in srgb, var(--ink) 86%, var(--desk)); border-color: transparent; }
  .btn.onwall:not(:disabled):hover { background: var(--wall-press); border-color: transparent; }
  .btn.subtle:not(:disabled):hover { background: var(--field); border-color: var(--edge); }
}

.input, .select, .textarea {
  width: 100%;
  height: 2.25rem;
  min-height: 2.25rem;
  padding: 0.4375rem 0.75rem;
  line-height: 1.25rem;
  box-sizing: border-box;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: middle;
  border: 1px solid var(--edge);
  border-radius: var(--r-field);
  background: var(--desk);
  color: var(--ink);
  font-size: var(--t-sm);
  caret-color: var(--accent);
  transition: border-color 140ms ease;
}
.textarea {
  height: auto;
  min-height: 4.5rem;
  padding: 0.5rem 0.75rem;
  line-height: 1.55;
  overflow: auto;
  text-overflow: clip;
  resize: vertical;
}
.input:focus-visible, .select:focus-visible, .textarea:focus-visible {
  border-color: var(--accent);
  outline: 2px solid var(--accent);
  outline-offset: -1px;
}
.input::placeholder, .textarea::placeholder { color: var(--ink-2); opacity: 1; }

.alert {
  padding: 0.6875rem 0.875rem;
  border-radius: var(--r-field);
  background: var(--warn-soft);
  color: var(--ink);
  font-size: var(--t-sm);
  line-height: 1.5;
}
.alert.warn { color: var(--warn); font-weight: 500; }

.facts { display: grid; gap: 0.625rem 1.25rem; }
.facts dt { font-size: var(--t-xs); color: var(--ink-2); margin-bottom: 0.125rem; }
.facts dd { font-size: var(--t-sm); color: var(--ink); overflow-wrap: anywhere; }
.facts .note { font-size: var(--t-xs); color: var(--ink-2); margin-top: 0.1875rem; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
:root[data-motion="paused"] *,
:root[data-motion="paused"] *::before,
:root[data-motion="paused"] *::after {
  animation: none !important;
  transition: none !important;
}
@media (forced-colors: active) {
  .btn, .card, .chip, .perch-btn, .st-btn { border: 1px solid ButtonBorder; }
}
`;

const DASHBOARD = `
body.dashboard-body {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.wall-band {
  background: var(--wall);
  border-bottom: 1px solid var(--line);
  flex-shrink: 0;
  position: relative;
  z-index: 20;
}
.topbar {
  display: flex;
  align-items: center;
  gap: 0.5rem 0.625rem;
  padding: 0.625rem 1.25rem;
  flex-wrap: wrap;
}
.brand {
  font-size: var(--t-md);
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--ink);
  margin-inline-end: 0.25rem;
  white-space: nowrap;
}
.board-select {
  width: auto;
  min-width: 11rem;
  max-width: 18rem;
  min-height: 2.125rem;
  padding: 0.3125rem 0.75rem;
  border: 1px solid var(--line);
  border-radius: var(--r-pill);
  background: var(--desk);
  color: var(--ink);
  font-size: var(--t-sm);
  font-weight: 500;
  cursor: pointer;
}
.topbar-spacer { flex: 1; min-width: 0.5rem; }
.topbar-utils {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.menu { position: relative; }
.menu > summary { list-style: none; }
.menu > summary::-webkit-details-marker { display: none; }
.menu[open] > summary { background: var(--wall-press); }
.menu-body {
  position: absolute;
  z-index: 40;
  inset-inline-end: 0;
  top: calc(100% + 0.375rem);
  width: min(20rem, calc(100vw - 2rem));
  padding: 1rem;
  border: 1px solid var(--line);
  border-radius: var(--r-panel);
  background: var(--desk);
  box-shadow: 0 10px 28px var(--shadow);
}
.menu-code {
  display: block;
  font-family: var(--mono);
  font-size: var(--t-xs);
  color: var(--ink);
  word-break: break-all;
}
.menu-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.875rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--line);
}

.board-head {
  padding: 0.125rem 1.25rem 0;
}
.board-head-row {
  display: flex;
  align-items: baseline;
  gap: 0.5rem 1rem;
  flex-wrap: wrap;
}
.board-title {
  font-size: clamp(1.25rem, 1.05rem + 0.8vw, 1.625rem);
  line-height: 1.25;
}
.board-goal {
  font-size: var(--t-sm);
  color: var(--ink-wall);
  max-width: 68ch;
  margin-top: 0.1875rem;
}
.conn-notice {
  margin-top: 0.375rem;
  font-size: var(--t-sm);
  color: var(--warn);
  font-weight: 500;
}
.noscript-bar {
  margin-top: 0.5rem;
}

.perch-wrap {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 0.375rem;
  min-height: 4rem;
  padding: 0.375rem 1.25rem 2.25rem;
}
.perch-rail {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  flex-wrap: wrap;
  flex: 1;
  min-width: 0;
}
.perch-btn {
  display: inline-flex;
  align-items: baseline;
  gap: 0.375rem;
  min-height: 1.75rem;
  padding: 0.1875rem 0.625rem;
  border: 1px solid transparent;
  border-radius: var(--r-pill);
  background: transparent;
  color: var(--ink);
  font-size: var(--t-sm);
  white-space: nowrap;
  cursor: pointer;
  transition: transform 140ms var(--ease-settle), background-color 140ms ease, border-color 140ms ease;
}
.perch-btn:active { transform: scale(0.97); transition-duration: 80ms; }
.perch-btn .perch-name { font-weight: 500; }
.perch-btn .perch-role { font-size: var(--t-xs); color: var(--ink-wall); }
.perch-btn.idle .perch-name { color: var(--ink-2); }
.perch-btn[aria-pressed="true"] {
  background: var(--ink);
  color: var(--desk);
  border-color: var(--ink);
}
.perch-btn[aria-pressed="true"] .perch-name,
.perch-btn[aria-pressed="true"] .perch-role { color: var(--desk); }
@media (hover: hover) {
  .perch-btn:not([aria-pressed="true"]):hover { background: var(--wall-press); }
}
.perch-empty { font-size: var(--t-xs); color: var(--ink-wall); }

.toolbar {
  display: flex;
  align-items: center;
  gap: 0.5rem 0.75rem;
  padding: 0.5625rem 1.25rem;
  background: var(--desk);
  border-bottom: 1px solid var(--line);
  flex-wrap: wrap;
  flex-shrink: 0;
}
.search-input {
  width: 15.5rem;
  min-height: 2rem;
  padding: 0.3125rem 0.75rem;
  border: 1px solid var(--line);
  border-radius: var(--r-pill);
  background: var(--field);
  color: var(--ink);
  font-size: var(--t-sm);
}
.search-input:focus-visible {
  background: var(--desk);
  border-color: var(--accent);
  outline: 2px solid var(--accent);
  outline-offset: -1px;
}
.filter-chips {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  flex-wrap: wrap;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4375rem;
  min-height: 1.9375rem;
  padding: 0.25rem 0.875rem;
  border: 1px solid var(--line);
  border-radius: var(--r-pill);
  background: var(--desk);
  color: var(--ink-2);
  font-size: var(--t-xs);
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 140ms var(--ease-settle), background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}
.chip:active { transform: scale(0.97); transition-duration: 80ms; }
.chip-n { font-variant-numeric: tabular-nums; opacity: 0.78; }
.chip[aria-pressed="true"] {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--desk);
}
@media (hover: hover) {
  .chip:not([aria-pressed="true"]):hover { background: var(--field); color: var(--ink); border-color: var(--edge); }
}

.mobile-tabs {
  display: none;
  padding: 0.5rem 1rem;
  gap: 0.5rem;
  background: var(--desk);
  border-bottom: 1px solid var(--line);
  flex-shrink: 0;
}
.mob-tab {
  flex: 1;
  min-height: 2.125rem;
  padding: 0.375rem 0.75rem;
  border: 1px solid var(--line);
  border-radius: var(--r-pill);
  background: var(--field);
  color: var(--ink-2);
  font-size: var(--t-sm);
  font-weight: 500;
  cursor: pointer;
}
.mob-tab[aria-selected="true"] {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--desk);
}

.workspace {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  min-height: 0;
  background: var(--desk);
}
.board-wrap {
  padding: 1rem 1.25rem 1.5rem;
  overflow: auto;
  display: grid;
  grid-template-columns: repeat(4, minmax(210px, 1fr));
  gap: 0.875rem;
  align-content: start;
}
.empty-board {
  grid-column: 1 / -1;
  max-width: 36rem;
  padding: 2rem 1.5rem;
  border: 1px dashed var(--edge);
  border-radius: var(--r-panel);
  background: var(--field);
}
.empty-board h2 { margin-bottom: 0.375rem; }
.empty-board p { color: var(--ink-2); font-size: var(--t-sm); }

.col {
  background: var(--field);
  border-radius: var(--r-panel);
  padding: 0.625rem;
  min-height: 15rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.col-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.125rem 0.25rem 0.4375rem;
  border-bottom: 1px solid var(--line);
}
.col-title {
  font-size: var(--t-xs);
  font-weight: 600;
  color: var(--ink-2);
  letter-spacing: 0.01em;
}
.col-count {
  font-family: var(--mono);
  font-size: var(--t-xs);
  font-variant-numeric: tabular-nums;
  color: var(--ink-2);
}
.col-body {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.col-empty {
  padding: 1.25rem 0.5rem;
  text-align: center;
  font-size: var(--t-xs);
  color: var(--ink-2);
}

.card {
  width: 100%;
  text-align: start;
  background: var(--desk);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 0.75rem 0.875rem;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  cursor: pointer;
  transition: transform 140ms var(--ease-out), border-color 140ms var(--ease-out);
  -webkit-tap-highlight-color: transparent;
}
.card:active { transform: scale(0.985); transition-duration: 80ms; }
@media (hover: hover) {
  .card:hover { border-color: var(--edge); transform: translateY(-1px); }
}
.card.selected {
  border-color: var(--accent);
  outline: 2px solid var(--accent);
  outline-offset: -1px;
}
.card-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.5rem;
}
.tid {
  font-family: var(--mono);
  font-size: var(--t-xs);
  font-weight: 600;
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}
.role-text {
  font-size: var(--t-xs);
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 9rem;
}
.card-title {
  font-size: var(--t-sm);
  font-weight: 600;
  color: var(--ink);
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.card-summary {
  font-size: var(--t-xs);
  color: var(--ink-2);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  padding-top: 0.375rem;
  border-top: 1px solid var(--line);
  font-size: var(--t-xs);
  color: var(--ink-2);
  flex-wrap: wrap;
}
.assignee {
  color: var(--ink);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 10rem;
}
.assignee.unassigned { color: var(--ink-2); font-weight: 400; }
.card-tags { display: inline-flex; align-items: center; gap: 0.3125rem; flex-wrap: wrap; }
.tag-chip {
  display: inline-flex;
  align-items: center;
  font-size: 0.6875rem;
  line-height: 1.3;
  padding: 0.0625rem 0.4375rem;
  border-radius: var(--r-chip);
  border: 1px solid var(--line);
  background: var(--field);
  color: var(--ink-2);
  font-family: var(--mono);
  white-space: nowrap;
}
.tag-chip.claimed {
  font-family: var(--sans);
  color: var(--ink);
}
.tag-chip.blocked {
  font-family: var(--sans);
  background: var(--warn-soft);
  border-color: var(--warn);
  color: var(--warn);
  font-weight: 600;
}

.sidebar {
  border-inline-start: 1px solid var(--line);
  background: var(--desk);
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.sidebar-head {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--line);
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.5rem;
}
.sidebar-title {
  font-size: var(--t-sm);
  font-weight: 600;
  color: var(--ink);
}
.sidebar-meta {
  font-size: var(--t-xs);
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}
.msgs {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow: auto;
  padding: 0 1rem;
  display: flex;
  flex-direction: column;
}
.msg {
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--line);
  font-size: var(--t-sm);
}
.msg:last-child { border-bottom: 0; }
.mhead {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.5rem;
  font-size: var(--t-xs);
  color: var(--ink-2);
  margin-bottom: 0.3125rem;
}
.mfrom {
  display: inline-flex;
  align-items: baseline;
  gap: 0.3125rem;
  flex-wrap: wrap;
  min-width: 0;
}
.mfrom strong { color: var(--ink); font-weight: 600; }
.mto { color: var(--ink-2); }
.mtime {
  font-family: var(--mono);
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
.msg-task {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  flex-shrink: 0;
  padding: 0.125rem 0.4375rem;
  border: 1px solid var(--line);
  border-radius: var(--r-chip);
  background: var(--field);
  color: var(--ink);
  font-family: var(--mono);
  font-size: 0.6875rem;
  line-height: 1.3;
  white-space: nowrap;
  cursor: pointer;
}
@media (hover: hover) {
  .msg-task:hover { border-color: var(--edge); background: var(--field-press); }
}
.mbody { color: var(--ink); line-height: 1.55; word-break: break-word; }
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

.composer {
  position: relative;
  z-index: 30;
  padding: 0.625rem 0.75rem;
  border-top: 1px solid var(--line);
  background: var(--field);
  display: flex;
  gap: 0.375rem;
  align-items: center;
}
.composer-combo {
  position: relative;
  flex: 0 0 5.5rem;
  min-width: 0;
}
.composer-to {
  width: 100%;
  height: 2.25rem;
  min-height: 2.25rem;
  padding: 0.4375rem 0.5625rem;
  line-height: 1.25rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.composer-text {
  width: auto;
  flex: 1 1 0%;
  min-width: 0;
  height: 2.25rem;
  min-height: 2.25rem;
  padding: 0.4375rem 0.625rem;
  line-height: 1.25rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.composer .btn {
  flex: 0 0 auto;
  height: 2.25rem;
  min-height: 2.25rem;
  padding: 0 0.875rem;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.combo-popover {
  position: absolute;
  left: 0;
  bottom: 100%;
  margin-bottom: 6px;
  width: min(17.5rem, calc(100vw - 2rem));
  max-height: 15rem;
  overflow-y: auto;
  z-index: 45;
  background: var(--desk);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  box-shadow: 0 10px 28px var(--shadow);
  padding: 0.25rem;
}
.combo-option {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  padding: 0.4375rem 0.625rem;
  border-radius: var(--r-field);
  cursor: pointer;
  user-select: none;
  transition: background-color 120ms ease;
}
.combo-option.active,
.combo-option:hover {
  background: var(--field);
}
.combo-option[aria-selected="true"] {
  background: var(--accent-soft);
}
.combo-option[aria-selected="true"].active {
  background: var(--accent-soft);
  outline: 1px solid var(--accent);
  outline-offset: -1px;
}
.combo-opt-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  min-width: 0;
}
.combo-opt-name {
  font-family: var(--mono);
  font-size: var(--t-xs);
  font-weight: 600;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.combo-opt-role {
  font-size: 0.6875rem;
  color: var(--ink-2);
  white-space: nowrap;
  flex-shrink: 0;
}
.combo-opt-status {
  font-size: 0.6875rem;
  line-height: 1.35;
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.combo-opt-status.blocked {
  color: var(--warn);
  font-weight: 500;
}
.combo-empty {
  padding: 0.625rem 0.75rem;
  font-size: var(--t-xs);
  color: var(--ink-2);
  text-align: center;
}

.md-content { font-size: var(--t-sm); line-height: 1.6; color: var(--ink); }
.md-content .md-p { margin: 0 0 0.5rem; }
.md-content .md-p:last-child { margin-bottom: 0; }
.md-content strong { font-weight: 600; color: var(--ink); }
.md-content .md-h { margin: 0.75rem 0 0.375rem; font-weight: 600; line-height: 1.35; color: var(--ink); }
.md-content .md-h1 { font-size: var(--t-md); }
.md-content .md-h2, .md-content .md-h3, .md-content .md-h4 { font-size: var(--t-sm); }
.md-content .md-list { margin: 0.25rem 0 0.5rem; padding-inline-start: 1.25rem; }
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

.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgb(20 24 30 / 0.36);
  opacity: 0;
  pointer-events: none;
  transition: opacity 220ms var(--ease-out);
  z-index: 40;
}
.drawer-backdrop.open { opacity: 1; pointer-events: auto; }
.drawer {
  position: fixed;
  top: 0;
  inset-inline-end: 0;
  bottom: 0;
  width: min(540px, 100vw);
  background: var(--desk);
  border-inline-start: 1px solid var(--line);
  box-shadow: -12px 0 36px var(--shadow);
  transform: translateX(100%);
  transition: transform 220ms var(--ease-out);
  display: flex;
  flex-direction: column;
  z-index: 50;
}
.drawer.open { transform: translateX(0); }
.drawer-head {
  padding: 1.125rem 1.25rem 0.875rem;
  background: var(--wall);
  border-bottom: 1px solid var(--line);
}
.drawer-head-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}
.drawer-ids { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
.drawer-status {
  font-size: var(--t-xs);
  font-weight: 600;
  padding: 0.125rem 0.5rem;
  border-radius: var(--r-pill);
  border: 1px solid var(--line);
  background: var(--desk);
  color: var(--ink);
}
.drawer-status.blocked {
  background: var(--warn-soft);
  border-color: var(--warn);
  color: var(--warn);
}
.drawer-title {
  font-size: var(--t-lg);
  line-height: 1.35;
  margin-bottom: 0.375rem;
}
.drawer-meta {
  display: flex;
  align-items: center;
  gap: 0.375rem 0.625rem;
  flex-wrap: wrap;
  font-size: var(--t-xs);
  color: var(--ink-wall);
}
.drawer-body {
  flex: 1;
  overflow: auto;
  padding: 1.125rem 1.25rem 2rem;
  display: flex;
  flex-direction: column;
  gap: 1.125rem;
}
.drawer-section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding-bottom: 1.125rem;
  border-bottom: 1px solid var(--line);
}
.drawer-section:last-child { border-bottom: 0; padding-bottom: 0; }
.sec-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--t-xs);
  font-weight: 600;
  color: var(--ink-2);
}
.status-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}
.st-btn {
  min-height: 1.9375rem;
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--line);
  border-radius: var(--r-pill);
  background: var(--field);
  color: var(--ink);
  font-size: var(--t-xs);
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 140ms var(--ease-settle), background-color 140ms ease, border-color 140ms ease;
}
.st-btn:active { transform: scale(0.97); transition-duration: 80ms; }
.st-btn[aria-pressed="true"] {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--desk);
}
.st-btn.blocked[aria-pressed="true"] {
  background: var(--warn);
  border-color: var(--warn);
  color: var(--desk);
}
.assignee-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}
.assignee-row .input { flex: 1 1 11rem; }
.drawer-empty {
  font-size: var(--t-sm);
  color: var(--ink-2);
}
.drawer-hint {
  font-size: var(--t-xs);
  color: var(--ink-2);
}
.artifact-list { display: flex; flex-direction: column; gap: 0.375rem; }
.artifact-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.6875rem;
  border: 1px solid var(--line);
  border-radius: var(--r-field);
  background: var(--field);
}
.artifact-text {
  font-family: var(--mono);
  font-size: var(--t-xs);
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.artifact-acts { display: inline-flex; gap: 0.375rem; flex-shrink: 0; }
.row-end { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 0.5rem; }

dialog.modal:not([open]) {
  display: none;
}
dialog.modal {
  background: var(--desk);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: var(--r-panel);
  padding: 1.375rem;
  width: min(480px, 92vw);
  box-shadow: 0 18px 48px var(--shadow);
}
dialog.modal[open] {
  animation: modal-in 180ms var(--ease-out);
}
@keyframes modal-in {
  from { opacity: 0; transform: translateY(8px) scale(0.98); }
  to { opacity: 1; transform: none; }
}
dialog.modal::backdrop { background: rgb(20 24 30 / 0.42); }
dialog.modal h2 { margin-bottom: 1rem; font-size: var(--t-lg); }
.field { display: flex; flex-direction: column; gap: 0.3125rem; margin-bottom: 0.875rem; }
.field label { font-size: var(--t-xs); font-weight: 500; color: var(--ink-2); }
.check-label {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--t-sm);
  color: var(--ink);
  cursor: pointer;
}
.check-label input[type="checkbox"] { width: auto; min-height: auto; accent-color: var(--accent); }

.toast {
  position: fixed;
  bottom: 1.25rem;
  left: 50%;
  transform: translate(-50%, 10px);
  background: var(--ink);
  color: var(--desk);
  padding: 0.5rem 1rem;
  border-radius: var(--r-pill);
  font-size: var(--t-sm);
  box-shadow: 0 8px 24px var(--shadow);
  opacity: 0;
  pointer-events: none;
  transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out);
  z-index: 80;
}
.toast.show { opacity: 1; transform: translate(-50%, 0); }

@media (max-width: 1240px) {
  .board-wrap { grid-template-columns: repeat(2, minmax(220px, 1fr)); }
}
@media (max-width: 960px) {
  body.dashboard-body { height: auto; min-height: 100svh; overflow: visible; }
  .mobile-tabs { display: flex; }
  .workspace { grid-template-columns: 1fr; }
  body[data-mobile-tab="board"] .sidebar { display: none; }
  body[data-mobile-tab="messages"] .board-wrap { display: none; }
  .board-wrap { grid-template-columns: 1fr; overflow: visible; padding: 0.875rem 1rem 1.5rem; }
  .sidebar { border-inline-start: 0; min-height: 60svh; }
  .search-input { width: 100%; }
  .topbar, .board-head, .perch-wrap, .toolbar { padding-inline: 1rem; }
}
`;

const SOLO = `
body {
  display: flex;
  flex-direction: column;
  min-height: 100svh;
  background: var(--desk);
}
.solo-wall {
  background: var(--wall);
  border-bottom: 1px solid var(--line);
  padding-bottom: 5.5rem;
}
.solo-bar {
  width: 100%;
  max-width: 60rem;
  margin-inline: auto;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.875rem 1.25rem;
}
.solo-brand {
  font-size: var(--t-md);
  font-weight: 600;
  color: var(--ink);
  margin-inline-end: auto;
}
.solo-controls {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}
.solo-stage {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 0 1.25rem 3rem;
  margin-top: -3.75rem;
}
.solo-card {
  width: 100%;
  max-width: 30rem;
  background: var(--desk);
  border: 1px solid var(--line);
  border-radius: var(--r-panel);
  padding: clamp(1.5rem, 4vw, 2.25rem);
}
.solo-card.wide { max-width: 36rem; }
.solo-card h1 { font-size: clamp(1.375rem, 1.15rem + 0.9vw, 1.625rem); margin-bottom: 0.5rem; }
.solo-lead { font-size: var(--t-sm); color: var(--ink-2); line-height: 1.55; margin-bottom: 1.25rem; }
.solo-card > * + *, .solo-form > * + * { margin-top: 1rem; }
.solo-facts {
  padding: 0.875rem 1rem;
  border: 1px solid var(--line);
  border-radius: var(--r-field);
  background: var(--field);
}
.solo-field label {
  display: block;
  font-size: var(--t-sm);
  font-weight: 500;
  color: var(--ink);
  margin-bottom: 0.375rem;
}
.solo-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
  margin-top: 1.25rem;
}
.solo-actions .btn { flex: 1 1 8.5rem; min-height: 2.5rem; }
.solo-note { font-size: var(--t-xs); color: var(--ink-2); }
@media (max-width: 37.5rem) {
  .solo-wall { padding-bottom: 3rem; }
  .solo-stage { margin-top: -1.75rem; padding-inline: 1rem; }
}
`;

export const DASHBOARD_CSS = TOKENS + BASE + DASHBOARD;
export const SOLO_CSS = TOKENS + BASE + SOLO;
