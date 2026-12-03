export function renderAppHtml({ smtpConfigured }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Swarm Board · Gemini Multi-Agent</title>
<style>
  :root { --bg:#0b1020; --panel:#131a2e; --card:#1b2540; --border:#2a3759; --text:#e5ecf6; --muted:#93a4c3; --accent:#3b82f6; --green:#22c55e; --amber:#f59e0b; --red:#ef4444; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; background:var(--bg); color:var(--text); height:100vh; display:flex; flex-direction:column; }
  header { display:flex; align-items:center; gap:12px; padding:12px 18px; background:var(--panel); border-bottom:1px solid var(--border); flex-wrap:wrap; }
  header h1 { margin:0; font-size:17px; font-weight:700; letter-spacing:.2px; }
  select, input, textarea, button { font-family:inherit; border-radius:8px; border:1px solid var(--border); background:#0f1629; color:var(--text); padding:7px 10px; font-size:13px; }
  button { cursor:pointer; font-weight:600; }
  button.primary { background:var(--accent); border-color:var(--accent); color:#fff; }
  button.ghost { background:transparent; }
  .pill { font-size:11px; padding:3px 8px; border-radius:999px; background:#1e293b; color:var(--muted); }
  .pill.ok { background:rgba(34,197,94,.16); color:#86efac; }
  .pill.warn { background:rgba(245,158,11,.16); color:#fcd34d; }
  .spacer { flex:1; }
  main { flex:1; display:grid; grid-template-columns:1fr 340px; min-height:0; }
  @media (max-width:960px) { main { grid-template-columns:1fr; } }
  .board-wrap { padding:14px; overflow:auto; display:grid; grid-template-columns:repeat(4, minmax(220px, 1fr)); gap:12px; align-content:start; }
  .col { background:var(--panel); border:1px solid var(--border); border-radius:10px; padding:10px; min-height:240px; }
  .col h2 { margin:0 0 10px; font-size:13px; color:var(--muted); display:flex; justify-content:space-between; }
  .card { background:var(--card); border:1px solid var(--border); border-radius:8px; padding:10px; margin-bottom:8px; }
  .card .top { display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px; }
  .tid { font-family:ui-monospace,monospace; font-size:11px; color:#93c5fd; }
  .role { font-size:11px; background:#0f172a; color:#cbd5e1; padding:2px 6px; border-radius:6px; }
  .card .title { font-size:13px; font-weight:600; margin-bottom:4px; }
  .card .desc { font-size:12px; color:var(--muted); white-space:pre-wrap; margin-bottom:6px; }
  .card .meta { font-size:11px; color:var(--muted); display:flex; flex-wrap:wrap; gap:6px; }
  .sidebar { border-left:1px solid var(--border); background:var(--panel); display:flex; flex-direction:column; min-height:0; }
  .sidebar h3 { margin:0; padding:12px 14px; font-size:13px; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; }
  .msgs { flex:1; overflow:auto; padding:12px; display:flex; flex-direction:column; gap:8px; }
  .msg { background:var(--card); border:1px solid var(--border); border-radius:8px; padding:8px 10px; font-size:12px; }
  .msg .mhead { display:flex; justify-content:space-between; font-size:11px; color:var(--muted); margin-bottom:4px; }
  .msg .mhead strong { color:#93c5fd; }
  .msg .mbody { white-space:pre-wrap; word-break:break-word; }
  .composer { padding:10px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:6px; }
  .row { display:flex; gap:6px; }
  dialog { background:var(--panel); color:var(--text); border:1px solid var(--border); border-radius:12px; padding:18px; width:min(480px, 92vw); }
  dialog::backdrop { background:rgba(0,0,0,.6); }
  dialog h3 { margin:0 0 12px; font-size:16px; }
  .field { display:flex; flex-direction:column; gap:5px; margin-bottom:10px; }
  .field label { font-size:12px; color:var(--muted); }
  .toast { position:fixed; bottom:16px; left:50%; transform:translateX(-50%); background:#1e293b; border:1px solid var(--border); padding:8px 14px; border-radius:8px; font-size:12px; display:none; }
</style>
</head>
<body>
<header>
  <h1>🐝 Swarm Board</h1>
  <select id="boardSelect"></select>
  <button class="ghost" onclick="openNewBoard()">+ 看板</button>
  <button class="primary" onclick="openDispatchModal()">🚀 派发 Gemini Task</button>
  <span class="spacer"></span>
  <span class="pill ${smtpConfigured ? "ok" : "warn"}">${smtpConfigured ? "SMTP 邮件触发已就绪" : "SMTP 未配置（仅写入看板）"}</span>
  <span class="pill" id="sseStatus">连接中...</span>
</header>

<main>
  <section class="board-wrap" id="kanban"></section>
  <aside class="sidebar">
    <h3><span>消息总线</span><span class="pill" id="agentCount">0 Agents</span></h3>
    <div class="msgs" id="msgList"></div>
    <form class="composer" onsubmit="sendHumanMsg(event)">
      <div class="row">
        <input id="msgTo" value="@all" style="width:110px" placeholder="@all / agent">
        <input id="msgText" style="flex:1" placeholder="插话或给 Agent 留言..." required>
        <button class="primary" type="submit">发送</button>
      </div>
    </form>
  </aside>
</main>

<dialog id="boardDlg">
  <h3>新建 Swarm 看板</h3>
  <form onsubmit="createBoard(event)">
    <div class="field"><label>看板标题</label><input id="bTitle" required placeholder="例如：重构 HomeScan 前端"></div>
    <div class="field"><label>总目标与验收标准</label><textarea id="bGoal" rows="3" placeholder="描述需求、仓库路径、测试要求..."></textarea></div>
    <div class="row" style="justify-content:flex-end">
      <button type="button" class="ghost" onclick="boardDlg.close()">取消</button>
      <button type="submit" class="primary">创建</button>
    </div>
  </form>
</dialog>

<dialog id="dispatchDlg">
  <h3>🚀 派发原生 Gemini Task 会话</h3>
  <form onsubmit="dispatchTask(event)">
    <div class="field"><label>任务标题</label><input id="tTitle" required placeholder="例如：实现登录页并联调接口"></div>
    <div class="field"><label>角色标签（可选）</label><input id="tRole" value="lead" placeholder="lead / backend / frontend / reviewer"></div>
    <div class="field"><label>详细指令（会写入看板并随触发邮件发给 Gemini）</label><textarea id="tDesc" rows="5" required placeholder="说明要干什么、涉及哪个节点（mac/win11/hk/orc）、是否需要拆子任务并行..."></textarea></div>
    <div class="field"><label><input type="checkbox" id="tSendMail" ${smtpConfigured ? "checked" : ""}> 同时发送触发邮件拉起新 Gemini Task 会话</label></div>
    <div class="row" style="justify-content:flex-end">
      <button type="button" class="ghost" onclick="dispatchDlg.close()">取消</button>
      <button type="submit" class="primary">创建并派发</button>
    </div>
  </form>
</dialog>

<div class="toast" id="toast"></div>

<script>
let boards = [];
let currentBoardId = null;

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(window._tt);
  window._tt = setTimeout(() => el.style.display = "none", 3200);
}

async function api(url, opts = {}) {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "HTTP " + res.status);
  return data;
}

function esc(s) {
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

async function loadBoards(selectId = null) {
  const res = await api("/api/boards");
  boards = res.boards || [];
  const sel = document.getElementById("boardSelect");
  sel.innerHTML = boards.length
    ? boards.map(b => \`<option value="\${esc(b.id)}">\${esc(b.title)} (\${b.counts.done}/\${b.task_count})</option>\`).join("")
    : \`<option value="">暂无看板</option>\`;
  if (selectId && boards.some(b => b.id === selectId)) currentBoardId = selectId;
  else if (!currentBoardId || !boards.some(b => b.id === currentBoardId)) currentBoardId = boards[0]?.id || null;
  if (currentBoardId) sel.value = currentBoardId;
  await loadSnapshot();
}

async function loadSnapshot() {
  const kanban = document.getElementById("kanban");
  const msgList = document.getElementById("msgList");
  if (!currentBoardId) {
    kanban.innerHTML = "<div style=\\"color:#93a4c3;padding:20px\\">点击左上角「+ 看板」创建一个 Swarm 看板开始协作。</div>";
    msgList.innerHTML = "";
    return;
  }
  const snap = await api("/api/boards/" + encodeURIComponent(currentBoardId));
  const cols = [
    { key: "todo", title: "To Do", match: s => s === "todo" || s === "claimed" },
    { key: "in_progress", title: "In Progress", match: s => s === "in_progress" },
    { key: "review", title: "Review", match: s => s === "review" },
    { key: "done", title: "Done / Blocked", match: s => s === "done" || s === "blocked" },
  ];
  kanban.innerHTML = cols.map(c => {
    const items = snap.tasks.filter(t => c.match(t.status));
    return \`<div class="col"><h2><span>\${c.title}</span><span>\${items.length}</span></h2>\${
      items.map(t => \`<div class="card">
        <div class="top"><span class="tid">\${esc(t.id)}</span><span class="role">\${esc(t.role)}</span></div>
        <div class="title">\${esc(t.title)}</div>
        \${t.description ? \`<div class="desc">\${esc(t.description)}</div>\` : ""}
        \${t.notes ? \`<div class="desc" style="color:#a5f3fc">📝 \${esc(t.notes)}</div>\` : ""}
        <div class="meta">
          <span>👤 \${esc(t.assignee || "未认领")}</span>
          \${t.status === "blocked" ? "<span style=\\"color:#fca5a5\\">⛔ blocked</span>" : ""}
          \${(t.artifacts || []).length ? \`<span>📎 \${t.artifacts.length} 产出</span>\` : ""}
        </div>
      </div>\`).join("")
    }</div>\`;
  }).join("");

  document.getElementById("agentCount").textContent = (snap.agents?.length || 0) + " Agents";
  msgList.innerHTML = (snap.messages || []).map(m => \`<div class="msg">
    <div class="mhead"><strong>\${esc(m.from)} → \${esc(m.to)}</strong><span>\${new Date(m.ts).toLocaleTimeString()}</span></div>
    <div class="mbody">\${esc(m.content)}</div>
  </div>\`).join("");
  msgList.scrollTop = msgList.scrollHeight;
}

document.getElementById("boardSelect").addEventListener("change", (e) => {
  currentBoardId = e.target.value;
  loadSnapshot();
});

function openNewBoard() { boardDlg.showModal(); }
function openDispatchModal() {
  if (!currentBoardId) { toast("请先创建一个看板"); return; }
  dispatchDlg.showModal();
}

async function createBoard(e) {
  e.preventDefault();
  try {
    const b = await api("/api/boards", { method: "POST", body: JSON.stringify({ title: bTitle.value, goal: bGoal.value }) });
    bTitle.value = ""; bGoal.value = ""; boardDlg.close();
    await loadBoards(b.id);
    toast("看板已创建: " + b.id);
  } catch (err) { toast(err.message); }
}

async function dispatchTask(e) {
  e.preventDefault();
  try {
    const res = await api("/api/boards/" + encodeURIComponent(currentBoardId) + "/dispatch", {
      method: "POST",
      body: JSON.stringify({
        title: tTitle.value,
        role: tRole.value || "lead",
        description: tDesc.value,
        send_email: tSendMail.checked,
      }),
    });
    tTitle.value = ""; tDesc.value = ""; dispatchDlg.close();
    await loadBoards(currentBoardId);
    toast(res.email_sent ? "任务已创建并发送触发邮件拉起 Gemini Task！" : "任务已写入看板（未发邮件）");
  } catch (err) { toast(err.message); }
}

async function sendHumanMsg(e) {
  e.preventDefault();
  if (!currentBoardId) return;
  try {
    await api("/api/boards/" + encodeURIComponent(currentBoardId) + "/messages", {
      method: "POST",
      body: JSON.stringify({ from: "@human", to: msgTo.value || "@all", content: msgText.value }),
    });
    msgText.value = "";
  } catch (err) { toast(err.message); }
}

function connectSse() {
  const es = new EventSource("/api/events");
  es.onopen = () => { sseStatus.textContent = "实时已连接"; sseStatus.className = "pill ok"; };
  es.onerror = () => { sseStatus.textContent = "重连中..."; sseStatus.className = "pill warn"; };
  es.onmessage = () => loadBoards(currentBoardId);
}

loadBoards();
connectSse();
</script>
</body>
</html>`;
}

export function renderLoginHtml(err = "") {
  return `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Swarm Board Login</title>
<style>body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0b1020;color:#e5ecf6;font-family:-apple-system,sans-serif}.card{background:#131a2e;border:1px solid #2a3759;padding:24px;border-radius:12px;width:320px}input,button{width:100%;box-sizing:border-box;padding:10px;border-radius:8px;margin-top:10px;border:1px solid #2a3759;background:#0f1629;color:#fff}button{background:#3b82f6;border:0;font-weight:600;cursor:pointer}.err{color:#fca5a5;font-size:12px;margin-top:8px}</style>
</head><body><div class="card"><h2 style="margin:0 0 8px">🐝 Swarm Board</h2>
<form method="POST" action="/login"><input type="password" name="password" placeholder="输入面板密码（同 OAuth 审批密码）" required autofocus>
${err ? `<div class="err">${err}</div>` : ""}<button type="submit">登录</button></form></div></body></html>`;
}
