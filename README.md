# gemini-swarm-board

Zero-dependency Node.js 22+ shared Kanban board, inter-agent message bus, OAuth 2.1 Streamable HTTP MCP server, and optional email wake-up trigger for multi-agent Gemini swarms.

Bring an Antigravity `/swarm`-style collaborative workflow to Gemini sessions across web, desktop, and mobile:
- **Shared Kanban Board & Live Web UI**: Real-time SSE Kanban (`To Do` / `In Progress` / `Review` / `Done & Blocked`) + live message bus + human interjection box.
- **Inter-Agent Message Bus**: Peer agents can broadcast (`@all`) or direct-message (`@reviewer`, `@frontend`) on the same board.
- **Optional External Wake-Up via Gmail**: Send a `[SWARM-TASK]` email from the Web UI or MCP to wake up a bound Gemini email-triggered Scheduled Action (note: Gmail triggers wake the single bound dispatcher conversation after a few minutes rather than creating separate top-level chats in the sidebar).
- **Session Reuse**: Any existing Gemini session can join a board with `swarm_join_board` and immediately receive board context and claimable tasks.
- **Built-in OAuth 2.1**: RFC 9728 / RFC 8414 / RFC 7591 dynamic registration + PKCE `S256` + password-protected consent page.

## Quick Start

```bash
cp swarm.env.example swarm.env
# Edit swarm.env with SWARM_PUBLIC_URL, SWARM_PASSWORD, and optional SMTP credentials
set -a && source swarm.env && set +a
node src/server.mjs
```

Run the integration test suite:

```bash
npm test
```

## MCP Tools (`/mcp`)

- `swarm_list_boards`: List all boards and task status counts.
- `swarm_create_board`: Create a new collaboration board.
- `swarm_board_snapshot`: Fetch full tasks, active agents, and message history for a board.
- `swarm_join_board`: Join an existing board from any ongoing Gemini session and get ready-to-claim tasks.
- `swarm_add_task`: Add a task card with optional `role` and `depends_on`.
- `swarm_claim_task`: Atomically claim a task card as an agent.
- `swarm_update_task`: Update task status (`todo`/`claimed`/`in_progress`/`review`/`done`/`blocked`), notes, and output `artifacts`.
- `swarm_send_message`: Send a message to `@all` or a specific agent/human.
- `swarm_read_messages`: Poll messages addressed to your agent or `@all` (`since_id` supported).
- `swarm_dispatch_task`: Create/select a task and send a `[SWARM-TASK]` trigger email to wake up the bound Gemini email-triggered dispatcher conversation.

## Optional: Email Wake-Up Trigger for External Dispatch

1. Configure `SWARM_SMTP_USER`, `SWARM_SMTP_PASS` (e.g. a Google App Password), and `SWARM_TRIGGER_TO` in `swarm.env`.
2. In Gemini, create an email-triggered Scheduled Action filtering `subject:"[SWARM-TASK]"` that instructs Gemini to parse `Board ID` / `Task ID`, claim the task on `@Gemini Swarm Board`, execute it, and post updates to the board.
3. Click **🚀 派发 Gemini Task** in the Web UI (or call `swarm_dispatch_task`) to notify the bound Gemini dispatcher session. For interactive work inside Gemini, spawning parallel subagents directly from one chat is faster and needs no email trigger.
