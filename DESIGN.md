---
name: Swarm Board
description: A warm linen pinboard and paper desk for coordinating multi-agent tasks, message bus traffic, and email-triggered task dispatch.
colors:
  wall: "#ece6d9"
  wall-press: "#dfd7c6"
  desk: "#fbfaf6"
  field: "#f1ece1"
  field-press: "#e5dfd1"
  ink: "#1c2127"
  ink-2: "#565e66"
  ink-wall: "#4c5358"
  line: "#ded7c9"
  edge: "#857e71"
  accent: "#165e7a"
  accent-soft: "#e1eff5"
  warn: "#b43c18"
  warn-soft: "#fbeae3"
typography:
  display:
    fontFamily: "system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 1.1rem + 1.4vw, 2.125rem)"
    fontWeight: 600
    lineHeight: 1.2
  title:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.3
  subtitle:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "system-ui, sans-serif"
    fontSize: "0.8125rem"
  code:
    fontFamily: "ui-monospace, monospace"
    fontSize: "0.92em"
rounded:
  chip: "0.375rem"
  field: "0.625rem"
  card: "0.75rem"
  panel: "1rem"
  control: "999px"
components:
  button:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.375rem 1.125rem"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.desk}"
    rounded: "{rounded.control}"
  input:
    backgroundColor: "{colors.desk}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
---

# Design system for Swarm Board

An operator coordinating multiple AI agents across 1440px desktop monitors and 375px phones needs to read board state in one scan, inspect or update any task without losing context, message any agent directly, and approve OAuth access with clear permission scope. This document defines the warm linen visual system, light and dark tokens, single-document scroll layout, in-flow multi-bee architecture, Play motion rules, bilingual copy rules, and TypeScript module contracts shared by `src/server.ts`, `src/auth/oauth-provider.ts`, `src/ui-contract.ts`, and `src/ui/*`.

## Visual metaphor

Swarm Board has two surfaces joined along a hard horizontal line with no third background. The warm linen **wall** (`--wall`) holds navigation, the board headline sentence, blocked-task shortcuts, and the hexagonal home slots for board agents. The paper **desk** (`--desk`) holds the sticky filter bar, four Kanban lanes, and the message bus.

Every registered agent is represented by one flat-vector bee (`44x34` viewBox, zero internal SVG IDs). Resident bees are mounted directly inside their anchor element: active bees sit inside their task card's reserved top-right landing pad (`.card .pad`), and resting or offline bees sit inside their hexagonal home slot on the wall (`.perch-slot`). Because resident bees live inside normal document flow, they scroll and reflow with zero drift on every viewport width.

Each bee receives its tail and antenna accent color from `--bee-acc-0` through `--bee-acc-5` assigned by join order (`index % 6`), preventing color collisions among the first six agents on a board. In the dark theme, the room dims to slate ink while paper cards, bee eyes, limbs, and rim strokes remain legible without neon glow.

Single-purpose pages for sign-in (`/login`), OAuth 2.1 consent (`/oauth/authorize`), and OAuth errors place one paper sheet (`.sheet`) on a subtle ledge (`.ledge`) across the wall-to-desk horizon, with a resting bee perched on the top right edge.

## Anti-AI-slop rules

Every stylesheet and template under `src/ui/` obeys these rules:

- Never use Tailwind default indigo or violet (`#6366f1`, `#4f46e5`, `#4338ca`, `#3730a3`, `#8b5cf6`, `#7c3aed`, `#a855f7`).
- Never use CSS `linear-gradient`, `radial-gradient`, neon glows, or `backdrop-filter`. Hard two-surface splits use solid `::before` bands.
- Never place a colored left-border accent stripe on task cards. Use a uniform `1px solid var(--line)` hairline and plain text labels.
- Never add decorative KPI tiles, glowing status dots, or decorative emojis beside headings, buttons, or chips.
- Never use green to indicate "healthy" or "online". Normal state stays in primary ink; only blocked tasks, errors, disconnects, and permission warnings use `--warn` paired with text.
- Restrict `--accent` to focus rings, text caret, selection, and combobox search match underlines. Primary buttons always use `--ink` fill with `--desk` text.
- Keep elevation flat. Only floating overlays (drawer/sheet, `#moreMenu`, `#cabinetPop`, `@` combobox, dialogs, toast, and `.bee-card`) carry `var(--shadow)`.

## Color system

The source of truth is `TOKENS` in `src/ui/styles.ts`. All body text pairs meet WCAG AA contrast (light ink/desk 15.5, ink-2/desk 6.3, ink-wall/wall 6.3, warn/warn-soft 5.0; dark ink/desk 15.0, ink-2/desk 7.7, warn/warn-soft 6.6).

### Light theme tokens (default)

| Token | Value | Role |
|---|---|---|
| `--wall` | `#ece6d9` | Top bar, board header, agent home shelf, solo backdrop |
| `--wall-press` | `#dfd7c6` | Wall control hover, home hexagon cells, solo ledge |
| `--desk` | `#fbfaf6` | Reading surface, task cards, message bus, drawer, solo sheet |
| `--field` | `#f1ece1` | Lane trays, secondary pill buttons, filter pills, code chips |
| `--field-press` | `#e5dfd1` | Secondary control hover on desk |
| `--ink` | `#1c2127` | Primary text, primary buttons, active chips and pressed perches |
| `--ink-2` | `#565e66` | Secondary text, timestamps, metadata, empty states |
| `--ink-wall` | `#4c5358` | Secondary text and headline summary on `--wall` |
| `--line` | `#ded7c9` | 1px hairlines between sections, cards, and messages |
| `--edge` | `#857e71` | Input borders, composer outline, strong dividers |
| `--accent` | `#165e7a` | Focus ring, caret, selection, search match underline |
| `--accent-soft` | `#e1eff5` | Brief landing tint on new cards and messages |
| `--warn` | `#b43c18` | Blocked state, errors, reconnect alert, permission scope prefix |
| `--warn-soft` | `#fbeae3` | Warning alert and blocked tag background |
| `--shadow` | `rgb(28 33 39 / 0.14)` | Floating overlay elevation |
| `--scrim` | `rgb(28 33 39 / 0.32)` | Drawer and modal backdrop |

### Dark theme tokens

| Token | Value | Role |
|---|---|---|
| `--wall` | `#1d242e` | Slate wall |
| `--wall-press` | `#27313e` | Dark wall hover, home cells, solo ledge |
| `--desk` | `#12171e` | Reading surface, cards, drawer, solo sheet |
| `--field` | `#1a212b` | Lane trays, secondary buttons, code chips |
| `--field-press` | `#242d3a` | Dark secondary control hover |
| `--ink` | `#eceae4` | Primary text and primary buttons |
| `--ink-2` | `#a0abb8` | Secondary text and metadata |
| `--ink-wall` | `#a8b4c2` | Secondary text on `--wall` |
| `--line` | `#28323e` | 1px hairlines |
| `--edge` | `#6c7a89` | Input borders and dividers |
| `--accent` | `#68b5d4` | Focus ring, caret, selection, search match underline |
| `--accent-soft` | `#173240` | Brief arrival tint |
| `--warn` | `#f2906b` | Blocked state, errors, warnings |
| `--warn-soft` | `#341f19` | Warning tint background |
| `--shadow` | `rgb(0 0 0 / 0.48)` | Floating overlay elevation |
| `--scrim` | `rgb(0 0 0 / 0.5)` | Drawer and modal backdrop |

### Drawing and Play tokens

Drawing tokens apply only to inline SVG bees and transient `#fx` particles in `src/ui/styles.ts` and `src/ui/play-styles.ts`:

- Light: `--bee-gold: #dba02c`, `--bee-ink: #1e252e`, `--bee-eye: #fbfaf6`, `--bee-limb: #1e252e`, `--bee-rim: transparent`, `--bee-wing: #ffffff`, `--bee-wing-edge: #a89f8f`, `--bee-pollen: #f0c24b`, `--bee-acc-0: #1f6f8b`, `--bee-acc-1: #c9883b`, `--bee-acc-2: #4d8b6f`, `--bee-acc-3: #b45a38`, `--bee-acc-4: #6a7d8a`, `--bee-acc-5: #8a6fa8`, `--party-1..5`, `--trail: #a89f8f`.
- Dark: `--bee-gold: #e8b443`, `--bee-ink: #0e1318`, `--bee-eye: #f4f1ea`, `--bee-limb: #93a1b0`, `--bee-rim: #5d6b7a`, `--bee-wing: #c9d5df`, `--bee-wing-edge: #6c7a89`, `--bee-pollen: #f4c95c`, `--bee-acc-0: #68b5d4`, `--bee-acc-1: #e5a858`, `--bee-acc-2: #6bb592`, `--bee-acc-3: #f2906b`, `--bee-acc-4: #9ab0bf`, `--bee-acc-5: #b79bd6`, `--party-1..5`, `--trail: #6c7a89`.

### Zero-flash theme resolution

The server reads `swarm_theme` on every HTML request and writes `data-theme="light"` or `data-theme="dark"` directly onto `<html>`. When the cookie is absent, `data-theme` is omitted and CSS follows `@media (prefers-color-scheme: dark)` via `:root:not([data-theme="light"])`. Documents set `<meta name="color-scheme" content="light dark">` and `<meta name="theme-color">` matching `--wall`.

## Typography

All pages use system fonts with zero external requests:

- `--sans`: `system-ui, -apple-system, "Segoe UI", Roboto, "PingFang SC", "Noto Sans CJK SC", "Noto Sans SC", "Microsoft YaHei", sans-serif`
- `--mono`: `ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", "Noto Sans CJK SC", monospace`

Type scale: `--t-xs: 0.75rem`, `--t-sm: 0.8125rem`, `--t-md: 0.9375rem`, `--t-lg: 1.0625rem`, `--t-xl: 1.375rem`, `--t-2xl: clamp(1.5rem, 1.1rem + 1.4vw, 2.125rem)`. Radii: `--r-chip: 0.375rem`, `--r-field: 0.625rem`, `--r-card: 0.75rem`, `--r-panel: 1rem`, `--r-pill: 999px`. Monospace applies to IDs, timestamps, paths, URLs, and code blocks. All counts and timestamps use `font-variant-numeric: tabular-nums`. Negative letter-spacing is removed under `:lang(zh)` headings.

## Layout and scroll model

The document is the single vertical scroller for the board at every viewport width. Viewport metadata includes `viewport-fit=cover, interactive-widget=resizes-content`, and height sizing uses `svh` / `dvh` with `env(safe-area-inset-bottom)`.

- **Wide desktop (`>= 1180px`)**: Two-column `.page` grid `minmax(0, 1fr) clamp(340px, 27vw, 400px)`. Left column renders `.wall`, `.shelf-wrap`, sticky `.tools` (`top: 0`), and four `.lane` columns whose `<summary class="lane-head">` sticks below `.tools`. Right column renders `aside.rail` (`position: sticky; top: 0; height: 100dvh`), where only `#msgList` scrolls internally and the composer stays visible.
- **Medium (`900px` to `1179px`)**: Rail narrows to `340px`; `.lanes` wraps to a 2x2 grid.
- **Mobile (`<= 899px`)**: Single-column document scroll with two sticky layers: `.viewbar` (Board/Messages tab switch + New task) sticks at `top: 0`, and each open `<details class="lane">` header sticks directly below `.viewbar`. Done/Blocked defaults collapsed on mobile and stays toggleable with or without JS. In Messages view (`data-view="messages"`), messages join document flow and `.composer` sticks to `bottom: 0`. The agent shelf scrolls horizontally with `scroll-snap-type: x proximity`.

### Dashboard components

1. **Wall bar and headline**: Board `<select id="boardSelect">`, desktop controls (`#motionToggleBtn`, theme and language `/prefs` forms, `#moreMenu` with SMTP status, Board ID, MCP endpoint copy, `#newBoardBtn`, mobile-only toggles, and `POST /logout`, plus `#newTaskBtn`). Beneath sits `<h1>` board title, dynamic headline sentence (`#boardSub`), optional `#boardGoal`, up to 3 clickable blocked-task buttons (`#down`), `#connNotice`, and `<noscript>`.
2. **Shelf and `+N` overflow cabinet**: Each agent has a `.perch` button (`aria-pressed`) with a hexagonal home slot (`.perch-slot`) and nameplate (`.perch-tag`). When more than 9 agents join a board, the first 8 appear directly on `.shelf` and the remaining agents collapse into a `+N` cabinet unit (`#cabinetWrap` / `#cabinetBtn` / `#cabinetPop`) showing every overflow agent with a static posed bee, role, live status, and click-to-focus filtering.
3. **Task cards and focus dimming**: Cards use `<article class="card" data-task-id="T-x">` with a full-card overlay `<button class="card-open">` so clickable bees inside `.pad` (`40x22`) never nest inside buttons. Clicking an agent perch or bee dims other cards to `0.36` opacity (`.dim`) and highlights matching cards (`.mine`), showing `mine / shown` counts and `#focusNote` with Clear (`Escape` clears).
4. **Key-based DOM reconciliation**: Client updates reconcile `#shelf` by `data-agent`, reuse the four `<details class="lane">` containers (preserving user `.open` state), reconcile `<article class="card">` nodes across lanes by `data-task-id` with content signatures (preserving focus and scroll position), and append `#msgList` items by `data-msg-id`.
5. **Two-row composer and searchable `@` combobox**: `.compose` stacks Row 1 (`To` + `#msgTo` combobox + live `#toStatus` right-aligned) over Row 2 (auto-growing `#msgText` textarea + `#sendBtn`). Enter submits (skipping `Shift+Enter` and IME `isComposing`). The upward `#msgToListbox` groups Everyone (`@all` with `HIVE_SVG`, `@human` with `HUMAN_SVG`) and Agents (each with a static posed bee, `@name`, role, and live status), searches all three fields with 2px `--accent` `<mark>` underlines, and supports `ArrowUp`/`ArrowDown`/`Enter`/`Tab`/`Escape` with `aria-activedescendant`.
6. **Drawer and mobile bottom sheet**: Desktop opens a `34rem` right drawer; mobile opens a `74dvh` bottom sheet with `.grab` handle (tap toggles full height, drag down > 110px closes, drag up expands). Includes 6 status chips (`3x2` grid on mobile), blocked reason alert, `Claim as @human`, email dispatch, inline assignee form, Markdown description, dependencies, inline Markdown notes editor, artifacts copy/open, and related messages.
7. **Dialogs**: `#boardDlg` (`POST /api/boards`) and `#dispatchDlg` (`POST /api/boards/:id/dispatch`) preserve all existing payloads and SMTP controls.

### Solo pages (`/login`, `/oauth/authorize`, OAuth errors)

Solo pages render zero `<script>` tags, zero `style="..."` attributes, and zero inline event handlers under strict CSP (`default-src 'none'; style-src 'nonce-<nonce>'; frame-ancestors 'none'`). Each page mounts `.sheet` with a resting perched bee (`renderBee` without inline `size`) over `.ledge` along the wall-to-desk line, collapsing to a flat wall sheet on narrow (`<= 37.5rem`) or short (`<= 40rem`) viewports. OAuth consent displays the bold permission scope prefix inside `.alert`, lists Client name (with unverified note), Redirect URI, and Scope inside `<dl class="facts">`, and keeps `decision="approve"` before `decision="deny" formnovalidate`.

## Multi-bee states and Play choreography

State priority matches `src/ui/bee-state.ts` (`blocked > in_progress > claimed > review`), adding distinct `claimed` and `offline` (`last_seen > 15 min`) states:

| State | Home | Pose and loop |
|---|---|---|
| `resting` | `.perch-slot` | Folded wings, closed eyes, `zz`, 2.6s breathe |
| `claimed` | `.card .pad` | Relaxed wings, blink every 4.6s |
| `working` | `.card .pad` | 95ms wing flap, pollen baskets, 1.6s hover |
| `review` | `.card .pad` | Loupe, 170ms flap, 2.4s inspecting tilt |
| `blocked` | `.card .pad` | Drooped wings, warn puff, 3.2s periodic bump |
| `offline` | `.perch-slot` | Grayscale resting pose, zero loop |

### Pre-FLIP pipeline and transient `#fx` layer

`src/ui/dashboard-client.ts` runs updates in strict order: `finish_all` -> capture `fromCenters`, previous statuses, and `prevCardRects` -> reconcile DOM -> identify `movers`, measure `targetCenters` and hide target slots -> run card FLIP (`300ms`, max 40 moved cards) -> dispatch `swarm:play` events to `src/ui/play-client.ts`.

`#fx` (`position: fixed; inset: 0; pointer-events: none; contain: strict`) holds transient elements only:

- **Anchor-change flight**: Ghost `.bee[data-state="flying"]` flies a quadratic Bezier arc with up to 34 fading `.dot` trail nodes (`460 + 0.4*d` ms, max `950ms`, `80ms` stagger) and plays a `340ms` squash-land on arrival.
- **Scroll and resize cancellation**: Document capture scroll listener (ignoring `#msgList`, `#msgToListbox`, `#drawerBody`, `#cabinetPop`, and 250ms programmatic `quiet_scroll` windows) and `resize` call `finishAll()` immediately, emptying `#fx` and revealing every target bee with zero hidden leftovers.
- **Status cues**: Moving to `blocked` emits 6 `--warn` `.spark` rays (`480ms`). Moving to `done` emits 7 `.grain` pollen particles (`560-760ms`) before flying home.
- **Messages**: Agent-to-agent messages fly a `.grain` pollen arc; `@human` messages fly a `.paper` note from `#sendBtn` (max 4 concurrent, hop on arrival). `@all` broadcasts waggle visible bees (`60ms` stagger).
- **Board complete**: Figure-8 shelf waggle dance + 64 `.scrap` confetti across `.wall`, rate-limited to once per 5 minutes per board.
- **Hover and drag**: Fine-pointer hover mounts `.bee-card` inside the bee's slot (`pointer-events: none`, viewport edge flip). Mouse/pen drag past `8px` lifts the bee (`.held`/`.lifting`/`.holding`), defers board re-renders until `swarm:drag-end`, swallows the trailing click, and swoops back (`<= 820ms`) with a `360deg` tumble and 3 dizzy grains when flung fast (`speed > 1.2`). Touch never drags bees and never sets `touch-action: none`.
- **Pause and reduced motion**: `@media (prefers-reduced-motion: reduce)` and `data-motion="paused"` (WCAG 2.2.2) freeze loops and skip all one-shot flights, FLIP, particles, confetti, drag, and theme View Transitions.

## Module architecture and compatibility

All files under `src/ui/` forbid `export default`, enforce strict TypeScript types and `===`, and export cleanly through pure re-exports in `src/ui/index.ts` and `src/index.ts`:

1. `src/ui/bee-state.ts`: `BeeState`, `BeePoseState`, `AgentBeeStatus`, `RenderBeeOptions`, `BEE_SVG`, `HIVE_SVG`, `HUMAN_SVG`, `isBeeHome`, `beePaletteIndex`, `resolveAgentBeeStatuses`, `renderBee`.
2. `src/ui/i18n.ts`, `src/ui/messages.ts`, `src/ui/prefs.ts`, `src/ui/request-prefs.ts`, `src/ui/markdown.ts`, `src/ui/layout.ts`.
3. `src/ui/play-styles.ts`: `BEE_CSS`, `PLAY_CSS`.
4. `src/ui/styles.ts`: `TOKENS`, `DASHBOARD_CSS`, `SOLO_CSS`.
5. `src/ui/play-client.ts`: `PLAY_TEMPLATES`, `PLAY_CLIENT`.
6. `src/ui/dashboard-client.ts`: `DASHBOARD_CLIENT`.
7. `src/ui/dashboard-page.ts`: `DashboardInitialData`, `DashboardPageOptions`, `renderDashboardPage`.
8. `src/ui/solo-pages.ts`: `renderLoginPage`, `renderConsentPage`, `renderErrorPage`.

All 10 MCP tools, OAuth 2.1 endpoints, `/health`, `/login`, `/logout`, `/prefs`, `/api/events`, `/api/boards*`, and `/api/tasks*` remain 100% backward-compatible with zero runtime dependencies.
