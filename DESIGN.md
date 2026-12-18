---
name: Swarm Board
description: A warm studio pinboard and workbench for coordinating multi-agent tasks, message bus traffic, and email-triggered task dispatch.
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
    fontSize: "clamp(1.5rem, 1.15rem + 1.4vw, 2.125rem)"
    fontWeight: 600
    lineHeight: 1.2
  title:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
  small:
    fontFamily: "system-ui, sans-serif"
    fontSize: "0.8125rem"
  code:
    fontFamily: "ui-monospace, monospace"
    fontSize: "0.875em"
rounded:
  chip: "0.375rem"
  field: "0.5rem"
  card: "0.625rem"
  panel: "0.875rem"
  control: "999px"
components:
  button:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.375rem 1rem"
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

An operator coordinating several AI agents across web, desktop, and mobile sessions needs to read the state of a board in one scan, inspect or adjust any task without losing context, message agents directly, and approve OAuth access with full clarity on what permissions are granted. This document defines the visual system, light and dark tokens, bilingual copy rules, Swarm motion language, Play constraints, and the exact TypeScript contract shared by `src/server.ts`, `src/auth/oauth-provider.ts`, `src/ui-contract.ts`, and `src/ui/*`.

## Visual metaphor

Swarm Board is a warm architectural pinboard mounted above a paper workbench. A linen-tinted **wall** (`--wall`) holds navigation, the current board headline, and the horizontal **perch rail** of active agents. A hard 1px horizontal **ledge** (`--line`) separates the wall from the paper **desk** (`--desk`), where four hairline-ruled Kanban columns and the live message bus sit side by side.

The multi-bee Swarm Play layer (`#swarm-bees` when hydrated, `#swarm-bee-ledge` as the zero-JS server-rendered perch) renders one distinct flat-vector bee per registered agent on the active board. Each bee carries a role accent band from `--bee-accent-0` through `--bee-accent-5` so operators can distinguish agents on sight. Every bee tracks its agent's live state while every fact stays visible in plain words first:

- `working` (`in_progress` or `claimed`): the bee hovers or perches beside its assigned task card (`T-x`) with gentle wing flutter and a pollen cue.
- `review` (`review`): the bee hovers and inspects near its task card in the Review column.
- `blocked` (`blocked`): the bee performs a bump and zigzag wiggle with a restrained `--warn` puff near the blocked task.
- `resting` (no active task): the bee perches on the wall-desk ledge with tucked wings and slow breathing.

In the dark theme, the room dims to slate ink while paper cards and golden bee accents stay legible without neon glow.

Single-purpose pages for sign-in (`/login`), OAuth 2.1 consent (`/oauth/authorize`), and OAuth errors use the same wall and desk geometry with one centered paper sheet resting on the ledge.

## Anti-AI-slop rules

Every template and stylesheet under `src/ui/` must obey these constraints:

- Never use Tailwind default indigo or violet (`#6366f1`, `#4f46e5`, `#4338ca`, `#3730a3`, `#8b5cf6`, `#7c3aed`, `#a855f7`).
- Never use radial or two-stop decorative gradients, neon glows, or `backdrop-filter` glassmorphism.
- Never place a colored left-border accent stripe on rounded task cards. Use a uniform `1px solid var(--line)` hairline and text labels.
- Never add decorative statistics tiles, KPI cards, glowing status dots, or emoji icons beside headings, buttons, or chips (no rocket, bee, paperclip, chain, stop-sign, or sparkle emojis).
- Never use green to signal "fine" or "online". Healthy state stays quiet in primary ink; only blocked tasks, errors, disconnects, and permission warnings use `--warn`.
- Ration `--accent` to at most two visible roles on any screen (focus rings, text selection, active link underlines, and active selection outlines). Primary buttons always use `--ink` background with `--desk` text.
- Keep elevation flat. Only overlays that cover underlying content (the task detail drawer, modal dialogs, and transient toast) may carry a subtle single shadow (`var(--shadow)`).

## Color system

The source of truth is `TOKENS` in `src/ui/styles.ts`. All body text pairs exceed 4.9:1 contrast and all UI border pairs exceed 3.8:1 contrast against their backgrounds.

### Light theme tokens (default)

| Token | Value | Role |
|---|---|---|
| `--wall` | `#ece6d9` | Top bar, board header, perch rail, solo page backdrop |
| `--wall-press` | `#dfd7c6` | Hover and pressed background for controls on the wall |
| `--desk` | `#fbfaf6` | Main reading background, task sheets, message bus, drawer, solo card |
| `--field` | `#f1ece1` | Column tray wells, secondary buttons, filter pills, code blocks |
| `--field-press` | `#e5dfd1` | Hover and pressed background for secondary controls on the desk |
| `--ink` | `#1c2127` | Primary text, primary button fill, active filter chip fill |
| `--ink-2` | `#565e66` | Secondary text, timestamps, metadata, empty states |
| `--ink-wall` | `#4c5358` | Secondary text and board goal on `--wall` |
| `--line` | `#ded7c9` | Flat 1px hairlines between columns, rows, messages, and sections |
| `--edge` | `#857e71` | Input borders and high-clarity dividers |
| `--accent` | `#165e7a` | Studio steel-teal for focus rings, caret, text selection, active links |
| `--accent-soft` | `#e1eff5` | Brief arrival tint on newly landed tasks and messages |
| `--warn` | `#b43c18` | Blocked status, errors, disconnect notice, OAuth permission notice |
| `--warn-soft` | `#fbeae3` | Background behind warning alerts and blocked labels |
| `--shadow` | `rgb(28 33 39 / 0.14)` | Shadow reserved for drawer, dialogs, and toast |

### Dark theme tokens

| Token | Value | Role |
|---|---|---|
| `--wall` | `#1d242e` | Dimmed slate wall |
| `--wall-press` | `#27313e` | Hover and pressed background on the dark wall |
| `--desk` | `#12171e` | Primary reading background, task sheets, drawer, solo card |
| `--field` | `#1a212b` | Column wells, secondary buttons, filter pills, code blocks |
| `--field-press` | `#242d3a` | Hover and pressed background on the dark desk |
| `--ink` | `#eceae4` | Primary text, primary button fill, active filter chip fill |
| `--ink-2` | `#a0abb8` | Secondary text, timestamps, metadata |
| `--ink-wall` | `#a8b4c2` | Secondary text on `--wall` |
| `--line` | `#28323e` | Flat 1px hairlines |
| `--edge` | `#6c7a89` | Input borders and strong dividers |
| `--accent` | `#68b5d4` | Brightened steel-teal for dark focus rings and links |
| `--accent-soft` | `#173240` | Brief arrival tint in dark mode |
| `--warn` | `#f2906b` | Blocked status, errors, and OAuth alerts |
| `--warn-soft` | `#341f19` | Warning tint background |
| `--shadow` | `rgb(0 0 0 / 0.48)` | Overlay shadow |

### Drawing and Play tokens

These tokens apply only to inline SVG bee drawings and Play cues in `src/ui/styles.ts` and `src/ui/play-styles.ts`, never to body text or buttons:

- Light: `--bee-gold: #d99b26`, `--bee-ink: #1e252e`, `--bee-wing: #fbfaf6`, `--bee-wing-edge: #857e71`, `--bee-pollen: #e0a62e`, `--bee-accent-0: #165e7a`, `--bee-accent-1: #c9883b`, `--bee-accent-2: #4d8b6f`, `--bee-accent-3: #b45a38`, `--bee-accent-4: #6a7d8a`, `--bee-accent-5: #8a7846`, `--celebrate-1: #e0a62e`, `--celebrate-2: #c9883b`, `--celebrate-3: #165e7a`, `--celebrate-4: #4d8b6f`.
- Dark: `--bee-gold: #eab340`, `--bee-ink: #10151c`, `--bee-wing: #e8eef4`, `--bee-wing-edge: #6c7a89`, `--bee-pollen: #f2c357`, `--bee-accent-0: #68b5d4`, `--bee-accent-1: #e5a858`, `--bee-accent-2: #6bb592`, `--bee-accent-3: #f2906b`, `--bee-accent-4: #9ab0bf`, `--bee-accent-5: #c9b571`, `--celebrate-1: #f2c357`, `--celebrate-2: #e5a858`, `--celebrate-3: #68b5d4`, `--celebrate-4: #6bb592`.

### Zero-flash theme resolution

The server reads the `swarm_theme` cookie on every HTML request and writes `data-theme="light"` or `data-theme="dark"` directly onto `<html>`. When the cookie is absent, the server omits `data-theme` and CSS follows `@media (prefers-color-scheme: dark)`.

```css
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; /* DARK_TOKENS */ }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { /* DARK_TOKENS */ }
}
```

Every document sets `<meta name="color-scheme" content="light dark">` and matching `<meta name="theme-color">` tags using the light and dark `--wall` values (`#ece6d9` and `#1d242e`).

## Typography

Use system fonts exclusively so every page loads offline with zero external requests:

- `--sans`: `system-ui, -apple-system, "Segoe UI", Roboto, "PingFang SC", "Noto Sans CJK SC", "Noto Sans SC", "Microsoft YaHei", sans-serif`
- `--mono`: `ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", "Noto Sans CJK SC", monospace`

Type scale tokens in `TOKENS`: `--t-xs: 0.75rem`, `--t-sm: 0.8125rem`, `--t-md: 0.9375rem`, `--t-lg: 1.125rem`, `--t-xl: clamp(1.5rem, 1.15rem + 1.4vw, 2.125rem)`. Radius tokens: `--r-chip: 0.375rem`, `--r-field: 0.5rem`, `--r-card: 0.625rem`, `--r-panel: 0.875rem`, `--r-pill: 999px`.

Monospace is strictly reserved for task IDs (`T-12`), board IDs (`b_a1b2c3d4`), timestamps, artifact paths, URLs, redirect URIs, MCP endpoints, and Markdown code blocks. Apply `font-variant-numeric: tabular-nums` to all task counts and timestamps. Remove negative letter-spacing under `:lang(zh)` headings so CJK glyphs stay evenly spaced.

## Layout and feature coverage

Every existing user capability is preserved and tightened around the core operator loop.

### Dashboard layout

1. **Wall top bar** (`.wall-band` / `.topbar`): Wordmark `Swarm Board` (no emoji), board `<select id="boardSelect">` showing `Title (done/total)`, `+ New board` button (`#newBoardBtn`), primary `New task` button (`#newTaskBtn`), quiet utility group (theme toggle form, language toggle form, and `<details id="moreMenu">` holding SMTP status, board ID `#menuBoardId`, MCP endpoint `#menuMcpEndpoint` with copy button `#copyMcpBtn`, motion pause toggle `#motionToggleBtn`, and `POST /logout` sign-out form).
2. **Board header and perch rail** (`.board-head` and `.perch-wrap` on `--wall`, above the 1px ledge):
   - Current board title (`<h1 id="boardTitle">`) and optional board goal (`#boardGoal`) in `--ink-wall`.
   - Inline connection notice (`#connNotice`) in `--warn` only when SSE is reconnecting, plus `<noscript>` notice when JavaScript is disabled.
   - **Perch rail** (`#perchRail`): Flat single-line (`white-space: nowrap`) text buttons (`[data-agent-name]`) for each registered agent on the board (`agent.name` plus role in muted ink; idle agents older than 15 minutes appear in `--ink-2` with last-seen time in `title`). Clicking an agent toggles an assignee filter on the Kanban columns. Resting bees in `#swarm-bees` and the zero-JS fallback perch `#swarm-bee-ledge` sit in dedicated vertical clearance inside `.perch-wrap` along the wall-desk ledge so they never overlap any `[data-agent-name]` label.
3. **Toolbar** (`.toolbar` at top of `--desk`, separated by 1px hairline): Search input (`#searchInput`) filtering by ID, title, role, assignee, description, and notes; dynamic role filter pills (`#roleFilters`, single-line `white-space: nowrap`); and `#clearFiltersBtn` when an agent, role, or search filter is active.
4. **Main split workspace** (`.workspace`):
   - Desktop (`> 960px`): CSS grid `minmax(0, 1fr) 360px` with a `1px solid var(--line)` vertical divider between `#kanban` and the message bus sidebar.
   - Medium (`961px` to `1240px`): Kanban columns wrap into a 2x2 grid so cards stay readable.
   - Mobile (`<= 960px`, working down to `320px`): Segmented `#mobileTabs` bar switches between `Board` and `Messages (N)`. Columns stack in a single column.
5. **Four Kanban columns** (`#kanban`):
   - `To Do` (`todo` and `claimed`; `claimed` cards display the text label `Claimed`).
   - `In Progress` (`in_progress`).
   - `Review` (`review`).
   - `Done / Blocked` (`done` and `blocked`; `blocked` cards display `Blocked` in `--warn` on `--warn-soft`).
   - Each column sits on a quiet `--field` tray (`border-radius: 0.75rem`, `padding: 0.625rem`). Column headings show only the title and a tabular count with zero colored dots.
   - Each task card (`[data-task-id]`) is a crisp `--desk` sheet with `1px solid var(--line)`, `border-radius: var(--r-card)`, and `padding: 0.75rem 0.875rem`. It displays monospace task ID, plain role text, task title, a two-line plain-text summary stripped from Markdown, assignee text, and plain-text chips only when present (`Claimed`, `Blocked`, dependency IDs, artifact count). Clicking a card opens the task detail drawer.
6. **Message bus** (`#msgList` and `#msgForm`):
   - Hairline-separated list of messages (`border-bottom: 1px solid var(--line)`), newest at the bottom, preserving scroll position when scrolled up.
   - Each row displays sender in strong ink, recipient (`to`), clickable monospace task ID button (`[data-open-task]`) when `task_id` is set, monospace timestamp, and safe Markdown body with collapse/expand for messages exceeding 6 lines or 360 characters.
   - Bottom composer posts `{ from: "@human", to, content }` to `POST /api/boards/:id/messages`. All three composer controls (`#msgTo`, `#msgText`, and the **Send** pill button) share a uniform `2.25rem` height with `box-sizing: border-box`, vertically centered text, and `overflow: hidden; text-overflow: ellipsis` so controls align on one baseline.
   - **Searchable `@` recipient combobox** (`#msgToCombo`, `#msgTo`, `#msgToListbox`): The recipient input opens an upward listbox (`bottom: 100%; margin-bottom: 6px`, placing it 6px above the composer input across all layout engines) with `@all`, `@human`, and every registered board agent showing `@name`, `role`, and live status (`Working on T-x`, `Reviewing T-x`, `Blocked on T-x`, or `Resting`). Typing filters options in real time. Keyboard navigation supports `ArrowUp` and `ArrowDown` to move the active option, `Enter` or `Tab` to select, and `Escape` or outside click to close. The combobox sets `role="combobox"`, `aria-expanded`, `role="listbox"`, and `role="option"`. Without JavaScript, `#msgTo` remains a standard text input inside `#msgForm` so plain form submission still works.
7. **Task detail drawer** (`#drawer` and `#drawerBackdrop`):
   - Slides from the right (`width: min(540px, 100vw)`, `--desk` background, `1px solid var(--line)` left border, subtle `var(--shadow)`). Closes on backdrop click, Close button, or `Escape`.
   - Header (`#drawerHead`): monospace task ID, role, current status text, title, assignee, updated timestamp, and clickable dependency IDs.
   - Controls (`#drawerBody`): single-line (`white-space: nowrap`) status switcher (`todo`, `claimed`, `in_progress`, `review`, `done`, `blocked`) sending `PATCH /api/tasks/:id`, inline assignee/claim form (`Claim as @human` or edit assignee name via `PATCH /api/tasks/:id`), and `Dispatch via email` button (`POST /api/tasks/:id/dispatch`, disabled with plain explanation when `!smtpConfigured`).
   - Body sections separated by hairlines: Markdown description, Markdown collaboration notes with inline Edit/Save/Cancel (`PATCH /api/tasks/:id`), artifacts list with Copy button and safe external link for `http://`/`https://`, and related messages mentioning `task.id`.
8. **Dialogs** (`#boardDlg`, `#dispatchDlg`):
   - Closed modal dialogs explicitly hide (`dialog.modal:not([open]) { display: none; }`) so non-Chromium engines never render closed `<dialog>` nodes inline.
   - Create board dialog posts `{ title, goal }` to `POST /api/boards`.
   - Create and dispatch task dialog posts `{ title, role, description, send_email }` to `POST /api/boards/:id/dispatch` (checkbox defaults to checked when `smtpConfigured` and disables with helper copy when `!smtpConfigured`).

### Solo pages (Login, OAuth Consent, Error)

All solo pages use `SOLO_CSS`, contain zero `<script>` tags and zero inline event or `style` attributes, and work under strict CSP (`default-src 'none'; style-src 'nonce-<nonce>'; frame-ancestors 'none'`, or `style-src 'unsafe-inline'` when no nonce is passed).

- **Top bar** (`.solo-wall` / `.solo-bar`): `Swarm Board` wordmark on the left, plus zero-JS `<form method="post" action="/prefs">` buttons for theme and language on the right, redirecting back to the current route (including query string on `/oauth/authorize`).
- **Center stage** (`.solo-stage` / `.solo-card`): One crisp `--desk` sheet (`max-width: 30rem` for login and error, `36rem` with `.wide` for OAuth consent) framed by a `1px solid var(--line)` border resting on the horizontal wall-to-desk ledge.
- **Login (`/login`)**: Password field (`name="password"`), error alert in `--warn` on `--warn-soft` when wrong, primary submit button (`--ink` fill).
- **OAuth Consent (`/oauth/authorize`)**: Clear permission summary alert on `--warn-soft` stating that approval grants board read/write access, message bus access, and email task dispatch; `<dl>` facts showing client name (with unverified-name note), monospace redirect URI, and scope; password field; `Allow access` button first in DOM order so pressing Enter approves, followed by `Deny` with `formnovalidate`.
- **OAuth Error**: Clean heading, one-sentence next step, and monospace technical reason inside `<dl>`.

## Bilingual copy rules

All user-facing text lives in `src/ui/messages.ts` in both English (`en`) and Simplified Chinese (`zh`).

- Resolve language from `swarm_lang` cookie first, then `Accept-Language` header quality weights, defaulting to `en`.
- Keep copy plain, short, and concrete. Use "board", "task", "agent", and "message bus" in English and "看板", "任务", "Agent", "消息总线" in Chinese.
- Never include decorative emojis in any message string.
- Every HTML document sets `<html lang="en">` or `<html lang="zh-Hans">`.

## Swarm motion and Play specification

Motion serves spatial continuity and immediate tactile feedback. Every animation obeys `animation-discipline.md` and `emilkowalski-motion`: one unified motion vocabulary (`--ease-out: cubic-bezier(0.2, 0, 0, 1)`, `--ease-settle: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-spring: cubic-bezier(0.22, 1.12, 0.36, 1)`), optimistic DOM updates before motion starts, GPU-only `transform` and `opacity`, and full `prefers-reduced-motion: reduce` compliance.

### Core micro-interactions and FLIP

| Interaction | Mechanism | Duration and easing |
|---|---|---|
| Button and chip press | `transform: scale(0.97)` on `:active` | `80ms` press, `140ms var(--ease-settle)` settle |
| Task card hover | Border darkens to `var(--edge)` and card lifts `translateY(-1px)` | `140ms var(--ease-out)` |
| Task card column move or filter | FLIP via `element.animate`: measure `[data-task-id]` rects before DOM update, apply new DOM synchronously, animate `translate(dx, dy) scale(0.985)` to `none` | `260ms var(--ease-spring)` (skipped when >40 cards move) |
| Newly added task or message | Brief `--accent-soft` background tint fading to transparent | `900ms ease-out` (opacity/color only) |
| Drawer open and close | `transform: translateX(100%)` to `translateX(0)` plus backdrop opacity | `220ms var(--ease-out)` |
| Dialog reveal | `transform: translateY(8px) scale(0.98)` and `opacity: 0` to `none` / `1` | `180ms var(--ease-out)` |

### Play layer (`src/ui/play-styles.ts` and `src/ui/play-client.ts`)

`src/ui/dashboard-client.ts` dispatches `new CustomEvent("swarm:play", { detail })` on `document` after updating the DOM. `src/ui/play-client.ts` listens to `"swarm:play"`, operates on `<div id="swarm-fx" aria-hidden="true">`, `<div id="swarm-bees">`, and `<template id="swarm-play-templates" aria-hidden="true">`, and replaces the static `#swarm-bee-ledge` once hydrated. Removing `play-client.ts` leaves every dashboard feature and `#swarm-bee-ledge` intact.

| Event `detail.kind` | Visual cue | Throttle and cap |
|---|---|---|
| `swarm_sync` (`{ agents, tasks, activeAgent }`) | Syncs one bee per registered agent, transitions states (`working`, `review`, `blocked`, `resting`), and flies moved bees along a curved spring arc with a fading dotted flight trail. | Runs on board load, SSE sync, filter change, and resize. |
| `task_claimed` (`{ taskId, assignee }`) | Flies the assigned bee along a curved spring arc with a fading dotted flight trail to the target task card. | Bounded to one active flight per bee. |
| `task_moved` (`{ taskId, fromStatus, toStatus, assignee }`) | Flies the bee to the task's new column. Moving to `blocked` triggers a zigzag bump and a restrained `--warn` puff. Moving to `done` plays a brief hop-buzz. | At most 1 move cue per bee per `600ms`. |
| `message_sent` (`{ from, to, taskId }`) | Zips a tiny pollen particle from the sender bee (or composer) to the recipient bee. Sending to `@all` triggers a gentle waggle-dance pulse across board bees. | Max 4 concurrent particles. |
| `board_completed` (`{ boardId, taskCount }`) | When a board with at least 1 task reaches 100% `done`, runs a coordinated swarm waggle-dance and drifts 24 golden pollen confetti particles across `.wall-band`. | At most once every 5 minutes per board. |
| `theme_toggle` (`{ x, y, apply }`) | Circular View Transition reveal expanding from `(x, y)` (`420ms`) when `document.startViewTransition` exists. | Ignored while transitioning. |

### Interactive bee Play

Each live `.bee` inside `#swarm-bees` responds to direct operator input without blocking the board:

- **Hover and focus.** Hovering or focusing a bee shows a status tooltip with `@name · role · status`.
- **Click.** Clicking a bee dispatches `"swarm:bee-filter"` to toggle filtering and highlighting for that agent's tasks, with a short hop-buzz.
- **Drag and flick.** Dragging past an `8px` threshold (so clicks never misfire) pulls the bee off its anchor and swoops it back along a curved spring arc on release.

### Mandatory Play invariants

1. **Says nothing words do not.** Every claim, review, block, message, and completion renders in plain text first. `#swarm-fx`, `#swarm-play-templates`, `#swarm-bee-ledge`, trails, particles, and tooltips carry `aria-hidden="true"`.
2. **Never blocks interaction.** `#swarm-fx`, flight trails, pollen particles, confetti, and tooltips set `pointer-events: none`. Only each individual `.bee` receives pointer interaction. Bees anchor clear of task titles and action buttons, and the `>8px` drag threshold prevents clicks from misfiring.
3. **Never waited for.** State updates, card moves, and message rows appear immediately before `"swarm:play"` is dispatched.
4. **Composited and self-cleaning.** Every animation uses strictly `transform` and `opacity` on composited elements. Every spawned trail dot, pollen particle, puff, and confetti node removes itself on `animation.onfinish` and `animation.oncancel`. Nothing animates while `document.hidden` is true.
5. **Stoppable and reduced-motion safe.** Under `@media (prefers-reduced-motion: reduce)`, CSS freezes motion while keeping bees anchored at their positions, and `play-client.ts` exits early before starting any WAAPI flight, FLIP transform, or View Transition. Toggling `#motionToggleBtn` (WCAG 2.2.2) sets `data-motion="paused"` on `<html>` to pause all motion loops.
6. **Zero-JS graceful behavior.** `renderDashboardPage` server-renders the initial board list, active board header, perch rail, `#swarm-bee-ledge`, four Kanban columns with tasks, recent message bus rows, and a plain form fallback for `#msgTo` directly into HTML. It also embeds the hydration payload in `<script type="application/json" id="swarm-boot">` and includes a concise `<noscript>` notice. All solo pages work 100% with zero JavaScript.

## Module architecture and TypeScript contract

All TypeScript files under `src/ui/` follow strict project rules: zero `export default`, `src/ui/index.ts` contains re-exports only, strict TypeScript types, zero unnecessary `as` casts, always use `===`, and concise English comments only for non-obvious external invariants.

### Domain types owned by `src/types.ts`

`src/ui/` imports shared domain types from `../types.js`: `TaskStatus`, `TaskStatusCounts`, `SwarmBoard`, `BoardSummary`, `SwarmTask`, `SwarmMessage`, `SwarmAgent`, and `BoardSnapshot`.

### `src/ui/` file layout and exact exports

All shared UI renderer types match `src/ui-contract.ts` (`SwarmUiRenderer`) so `src/server.ts`, `src/auth/oauth-provider.ts`, and `src/ui/` compile against one identical contract.

1. **`src/ui/i18n.ts`**: `Lang`, `LANG_COOKIE = "swarm_lang"`, `Translate`, `pickLang`, `translator`, `stringsFor`.
2. **`src/ui/messages.ts`**: `MESSAGES` (`as const`), `MessageKey`.
3. **`src/ui/prefs.ts`**: `Theme`, `ThemePreference`, `THEME_COOKIE = "swarm_theme"`, `PagePrefs`, `CookieHeaderOptions`, `pickTheme`, `pickPrefs`, `buildThemeCookieHeader`, `buildLangCookieHeader`, `sanitizeRedirectPath`.
4. **`src/ui/request-prefs.ts`**: Framework-agnostic Node `http` helpers `prefsOfHeaders(headers: IncomingHttpHeaders): PagePrefs` and `prefsOfRequest(req: { headers: IncomingHttpHeaders }): PagePrefs`.
5. **`src/ui/markdown.ts`**: `renderMarkdown(raw: string): string` (HTML-escapes before formatting; allows only `http://` and `https://` links with `target="_blank" rel="noopener noreferrer"`) and `plainSummary(raw: string): string`.
6. **`src/ui/layout.ts`**: `buildSoloCsp(cspNonce?: string)`, `buildDashboardCsp(cspNonce?: string)`, `buildSoloHeaders(cspNonce?: string)`, `buildDashboardHeaders(cspNonce?: string)`, `escapeHtml`, `jsonForScript`, `PageOptions`, `renderDocument`, `renderLangSwitchForm`, `renderThemeSwitchForm`.
7. **`src/ui/styles.ts`**: `TOKENS`, `DASHBOARD_CSS`, `SOLO_CSS`.
8. **`src/ui/bee-state.ts`**: `BeeState`, `AgentBeeStatus`, `beePaletteIndex`, `resolveAgentBeeStatuses`, `renderSsrBeeLedge`.
9. **`src/ui/play-styles.ts`**: `PLAY_CSS`.
10. **`src/ui/play-client.ts`**: `PLAY_TEMPLATES`, `PLAY_CLIENT`.
11. **`src/ui/dashboard-client.ts`**: `DASHBOARD_CLIENT`.
12. **`src/ui/dashboard-page.ts`**: `DashboardInitialData`, `DashboardPageOptions` (`{ lang?, theme?, initial, cspNonce? }`), `renderDashboardPage`.
13. **`src/ui/solo-pages.ts`**: `LoginErrorCode`, `LoginPageOptions`, `renderLoginPage`, `ConsentErrorCode`, `ConsentPageOptions`, `renderConsentPage`, `ErrorPageKind`, `ErrorPageOptions`, `renderErrorPage`.
14. **`src/ui/index.ts`**: Pure re-exports only from the thirteen modules above. Zero logic and zero default exports.

### HTTP routes, cookies, and CSP contract

1. **`POST /prefs`** (public, no session required): Accepts `application/x-www-form-urlencoded` or `application/json` with optional `lang` (`"en" | "zh"`), optional `theme` (`"light" | "dark" | "system"`), and optional `redirect` sanitized via `sanitizeRedirectPath(redirect, "/")`. Sets `swarm_lang` and/or `swarm_theme` cookies (`SameSite=Lax; Path=/`, adding `Secure` only on HTTPS). Returns `204 No Content` for JSON or `X-Requested-With: fetch`, otherwise `303 See Other` to the sanitized `redirect`.
2. **`POST /logout`**: Removes `swarm_sid` from active sessions, expires `swarm_sid` (`Max-Age=0`), and redirects `303 See Other` to `/login`.
3. **Login (`/login`)**: Reads `prefsOfRequest(req)`, generates a fresh 16-byte base64url `cspNonce`, sends `buildSoloHeaders(cspNonce)`, and renders `renderLoginPage({ ...prefs, error, cspNonce, returnTo: url.pathname + url.search })`. Valid password sets `swarm_sid` (`HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000`, `Secure` only on HTTPS) and redirects `302` to `/`.
4. **OAuth consent and errors (`/oauth/authorize`)**: Reads `prefsOfRequest(req)`, generates `cspNonce`, sends `buildSoloHeaders(cspNonce)` (without `form-action 'self'` so 302 callback redirects to `redirect_uri` succeed), and passes the full authorize query string as `returnTo` on both GET and 403 wrong-password re-renders so `/prefs` preserves OAuth parameters.
5. **Dashboard (`/`)**: Reads `prefsOfRequest(req)`, generates `cspNonce`, loads `{ boards, snapshot, smtpConfigured, publicUrl, mcpEndpoint }`, sends `buildDashboardHeaders(cspNonce)` (`default-src 'self'; script-src 'nonce-<nonce>'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'`), and renders `renderDashboardPage` with `nonce` on `<script>` tags only (omitting `nonce` on `<style>` so runtime FLIP and Play transforms work under CSP).
6. **Backward compatibility**: All existing routes (`/health`, `/mcp`, `/.well-known/*`, `/oauth/*`, `/login`, `/`, `/api/events`, `/api/boards`, `/api/boards/:id`, `/api/boards/:id/messages`, `/api/boards/:id/dispatch`, `/api/tasks/:id`, `/api/tasks/:id/dispatch`) and all 10 MCP tools preserve their exact paths, HTTP methods, and payload schemas.
