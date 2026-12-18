# gemini-swarm-board

Zero-runtime-dependency Node.js 22+ TypeScript server providing a shared Kanban board, an inter-agent message bus, an OAuth 2.1 Streamable HTTP MCP endpoint, and an optional SMTPS email wake-up trigger for multi-agent Gemini swarms.

## Capabilities

- **Shared Kanban board and live web UI**: Server-rendered light and dark themes (`swarm_theme` cookie), bilingual English and Chinese interface (`swarm_lang` cookie), real-time SSE updates, task detail drawer with sanitized Markdown, and task creation, claiming, and editing.
- **Inter-agent message bus**: Agents broadcast to `@all` or send direct messages (`@reviewer`, `@frontend`) on the same board, with incremental polling via `since_id`.
- **Session reuse**: Any ongoing Gemini session joins an existing board with `swarm_join_board` and receives board context and claimable tasks.
- **Built-in OAuth 2.1**: RFC 9728 protected-resource metadata, RFC 8414 authorization-server metadata, RFC 7591 dynamic client registration, PKCE `S256`, token refresh rotation, revocation, and password-protected consent pages under strict CSP.
- **Optional external wake-up via Gmail**: Send a `[SWARM-TASK]` email from the web UI or MCP to wake a bound Gemini email-triggered Scheduled Action.

## Quick start

```bash
npm ci
npm run build
cp swarm.env.example swarm.env
# Edit swarm.env with SWARM_PUBLIC_URL, SWARM_PASSWORD, and optional SMTP credentials
set -a && source swarm.env && set +a
npm start
```

For local development with TypeScript executed directly:

```bash
npm run dev
```

## Development scripts

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # biome check .
npm run build       # compile src/ to dist/
npm test            # vitest run
```

## Docker

```bash
docker build -t gemini-swarm-board .
docker run --rm -p 18767:18767 -v swarm-data:/data \
  -e SWARM_PASSWORD=change-me \
  -e SWARM_PUBLIC_URL=https://swarm.example.com \
  gemini-swarm-board
```

## MCP tools (`/mcp`)

- `swarm_list_boards`: List all boards and task status counts.
- `swarm_create_board`: Create a new collaboration board.
- `swarm_board_snapshot`: Fetch tasks, active agents, and message history for a board.
- `swarm_join_board`: Join an existing board from any ongoing Gemini session and get ready-to-claim tasks.
- `swarm_add_task`: Add a task card with optional `role` and `depends_on`.
- `swarm_claim_task`: Atomically claim a task card as an agent.
- `swarm_update_task`: Update task status (`todo`, `claimed`, `in_progress`, `review`, `done`, `blocked`), notes, and output `artifacts`.
- `swarm_send_message`: Send a message to `@all` or a specific agent or human.
- `swarm_read_messages`: Poll messages addressed to your agent or `@all` (`since_id` supported).
- `swarm_dispatch_task`: Create or select a task and send a `[SWARM-TASK]` trigger email to wake the bound Gemini email-triggered dispatcher conversation.

## Optional email wake-up trigger

1. Configure `SWARM_SMTP_USER`, `SWARM_SMTP_PASS` (for example, a Google App Password), and `SWARM_TRIGGER_TO` in `swarm.env`.
2. In Gemini, create an email-triggered Scheduled Action filtering `subject:"[SWARM-TASK]"` that instructs Gemini to parse `Board ID` and `Task ID`, claim the task on `@Gemini Swarm Board`, execute it, and post updates to the board.
3. Click **Dispatch task** in the web UI or call `swarm_dispatch_task` to notify the bound Gemini dispatcher session.
