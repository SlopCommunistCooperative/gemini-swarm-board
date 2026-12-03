export function renderAppHtml({ smtpConfigured }) {
  const script = "\nlet boards = [];\nlet currentBoardId = null;\nlet currentSnap = null;\nlet selectedTaskId = null;\nlet searchQuery = \"\";\nlet activeRole = \"all\";\nlet mobileTab = \"board\";\nlet editingNotes = false;\nconst expandedMsgIds = new Set();\nconst SMTP_CONFIGURED = __SMTP_CONFIGURED__;\n\nconst STATUS_META = {\n  todo: { label: \"To Do\", color: \"#64748b\" },\n  claimed: { label: \"Claimed\", color: \"#38bdf8\" },\n  in_progress: { label: \"In Progress\", color: \"#6366f1\" },\n  review: { label: \"Review\", color: \"#a855f7\" },\n  done: { label: \"Done\", color: \"#10b981\" },\n  blocked: { label: \"Blocked\", color: \"#ef4444\" },\n};\n\nconst AVATAR_PALETTE = [\n  \"#6366f1\", \"#10b981\", \"#f59e0b\", \"#ec4899\",\n  \"#06b6d4\", \"#8b5cf6\", \"#f97316\", \"#14b8a6\"\n];\n\nfunction avatarColor(name) {\n  const s = String(name || \"?\");\n  let h = 0;\n  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;\n  return AVATAR_PALETTE[Math.abs(h) % AVATAR_PALETTE.length];\n}\n\nfunction esc(s) {\n  return String(s ?? \"\")\n    .replace(/&/g, \"&amp;\")\n    .replace(/</g, \"&lt;\")\n    .replace(/>/g, \"&gt;\")\n    .replace(/\"/g, \"&quot;\")\n    .replace(/'/g, \"&#39;\");\n}\n\nfunction toast(msg) {\n  const el = document.getElementById(\"toast\");\n  el.textContent = msg;\n  el.classList.add(\"show\");\n  clearTimeout(window._tt);\n  window._tt = setTimeout(() => el.classList.remove(\"show\"), 3000);\n}\n\nasync function api(url, opts = {}) {\n  const res = await fetch(url, { headers: { \"Content-Type\": \"application/json\" }, ...opts });\n  const data = await res.json().catch(() => ({}));\n  if (!res.ok) throw new Error(data.error || \"HTTP \" + res.status);\n  return data;\n}\n\nfunction plainSummary(md) {\n  return String(md || \"\")\n    .replace(/\\`\\`\\`[\\s\\S]*?\\`\\`\\`/g, \" [code] \")\n    .replace(/\\`([^\\`]+)\\`/g, \"$1\")\n    .replace(/!\\[[^\\]]*\\]\\([^)]+\\)/g, \"\")\n    .replace(/\\[([^\\]]+)\\]\\([^)]+\\)/g, \"$1\")\n    .replace(/^[#>*\\-\\d.]+\\s+/gm, \"\")\n    .replace(/[*_~]+/g, \"\")\n    .replace(/\\s+/g, \" \")\n    .trim();\n}\n\nfunction renderMarkdown(raw) {\n  if (!raw) return \"\";\n  // 1. Strict HTML escape first (XSS protection)\n  let text = esc(raw).replace(/\\r\\n?/g, \"\\n\");\n\n  // 2. Protect fenced code blocks\n  const codeBlocks = [];\n  text = text.replace(/\\`\\`\\`([a-zA-Z0-9_-]*)\\n([\\s\\S]*?)\\`\\`\\`/g, (_, lang, code) => {\n    const idx = codeBlocks.length;\n    const langTag = lang ? '<span class=\"md-lang\">' + lang + '</span>' : \"\";\n    codeBlocks.push('<pre class=\"md-pre\">' + langTag + '<code>' + code.replace(/\\n$/, \"\") + '</code></pre>');\n    return \"\\n@@CODEBLOCK_\" + idx + \"@@\\n\";\n  });\n\n  // 3. Protect inline code\n  const inlineCodes = [];\n  text = text.replace(/\\`([^\\`\\n]+)\\`/g, (_, code) => {\n    const idx = inlineCodes.length;\n    inlineCodes.push('<code class=\"md-code\">' + code + '</code>');\n    return \"@@INLINECODE_\" + idx + \"@@\";\n  });\n\n  function formatInline(s) {\n    // Markdown links (http/https only)\n    const links = [];\n    s = s.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)/g, (_, label, url) => {\n      const idx = links.length;\n      links.push('<a class=\"md-link\" href=\"' + url + '\" target=\"_blank\" rel=\"noopener noreferrer\">' + label + '</a>');\n      return \"@@MDLINK_\" + idx + \"@@\";\n    });\n    // Bare URLs\n    s = s.replace(/(https?:\\/\\/[^\\s<]+)/g, (url) => {\n      const clean = url.replace(/[.,;:!?)]+$/, \"\");\n      const trail = url.slice(clean.length);\n      return '<a class=\"md-link\" href=\"' + clean + '\" target=\"_blank\" rel=\"noopener noreferrer\">' + clean + '</a>' + trail;\n    });\n    // Bold\n    s = s.replace(/\\*\\*([^*\\n]+)\\*\\*/g, \"<strong>$1</strong>\");\n    // Restore markdown links\n    s = s.replace(/@@MDLINK_(\\d+)@@/g, (_, i) => links[Number(i)] || \"\");\n    return s;\n  }\n\n  // 4. Block-level parsing\n  const lines = text.split(\"\\n\");\n  const out = [];\n  let listType = null;\n\n  function closeList() {\n    if (listType) {\n      out.push(listType === \"ul\" ? \"</ul>\" : \"</ol>\");\n      listType = null;\n    }\n  }\n\n  for (let i = 0; i < lines.length; i++) {\n    const line = lines[i];\n    const trimmed = line.trim();\n\n    if (!trimmed) {\n      closeList();\n      continue;\n    }\n\n    const cbMatch = trimmed.match(/^@@CODEBLOCK_(\\d+)@@$/);\n    if (cbMatch) {\n      closeList();\n      out.push(codeBlocks[Number(cbMatch[1])] || \"\");\n      continue;\n    }\n\n    const hMatch = trimmed.match(/^(#{1,4})\\s+(.+)$/);\n    if (hMatch) {\n      closeList();\n      const lvl = hMatch[1].length;\n      out.push('<h' + (lvl + 2) + ' class=\"md-h md-h' + lvl + '\">' + formatInline(hMatch[2]) + '</h' + (lvl + 2) + '>');\n      continue;\n    }\n\n    const ulMatch = trimmed.match(/^[-*]\\s+(.+)$/);\n    if (ulMatch) {\n      if (listType !== \"ul\") {\n        closeList();\n        out.push('<ul class=\"md-list\">');\n        listType = \"ul\";\n      }\n      out.push(\"<li>\" + formatInline(ulMatch[1]) + \"</li>\");\n      continue;\n    }\n\n    const olMatch = trimmed.match(/^\\d+\\.\\s+(.+)$/);\n    if (olMatch) {\n      if (listType !== \"ol\") {\n        closeList();\n        out.push('<ol class=\"md-list\">');\n        listType = \"ol\";\n      }\n      out.push(\"<li>\" + formatInline(olMatch[1]) + \"</li>\");\n      continue;\n    }\n\n    closeList();\n    out.push('<p class=\"md-p\">' + formatInline(trimmed) + \"</p>\");\n  }\n  closeList();\n\n  let html = out.join(\"\");\n  html = html.replace(/@@INLINECODE_(\\d+)@@/g, (_, i) => inlineCodes[Number(i)] || \"\");\n  html = html.replace(/@@CODEBLOCK_(\\d+)@@/g, (_, i) => codeBlocks[Number(i)] || \"\");\n  return html;\n}\n\nfunction isLongMessage(content) {\n  const str = String(content || \"\");\n  const lines = str.split(\"\\n\").length;\n  return lines > 6 || str.length > 360;\n}\n\nfunction formatTime(iso) {\n  if (!iso) return \"\";\n  try {\n    return new Date(iso).toLocaleTimeString([], { hour: \"2-digit\", minute: \"2-digit\", second: \"2-digit\" });\n  } catch { return \"\"; }\n}\n\nfunction formatDateTime(iso) {\n  if (!iso) return \"-\";\n  try {\n    return new Date(iso).toLocaleString([], { month: \"2-digit\", day: \"2-digit\", hour: \"2-digit\", minute: \"2-digit\" });\n  } catch { return iso; }\n}\n\nfunction isAgentOnline(agent) {\n  if (!agent?.last_seen) return false;\n  return (Date.now() - new Date(agent.last_seen).getTime()) < 15 * 60 * 1000;\n}\n\nfunction renderRoleFilters(tasks) {\n  const container = document.getElementById(\"roleFilters\");\n  const counts = {};\n  for (const t of tasks) {\n    const r = t.role || \"worker\";\n    counts[r] = (counts[r] || 0) + 1;\n  }\n  const roles = Object.keys(counts).sort();\n  if (activeRole !== \"all\" && !counts[activeRole]) activeRole = \"all\";\n\n  let html = '<button class=\"chip ' + (activeRole === \"all\" ? \"active\" : \"\") + '\" onclick=\"setRoleFilter(\\'all\\')\">全部 <span class=\"chip-n\">' + tasks.length + '</span></button>';\n  for (const r of roles) {\n    html += '<button class=\"chip ' + (activeRole === r ? \"active\" : \"\") + '\" onclick=\"setRoleFilter(\\'' + esc(r) + '\\')\">' + esc(r) + ' <span class=\"chip-n\">' + counts[r] + '</span></button>';\n  }\n  container.innerHTML = html;\n}\n\nfunction renderAgentsStrip(agents) {\n  const strip = document.getElementById(\"agentsStrip\");\n  const countEl = document.getElementById(\"agentCount\");\n  const list = agents || [];\n  countEl.textContent = list.length + \" Agents\";\n  if (!list.length) {\n    strip.innerHTML = '<span class=\"muted-hint\">暂无在线 Agent</span>';\n    return;\n  }\n  strip.innerHTML = list.map((a) => {\n    const online = isAgentOnline(a);\n    const col = avatarColor(a.name);\n    return '<span class=\"agent-pill\" title=\"' + esc(a.name + \" · \" + (a.role || \"worker\") + \" · \" + formatDateTime(a.last_seen)) + '\">' +\n      '<span class=\"avatar-dot\" style=\"background:' + col + '\"></span>' +\n      '<span class=\"agent-name\">' + esc(a.name) + '</span>' +\n      '<span class=\"agent-state ' + (online ? \"on\" : \"idle\") + '\"></span>' +\n      '</span>';\n  }).join(\"\");\n}\n\nfunction filterTasks(tasks) {\n  const q = searchQuery.trim().toLowerCase();\n  return tasks.filter((t) => {\n    if (activeRole !== \"all\" && (t.role || \"worker\") !== activeRole) return false;\n    if (!q) return true;\n    const hay = [t.id, t.title, t.role, t.assignee, t.description, t.notes].join(\" \").toLowerCase();\n    return hay.includes(q);\n  });\n}\n\nfunction renderKanban() {\n  const kanban = document.getElementById(\"kanban\");\n  if (!currentSnap) {\n    kanban.innerHTML = '<div class=\"empty-state\">点击左上角 <strong>+ 看板</strong> 创建一个 Swarm 看板开始多 Agent 协作。</div>';\n    return;\n  }\n\n  const allTasks = currentSnap.tasks || [];\n  renderRoleFilters(allTasks);\n  renderAgentsStrip(currentSnap.agents || []);\n\n  const tasks = filterTasks(allTasks);\n  const cols = [\n    { key: \"todo\", title: \"To Do\", dot: \"#64748b\", match: (s) => s === \"todo\" || s === \"claimed\" },\n    { key: \"in_progress\", title: \"In Progress\", dot: \"#6366f1\", match: (s) => s === \"in_progress\" },\n    { key: \"review\", title: \"Review\", dot: \"#a855f7\", match: (s) => s === \"review\" },\n    { key: \"done\", title: \"Done / Blocked\", dot: \"#10b981\", match: (s) => s === \"done\" || s === \"blocked\" },\n  ];\n\n  kanban.innerHTML = cols.map((c) => {\n    const items = tasks.filter((t) => c.match(t.status));\n    const cardsHtml = items.length ? items.map((t) => {\n      const st = STATUS_META[t.status] || STATUS_META.todo;\n      const summary = plainSummary(t.description) || \"暂无描述\";\n      const deps = (t.depends_on || []).map((d) => '<span class=\"mini-tag dep\">⛓ ' + esc(d) + '</span>').join(\"\");\n      const artCount = (t.artifacts || []).length;\n      const artChip = artCount ? '<span class=\"mini-tag art\">📎 ' + artCount + '</span>' : \"\";\n      const blockedChip = t.status === \"blocked\" ? '<span class=\"mini-tag blk\">⛔ blocked</span>' : \"\";\n      const assigneeHtml = t.assignee\n        ? '<span class=\"assignee\"><span class=\"avatar-dot\" style=\"background:' + avatarColor(t.assignee) + '\"></span>' + esc(t.assignee) + '</span>'\n        : '<span class=\"assignee unassigned\"><span class=\"avatar-dot idle\"></span>未认领</span>';\n\n      return '<article class=\"card' + (selectedTaskId === t.id ? \" selected\" : \"\") + '\" style=\"--status-color:' + st.color + '\" onclick=\"openDrawer(\\'' + esc(t.id) + '\\')\">' +\n        '<div class=\"card-top\">' +\n          '<span class=\"tid\">' + esc(t.id) + '</span>' +\n          '<span class=\"role-badge\">' + esc(t.role || \"worker\") + '</span>' +\n        '</div>' +\n        '<div class=\"card-title\">' + esc(t.title) + '</div>' +\n        '<div class=\"card-summary\">' + esc(summary) + '</div>' +\n        '<div class=\"card-footer\">' +\n          assigneeHtml +\n          '<div class=\"card-chips\">' + blockedChip + deps + artChip + '</div>' +\n        '</div>' +\n      '</article>';\n    }).join(\"\") : '<div class=\"col-empty\">暂无任务</div>';\n\n    return '<div class=\"col\">' +\n      '<div class=\"col-head\">' +\n        '<span class=\"col-title\"><span class=\"col-dot\" style=\"background:' + c.dot + '\"></span>' + c.title + '</span>' +\n        '<span class=\"col-count\">' + items.length + '</span>' +\n      '</div>' +\n      '<div class=\"col-body\">' + cardsHtml + '</div>' +\n    '</div>';\n  }).join(\"\");\n}\n\nfunction renderMessages() {\n  const msgList = document.getElementById(\"msgList\");\n  const mobCount = document.getElementById(\"mobMsgCount\");\n  if (!currentSnap) {\n    msgList.innerHTML = \"\";\n    if (mobCount) mobCount.textContent = \"0\";\n    return;\n  }\n  const msgs = currentSnap.messages || [];\n  if (mobCount) mobCount.textContent = String(msgs.length);\n\n  const wasAtBottom = msgList.scrollHeight - msgList.scrollTop - msgList.clientHeight < 60;\n  msgList.innerHTML = msgs.length ? msgs.map((m) => {\n    const longMsg = isLongMessage(m.content);\n    const isExpanded = expandedMsgIds.has(m.id);\n    const collapsedClass = longMsg && !isExpanded ? \" collapsed\" : \"\";\n    const taskChip = m.task_id\n      ? '<button type=\"button\" class=\"msg-task\" onclick=\"openDrawer(\\'' + esc(m.task_id) + '\\')\">' + esc(m.task_id) + '</button>'\n      : \"\";\n    const toggleBtn = longMsg\n      ? '<button type=\"button\" class=\"msg-toggle\" onclick=\"toggleMsg(' + m.id + ')\">' + (isExpanded ? \"收起\" : \"展开全文\") + '</button>'\n      : \"\";\n\n    return '<div class=\"msg\">' +\n      '<div class=\"mhead\">' +\n        '<span class=\"mfrom\"><span class=\"avatar-dot\" style=\"background:' + avatarColor(m.from) + '\"></span><strong>' + esc(m.from) + '</strong> <span class=\"marrow\">→</span> <span class=\"mto\">' + esc(m.to) + '</span>' + taskChip + '</span>' +\n        '<span class=\"mtime\">' + formatTime(m.ts) + '</span>' +\n      '</div>' +\n      '<div class=\"mbody md-content' + collapsedClass + '\">' + renderMarkdown(m.content) + '</div>' +\n      toggleBtn +\n    '</div>';\n  }).join(\"\") : '<div class=\"col-empty\" style=\"padding:24px 0\">暂无消息记录</div>';\n\n  if (wasAtBottom) msgList.scrollTop = msgList.scrollHeight;\n}\n\nfunction toggleMsg(id) {\n  if (expandedMsgIds.has(id)) expandedMsgIds.delete(id);\n  else expandedMsgIds.add(id);\n  renderMessages();\n}\n\nfunction openDrawer(taskId) {\n  selectedTaskId = taskId;\n  editingNotes = false;\n  renderKanban();\n  renderDrawer();\n  document.getElementById(\"drawerBackdrop\").classList.add(\"open\");\n  document.getElementById(\"drawer\").classList.add(\"open\");\n}\n\nfunction closeDrawer() {\n  selectedTaskId = null;\n  editingNotes = false;\n  document.getElementById(\"drawerBackdrop\").classList.remove(\"open\");\n  document.getElementById(\"drawer\").classList.remove(\"open\");\n  renderKanban();\n}\n\nfunction renderDrawer() {\n  const body = document.getElementById(\"drawerBody\");\n  const head = document.getElementById(\"drawerHead\");\n  if (!selectedTaskId || !currentSnap) return;\n\n  const task = (currentSnap.tasks || []).find((t) => t.id === selectedTaskId);\n  if (!task) {\n    closeDrawer();\n    return;\n  }\n\n  const st = STATUS_META[task.status] || STATUS_META.todo;\n  const statuses = [\"todo\", \"in_progress\", \"review\", \"done\", \"blocked\"];\n\n  head.innerHTML =\n    '<div class=\"drawer-head-top\">' +\n      '<div class=\"drawer-badges\">' +\n        '<span class=\"tid lg\">' + esc(task.id) + '</span>' +\n        '<span class=\"role-badge\">' + esc(task.role || \"worker\") + '</span>' +\n        '<span class=\"status-pill\" style=\"--status-color:' + st.color + '\">' + esc(st.label) + '</span>' +\n      '</div>' +\n      '<button class=\"icon-btn\" onclick=\"closeDrawer()\" aria-label=\"关闭\">✕</button>' +\n    '</div>' +\n    '<h2 class=\"drawer-title\">' + esc(task.title) + '</h2>' +\n    '<div class=\"drawer-meta\">' +\n      '<span>' + (task.assignee\n        ? '<span class=\"avatar-dot\" style=\"background:' + avatarColor(task.assignee) + '\"></span>' + esc(task.assignee)\n        : '<span class=\"avatar-dot idle\"></span>未认领') + '</span>' +\n      '<span class=\"meta-sep\">·</span>' +\n      '<span>更新于 ' + formatDateTime(task.updated_at) + '</span>' +\n      ((task.depends_on || []).length ? '<span class=\"meta-sep\">·</span><span>依赖 ' + task.depends_on.map((d) => '<span class=\"mini-tag dep\">' + esc(d) + '</span>').join(\" \") + '</span>' : \"\") +\n    '</div>';\n\n  // Status switcher + dispatch\n  const statusBtns = statuses.map((s) => {\n    const m = STATUS_META[s];\n    const active = task.status === s ? \" active\" : \"\";\n    return '<button type=\"button\" class=\"st-btn' + active + '\" style=\"--status-color:' + m.color + '\" onclick=\"updateTaskStatus(\\'' + esc(task.id) + '\\', \\'' + s + '\\')\">' + m.label + '</button>';\n  }).join(\"\");\n\n  const dispatchBtn = '<button type=\"button\" class=\"btn-dispatch\" id=\"drawerDispatchBtn\" ' +\n    (SMTP_CONFIGURED ? '' : 'disabled title=\"SMTP 未配置，无法发送触发邮件\"') +\n    ' onclick=\"redispatchTask(\\'' + esc(task.id) + '\\')\">🚀 一键邮件派发</button>';\n\n  // Notes section\n  let notesHtml = \"\";\n  if (editingNotes) {\n    notesHtml =\n      '<textarea id=\"notesEditor\" class=\"notes-textarea\" rows=\"5\" placeholder=\"支持 Markdown 语法...\">' + esc(task.notes || \"\") + '</textarea>' +\n      '<div class=\"row\" style=\"justify-content:flex-end;margin-top:8px\">' +\n        '<button type=\"button\" class=\"ghost\" onclick=\"cancelEditNotes()\">取消</button>' +\n        '<button type=\"button\" class=\"primary\" onclick=\"saveNotes(\\'' + esc(task.id) + '\\')\">保存备注</button>' +\n      '</div>';\n  } else {\n    notesHtml = task.notes\n      ? '<div class=\"md-content drawer-box\">' + renderMarkdown(task.notes) + '</div>'\n      : '<div class=\"drawer-empty\">暂无备注</div>';\n  }\n\n  // Artifacts section\n  const arts = task.artifacts || [];\n  const artsHtml = arts.length ? '<div class=\"artifact-list\">' + arts.map((a, idx) => {\n    const isUrl = /^https?:\\/\\//i.test(a);\n    return '<div class=\"artifact-item\">' +\n      '<span class=\"artifact-text\" title=\"' + esc(a) + '\">' + esc(a) + '</span>' +\n      '<div class=\"artifact-actions\">' +\n        '<button type=\"button\" class=\"mini-btn\" onclick=\"copyArtifact(' + idx + ')\">复制</button>' +\n        (isUrl ? '<a class=\"mini-btn link\" href=\"' + esc(a) + '\" target=\"_blank\" rel=\"noopener noreferrer\">打开 ↗</a>' : '') +\n      '</div>' +\n    '</div>';\n  }).join(\"\") + '</div>' : '<div class=\"drawer-empty\">暂无产出物</div>';\n\n  // Related messages\n  const relMsgs = (currentSnap.messages || []).filter((m) => m.task_id === task.id || String(m.content || \"\").includes(task.id));\n  const relHtml = relMsgs.length ? '<div class=\"rel-msgs\">' + relMsgs.map((m) =>\n    '<div class=\"msg compact\">' +\n      '<div class=\"mhead\"><span class=\"mfrom\"><span class=\"avatar-dot\" style=\"background:' + avatarColor(m.from) + '\"></span><strong>' + esc(m.from) + '</strong> → ' + esc(m.to) + '</span><span class=\"mtime\">' + formatTime(m.ts) + '</span></div>' +\n      '<div class=\"mbody md-content\">' + renderMarkdown(m.content) + '</div>' +\n    '</div>'\n  ).join(\"\") + '</div>' : '<div class=\"drawer-empty\">暂无关联消息</div>';\n\n  body.innerHTML =\n    '<div class=\"drawer-section\">' +\n      '<div class=\"sec-head\"><span>状态切换</span>' + dispatchBtn + '</div>' +\n      '<div class=\"status-bar-group\">' + statusBtns + '</div>' +\n    '</div>' +\n    '<div class=\"drawer-section\">' +\n      '<div class=\"sec-head\"><span>任务描述</span></div>' +\n      (task.description ? '<div class=\"md-content drawer-box\">' + renderMarkdown(task.description) + '</div>' : '<div class=\"drawer-empty\">暂无描述</div>') +\n    '</div>' +\n    '<div class=\"drawer-section\">' +\n      '<div class=\"sec-head\"><span>协作备注 (Notes)</span>' +\n      (!editingNotes ? '<button type=\"button\" class=\"mini-btn\" onclick=\"startEditNotes()\">编辑</button>' : '') +\n      '</div>' +\n      notesHtml +\n    '</div>' +\n    '<div class=\"drawer-section\">' +\n      '<div class=\"sec-head\"><span>产出物 (Artifacts · ' + arts.length + ')</span></div>' +\n      artsHtml +\n    '</div>' +\n    '<div class=\"drawer-section\">' +\n      '<div class=\"sec-head\"><span>关联消息 (' + relMsgs.length + ')</span></div>' +\n      relHtml +\n    '</div>';\n}\n\nfunction startEditNotes() {\n  editingNotes = true;\n  renderDrawer();\n  const ed = document.getElementById(\"notesEditor\");\n  if (ed) ed.focus();\n}\n\nfunction cancelEditNotes() {\n  editingNotes = false;\n  renderDrawer();\n}\n\nasync function saveNotes(taskId) {\n  const ed = document.getElementById(\"notesEditor\");\n  if (!ed) return;\n  try {\n    await api(\"/api/tasks/\" + encodeURIComponent(taskId), {\n      method: \"PATCH\",\n      body: JSON.stringify({ notes: ed.value }),\n    });\n    editingNotes = false;\n    toast(\"备注已保存\");\n    await loadBoards(currentBoardId);\n  } catch (err) {\n    toast(\"保存失败: \" + err.message);\n  }\n}\n\nasync function updateTaskStatus(taskId, status) {\n  try {\n    await api(\"/api/tasks/\" + encodeURIComponent(taskId), {\n      method: \"PATCH\",\n      body: JSON.stringify({ status }),\n    });\n    toast(\"状态已更新为 \" + status);\n    await loadBoards(currentBoardId);\n  } catch (err) {\n    toast(\"更新失败: \" + err.message);\n  }\n}\n\nasync function redispatchTask(taskId) {\n  const btn = document.getElementById(\"drawerDispatchBtn\");\n  if (btn) { btn.disabled = true; btn.textContent = \"派发中...\"; }\n  try {\n    await api(\"/api/tasks/\" + encodeURIComponent(taskId) + \"/dispatch\", { method: \"POST\" });\n    toast(\"已发送触发邮件派发任务 \" + taskId);\n    await loadBoards(currentBoardId);\n  } catch (err) {\n    toast(\"派发失败: \" + err.message);\n    if (btn && SMTP_CONFIGURED) { btn.disabled = false; btn.textContent = \"🚀 一键邮件派发\"; }\n  }\n}\n\nasync function copyArtifact(idx) {\n  if (!selectedTaskId || !currentSnap) return;\n  const task = (currentSnap.tasks || []).find((t) => t.id === selectedTaskId);\n  const val = task?.artifacts?.[idx];\n  if (!val) return;\n  try {\n    await navigator.clipboard.writeText(val);\n    toast(\"已复制: \" + val.slice(0, 48));\n  } catch {\n    const ta = document.createElement(\"textarea\");\n    ta.value = val;\n    document.body.appendChild(ta);\n    ta.select();\n    document.execCommand(\"copy\");\n    ta.remove();\n    toast(\"已复制\");\n  }\n}\n\nfunction setRoleFilter(role) {\n  activeRole = role;\n  renderKanban();\n}\n\nfunction setMobileTab(tab) {\n  mobileTab = tab;\n  document.body.dataset.mobileTab = tab;\n  document.querySelectorAll(\".mob-tab\").forEach((b) => {\n    b.classList.toggle(\"active\", b.dataset.tab === tab);\n  });\n}\n\nasync function loadBoards(selectId = null) {\n  const res = await api(\"/api/boards\");\n  boards = res.boards || [];\n  const sel = document.getElementById(\"boardSelect\");\n  sel.innerHTML = boards.length\n    ? boards.map((b) => '<option value=\"' + esc(b.id) + '\">' + esc(b.title) + ' (' + b.counts.done + '/' + b.task_count + ')</option>').join(\"\")\n    : '<option value=\"\">暂无看板</option>';\n  if (selectId && boards.some((b) => b.id === selectId)) currentBoardId = selectId;\n  else if (!currentBoardId || !boards.some((b) => b.id === currentBoardId)) currentBoardId = boards[0]?.id || null;\n  if (currentBoardId) sel.value = currentBoardId;\n  await loadSnapshot();\n}\n\nasync function loadSnapshot() {\n  if (!currentBoardId) {\n    currentSnap = null;\n    renderKanban();\n    renderMessages();\n    return;\n  }\n  currentSnap = await api(\"/api/boards/\" + encodeURIComponent(currentBoardId));\n  renderKanban();\n  renderMessages();\n  if (selectedTaskId && !editingNotes) renderDrawer();\n}\n\ndocument.getElementById(\"boardSelect\").addEventListener(\"change\", (e) => {\n  currentBoardId = e.target.value;\n  activeRole = \"all\";\n  closeDrawer();\n  loadSnapshot();\n});\n\ndocument.getElementById(\"searchInput\").addEventListener(\"input\", (e) => {\n  searchQuery = e.target.value || \"\";\n  renderKanban();\n});\n\ndocument.addEventListener(\"keydown\", (e) => {\n  if (e.key === \"Escape\" && selectedTaskId) closeDrawer();\n});\n\nfunction openNewBoard() { boardDlg.showModal(); }\nfunction openDispatchModal() {\n  if (!currentBoardId) { toast(\"请先创建一个看板\"); return; }\n  dispatchDlg.showModal();\n}\n\nasync function createBoard(e) {\n  e.preventDefault();\n  try {\n    const b = await api(\"/api/boards\", { method: \"POST\", body: JSON.stringify({ title: bTitle.value, goal: bGoal.value }) });\n    bTitle.value = \"\"; bGoal.value = \"\"; boardDlg.close();\n    await loadBoards(b.id);\n    toast(\"看板已创建: \" + b.id);\n  } catch (err) { toast(err.message); }\n}\n\nasync function dispatchTask(e) {\n  e.preventDefault();\n  try {\n    const res = await api(\"/api/boards/\" + encodeURIComponent(currentBoardId) + \"/dispatch\", {\n      method: \"POST\",\n      body: JSON.stringify({\n        title: tTitle.value,\n        role: tRole.value || \"lead\",\n        description: tDesc.value,\n        send_email: tSendMail.checked,\n      }),\n    });\n    tTitle.value = \"\"; tDesc.value = \"\"; dispatchDlg.close();\n    await loadBoards(currentBoardId);\n    toast(res.email_sent ? \"任务已创建并发送触发邮件拉起 Gemini Task！\" : \"任务已写入看板（未发邮件）\");\n  } catch (err) { toast(err.message); }\n}\n\nasync function sendHumanMsg(e) {\n  e.preventDefault();\n  if (!currentBoardId) return;\n  try {\n    await api(\"/api/boards/\" + encodeURIComponent(currentBoardId) + \"/messages\", {\n      method: \"POST\",\n      body: JSON.stringify({ from: \"@human\", to: msgTo.value || \"@all\", content: msgText.value }),\n    });\n    msgText.value = \"\";\n  } catch (err) { toast(err.message); }\n}\n\nfunction connectSse() {\n  const es = new EventSource(\"/api/events\");\n  es.onopen = () => { sseStatus.textContent = \"实时已连接\"; sseStatus.className = \"pill ok\"; };\n  es.onerror = () => { sseStatus.textContent = \"重连中...\"; sseStatus.className = \"pill warn\"; };\n  es.onmessage = () => loadBoards(currentBoardId);\n}\n\nsetMobileTab(\"board\");\nloadBoards();\nconnectSse();\n".replace("__SMTP_CONFIGURED__", smtpConfigured ? "true" : "false");
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Swarm Board · Mission Control</title>
<style>
  :root {
    --bg-app: #090b10;
    --bg-surface: #11141d;
    --bg-elevated: #171b26;
    --border-subtle: rgba(255, 255, 255, 0.08);
    --border-focus: #6366f1;
    --accent: #6366f1;
    --text-primary: #f3f4f6;
    --text-secondary: #9ca3af;
    --text-muted: #6b7280;
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
    background:
      radial-gradient(900px 420px at 18% -10%, rgba(99, 102, 241, 0.08), transparent 65%),
      var(--bg-app);
    color: var(--text-primary);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
  }

  /* Header */
  header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 18px;
    background: rgba(17, 20, 29, 0.88);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--border-subtle);
    flex-wrap: wrap;
    z-index: 20;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -0.01em;
    margin-right: 4px;
  }
  .brand-mark {
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background: linear-gradient(135deg, rgba(99, 102, 241, 0.28), rgba(99, 102, 241, 0.08));
    border: 1px solid rgba(99, 102, 241, 0.4);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
  }
  select, input, textarea, button {
    font-family: inherit;
    border-radius: 8px;
    border: 1px solid var(--border-subtle);
    background: var(--bg-app);
    color: var(--text-primary);
    padding: 6px 10px;
    font-size: 12.5px;
    outline: none;
    transition: border-color .15s, background .15s, color .15s, box-shadow .15s;
  }
  select:focus, input:focus, textarea:focus {
    border-color: var(--border-focus);
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.18);
  }
  #boardSelect { min-width: 190px; max-width: 280px; background: var(--bg-elevated); font-weight: 500; }
  button { cursor: pointer; font-weight: 500; display: inline-flex; align-items: center; justify-content: center; gap: 5px; }
  button.primary {
    background: var(--accent);
    border-color: rgba(255, 255, 255, 0.12);
    color: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.15);
  }
  button.primary:hover { background: #5558e6; }
  button.ghost { background: var(--bg-elevated); color: var(--text-secondary); }
  button.ghost:hover { color: var(--text-primary); border-color: rgba(255, 255, 255, 0.16); }
  button:disabled { opacity: 0.45; cursor: not-allowed; }
  .spacer { flex: 1; }
  .pill {
    font-size: 11px;
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    white-space: nowrap;
  }
  .pill.ok { background: rgba(16, 185, 129, 0.12); border-color: rgba(16, 185, 129, 0.28); color: #6ee7b7; }
  .pill.warn { background: rgba(245, 158, 11, 0.12); border-color: rgba(245, 158, 11, 0.28); color: #fcd34d; }

  /* Sub-bar: Search + Role Filters + Agents */
  .subbar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 18px;
    background: var(--bg-surface);
    border-bottom: 1px solid var(--border-subtle);
    flex-wrap: wrap;
    min-height: 44px;
  }
  .search-wrap { position: relative; width: 220px; flex-shrink: 0; }
  .search-wrap input {
    width: 100%;
    padding: 5px 10px 5px 28px;
    background: var(--bg-app);
    font-size: 12px;
  }
  .search-icon {
    position: absolute;
    left: 9px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--text-muted);
    font-size: 12px;
    pointer-events: none;
  }
  .filter-chips { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .chip {
    padding: 4px 9px;
    border-radius: 999px;
    background: transparent;
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    font-size: 11.5px;
  }
  .chip:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .chip.active {
    background: rgba(99, 102, 241, 0.16);
    border-color: rgba(99, 102, 241, 0.5);
    color: #c7d2fe;
  }
  .chip-n { color: var(--text-muted); font-size: 10.5px; margin-left: 2px; }
  .chip.active .chip-n { color: #a5b4fc; }
  .agents-strip { display: flex; align-items: center; gap: 6px; margin-left: auto; flex-wrap: wrap; }
  .agent-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 9px 3px 6px;
    border-radius: 999px;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    font-size: 11px;
    color: var(--text-secondary);
  }
  .agent-name { max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .agent-state { width: 6px; height: 6px; border-radius: 50%; background: var(--text-muted); }
  .agent-state.on { background: #10b981; box-shadow: 0 0 6px rgba(16, 185, 129, 0.7); }
  .avatar-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex-shrink: 0; }
  .avatar-dot.idle { background: var(--text-muted); opacity: 0.5; }
  .muted-hint { font-size: 11.5px; color: var(--text-muted); }

  /* Mobile Tabs */
  .mobile-tabs {
    display: none;
    background: var(--bg-surface);
    border-bottom: 1px solid var(--border-subtle);
    padding: 6px 14px;
    gap: 8px;
  }
  .mob-tab {
    flex: 1;
    padding: 7px 10px;
    border-radius: 8px;
    background: transparent;
    border: 1px solid transparent;
    color: var(--text-secondary);
    font-size: 12.5px;
  }
  .mob-tab.active {
    background: var(--bg-elevated);
    border-color: var(--border-subtle);
    color: var(--text-primary);
  }

  /* Main Workspace */
  main {
    flex: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 370px;
    min-height: 0;
  }
  .board-wrap {
    padding: 16px 18px;
    overflow: auto;
    display: grid;
    grid-template-columns: repeat(4, minmax(230px, 1fr));
    gap: 14px;
    align-content: start;
  }
  .empty-state {
    grid-column: 1 / -1;
    padding: 48px 20px;
    text-align: center;
    color: var(--text-secondary);
    font-size: 13.5px;
    background: var(--bg-surface);
    border: 1px dashed var(--border-subtle);
    border-radius: 12px;
  }

  /* Columns */
  .col {
    background: rgba(17, 20, 29, 0.72);
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    padding: 10px;
    min-height: 280px;
    display: flex;
    flex-direction: column;
  }
  .col-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 2px 4px 10px;
    margin-bottom: 4px;
  }
  .col-title {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 600;
    color: var(--text-secondary);
    letter-spacing: 0.01em;
  }
  .col-dot { width: 7px; height: 7px; border-radius: 50%; }
  .col-count {
    font-size: 11px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: var(--text-muted);
    background: var(--bg-elevated);
    padding: 1px 7px;
    border-radius: 999px;
    border: 1px solid var(--border-subtle);
  }
  .col-body { display: flex; flex-direction: column; gap: 8px; }
  .col-empty { font-size: 11.5px; color: var(--text-muted); text-align: center; padding: 20px 6px; }

  /* Compact Fixed-Height Kanban Card */
  .card {
    position: relative;
    height: 124px;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-left: 3px solid var(--status-color, var(--accent));
    border-radius: 10px;
    padding: 10px 11px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    cursor: pointer;
    overflow: hidden;
    transition: border-color .15s, background .15s, transform .12s, box-shadow .15s;
  }
  .card:hover {
    background: #1c2130;
    border-color: rgba(255, 255, 255, 0.16);
    border-left-color: var(--status-color, var(--accent));
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
  }
  .card.selected {
    border-color: var(--border-focus);
    border-left-color: var(--status-color, var(--accent));
    box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.35), 0 8px 24px rgba(0, 0, 0, 0.32);
  }
  .card-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  .tid {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-weight: 600;
    color: #a5b4fc;
  }
  .tid.lg { font-size: 12px; padding: 2px 7px; border-radius: 6px; background: rgba(99, 102, 241, 0.14); border: 1px solid rgba(99, 102, 241, 0.3); }
  .role-badge {
    font-size: 10.5px;
    padding: 1.5px 7px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    max-width: 130px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .card-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.3;
  }
  .card-summary {
    font-size: 11.5px;
    color: var(--text-secondary);
    line-height: 1.42;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    min-height: 2.84em;
  }
  .card-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    padding-top: 4px;
    border-top: 1px solid rgba(255, 255, 255, 0.04);
    font-size: 11px;
    color: var(--text-muted);
  }
  .assignee { display: inline-flex; align-items: center; gap: 5px; color: var(--text-secondary); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .assignee.unassigned { color: var(--text-muted); }
  .card-chips { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
  .mini-tag {
    font-size: 10px;
    padding: 1px 5px;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .mini-tag.art { color: #93c5fd; border-color: rgba(59, 130, 246, 0.25); background: rgba(59, 130, 246, 0.1); }
  .mini-tag.blk { color: #fca5a5; border-color: rgba(239, 68, 68, 0.3); background: rgba(239, 68, 68, 0.12); }

  /* Message Bus Sidebar */
  .sidebar {
    border-left: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .sidebar-head {
    margin: 0;
    padding: 11px 14px;
    font-size: 12.5px;
    font-weight: 600;
    border-bottom: 1px solid var(--border-subtle);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .msgs {
    flex: 1;
    overflow: auto;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .msg {
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    padding: 9px 11px;
    font-size: 12px;
  }
  .msg.compact { background: rgba(23, 27, 38, 0.7); }
  .mhead {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    color: var(--text-muted);
    margin-bottom: 6px;
  }
  .mfrom { display: inline-flex; align-items: center; gap: 5px; flex-wrap: wrap; }
  .mfrom strong { color: var(--text-primary); font-weight: 600; }
  .marrow { color: var(--text-muted); }
  .mto { color: #a5b4fc; }
  .mtime { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; flex-shrink: 0; }
  .msg-task {
    padding: 1px 6px;
    border-radius: 5px;
    font-size: 10px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    background: rgba(99, 102, 241, 0.14);
    border: 1px solid rgba(99, 102, 241, 0.3);
    color: #c7d2fe;
  }
  .msg-task:hover { background: rgba(99, 102, 241, 0.25); }
  .mbody { position: relative; word-break: break-word; color: var(--text-secondary); line-height: 1.55; }
  .mbody.collapsed {
    max-height: 9.4em;
    overflow: hidden;
  }
  .mbody.collapsed::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 36px;
    background: linear-gradient(transparent, var(--bg-elevated));
    pointer-events: none;
  }
  .msg-toggle {
    margin-top: 6px;
    padding: 2px 8px;
    font-size: 11px;
    background: transparent;
    border: 1px solid var(--border-subtle);
    color: #a5b4fc;
    border-radius: 6px;
  }
  .msg-toggle:hover { background: rgba(99, 102, 241, 0.12); border-color: rgba(99, 102, 241, 0.35); }
  .composer {
    padding: 10px 12px;
    border-top: 1px solid var(--border-subtle);
    background: rgba(9, 11, 16, 0.4);
  }
  .row { display: flex; gap: 6px; align-items: center; }

  /* Markdown Content */
  .md-content { font-size: 12.5px; line-height: 1.6; color: var(--text-secondary); }
  .md-content .md-p { margin: 0 0 7px; }
  .md-content .md-p:last-child { margin-bottom: 0; }
  .md-content strong { color: var(--text-primary); font-weight: 600; }
  .md-content .md-h { margin: 10px 0 6px; color: var(--text-primary); font-weight: 600; line-height: 1.35; }
  .md-content .md-h1 { font-size: 15px; }
  .md-content .md-h2 { font-size: 14px; }
  .md-content .md-h3, .md-content .md-h4 { font-size: 13px; }
  .md-content .md-list { margin: 4px 0 8px; padding-left: 18px; }
  .md-content .md-list li { margin-bottom: 3px; }
  .md-content .md-code {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11.5px;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid var(--border-subtle);
    padding: 1px 5px;
    border-radius: 5px;
    color: #e2e8f0;
  }
  .md-content .md-pre {
    position: relative;
    margin: 8px 0;
    padding: 10px 12px;
    background: var(--bg-app);
    border: 1px solid var(--border-subtle);
    border-radius: 8px;
    overflow-x: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11.5px;
    line-height: 1.5;
    color: #e5e7eb;
  }
  .md-content .md-lang {
    position: absolute;
    top: 5px;
    right: 8px;
    font-size: 10px;
    color: var(--text-muted);
    text-transform: uppercase;
  }
  .md-content .md-link { color: #818cf8; text-decoration: none; border-bottom: 1px solid rgba(129, 140, 248, 0.3); }
  .md-content .md-link:hover { color: #a5b4fc; border-bottom-color: #a5b4fc; }

  /* Right Detail Drawer */
  .drawer-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    backdrop-filter: blur(3px);
    -webkit-backdrop-filter: blur(3px);
    opacity: 0;
    pointer-events: none;
    transition: opacity .2s ease;
    z-index: 40;
  }
  .drawer-backdrop.open { opacity: 1; pointer-events: auto; }
  .drawer {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(560px, 100vw);
    background: var(--bg-surface);
    border-left: 1px solid var(--border-subtle);
    box-shadow: -20px 0 60px rgba(0, 0, 0, 0.6);
    transform: translateX(100%);
    transition: transform .22s cubic-bezier(0.16, 1, 0.3, 1);
    display: flex;
    flex-direction: column;
    z-index: 50;
  }
  .drawer.open { transform: translateX(0); }
  .drawer-head {
    padding: 18px 20px 14px;
    border-bottom: 1px solid var(--border-subtle);
    background: rgba(23, 27, 38, 0.5);
  }
  .drawer-head-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px; }
  .drawer-badges { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .status-pill {
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--status-color, var(--accent));
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.04);
  }
  .icon-btn {
    width: 28px;
    height: 28px;
    padding: 0;
    border-radius: 8px;
    background: var(--bg-elevated);
    color: var(--text-secondary);
  }
  .icon-btn:hover { color: var(--text-primary); border-color: rgba(255, 255, 255, 0.16); }
  .drawer-title { margin: 0 0 8px; font-size: 16.5px; font-weight: 600; line-height: 1.35; letter-spacing: -0.01em; }
  .drawer-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 12px; color: var(--text-secondary); }
  .meta-sep { color: var(--text-muted); }
  .drawer-body { flex: 1; overflow: auto; padding: 18px 20px 28px; display: flex; flex-direction: column; gap: 18px; }
  .drawer-section { display: flex; flex-direction: column; gap: 8px; }
  .sec-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11.5px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--text-muted);
  }
  .drawer-box {
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    padding: 12px 14px;
  }
  .drawer-empty {
    font-size: 12px;
    color: var(--text-muted);
    padding: 10px 12px;
    border: 1px dashed var(--border-subtle);
    border-radius: 8px;
  }
  .status-bar-group { display: flex; gap: 6px; flex-wrap: wrap; }
  .st-btn {
    flex: 1;
    min-width: 82px;
    padding: 6px 8px;
    font-size: 11.5px;
    background: var(--bg-elevated);
    color: var(--text-secondary);
  }
  .st-btn:hover { color: var(--text-primary); border-color: rgba(255, 255, 255, 0.18); }
  .st-btn.active {
    background: rgba(99, 102, 241, 0.16);
    border-color: var(--status-color, var(--accent));
    color: var(--text-primary);
    font-weight: 600;
  }
  .btn-dispatch {
    padding: 4px 10px;
    font-size: 11.5px;
    background: rgba(99, 102, 241, 0.15);
    border-color: rgba(99, 102, 241, 0.4);
    color: #c7d2fe;
  }
  .btn-dispatch:hover:not(:disabled) { background: var(--accent); color: #fff; }
  .notes-textarea { width: 100%; resize: vertical; background: var(--bg-app); line-height: 1.5; }
  .artifact-list { display: flex; flex-direction: column; gap: 6px; }
  .artifact-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 10px;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: 8px;
  }
  .artifact-text {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11.5px;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .artifact-actions { display: flex; gap: 6px; flex-shrink: 0; }
  .mini-btn {
    padding: 3px 8px;
    font-size: 11px;
    border-radius: 6px;
    background: var(--bg-app);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    text-decoration: none;
  }
  .mini-btn:hover { color: var(--text-primary); border-color: rgba(255, 255, 255, 0.18); }
  .mini-btn.link { color: #a5b4fc; border-color: rgba(99, 102, 241, 0.35); }
  .rel-msgs { display: flex; flex-direction: column; gap: 8px; }

  /* Dialogs */
  dialog {
    background: rgba(17, 20, 29, 0.96);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    color: var(--text-primary);
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    padding: 20px;
    width: min(480px, 92vw);
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
  }
  dialog::backdrop { background: rgba(0, 0, 0, 0.65); backdrop-filter: blur(3px); }
  dialog h3 { margin: 0 0 14px; font-size: 15.5px; font-weight: 600; }
  .field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 12px; }
  .field label { font-size: 12px; color: var(--text-secondary); }
  .field input[type="checkbox"] { width: auto; margin-right: 6px; }

  /* Toast */
  .toast {
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translate(-50%, 12px);
    background: var(--bg-elevated);
    border: 1px solid rgba(99, 102, 241, 0.4);
    color: var(--text-primary);
    padding: 8px 16px;
    border-radius: 10px;
    font-size: 12.5px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    opacity: 0;
    pointer-events: none;
    transition: opacity .18s, transform .18s;
    z-index: 80;
  }
  .toast.show { opacity: 1; transform: translate(-50%, 0); }

  /* Responsive */
  @media (max-width: 1220px) {
    .board-wrap { grid-template-columns: repeat(2, minmax(220px, 1fr)); }
  }
  @media (max-width: 960px) {
    .mobile-tabs { display: flex; }
    main { grid-template-columns: 1fr; }
    body[data-mobile-tab="board"] .sidebar { display: none; }
    body[data-mobile-tab="messages"] .board-wrap { display: none; }
    .board-wrap { grid-template-columns: 1fr; }
    .sidebar { border-left: 0; }
    .agents-strip { margin-left: 0; }
  }
</style>
</head>
<body data-mobile-tab="board">
<header>
  <div class="brand"><span class="brand-mark">🐝</span><span>Swarm Board</span></div>
  <select id="boardSelect" aria-label="选择看板"></select>
  <button class="ghost" onclick="openNewBoard()">+ 看板</button>
  <button class="primary" onclick="openDispatchModal()">🚀 派发 Task</button>
  <span class="spacer"></span>
  <span class="pill ${smtpConfigured ? "ok" : "warn"}">${smtpConfigured ? "SMTP 就绪" : "SMTP 未配置"}</span>
  <span class="pill" id="sseStatus">连接中...</span>
</header>

<div class="subbar">
  <div class="search-wrap">
    <span class="search-icon">⌕</span>
    <input id="searchInput" type="search" placeholder="搜索 ID、标题、角色、负责人...">
  </div>
  <div class="filter-chips" id="roleFilters"></div>
  <div class="agents-strip" id="agentsStrip"></div>
</div>

<div class="mobile-tabs">
  <button type="button" class="mob-tab active" data-tab="board" onclick="setMobileTab('board')">任务看板</button>
  <button type="button" class="mob-tab" data-tab="messages" onclick="setMobileTab('messages')">消息总线 (<span id="mobMsgCount">0</span>)</button>
</div>

<main>
  <section class="board-wrap" id="kanban"></section>
  <aside class="sidebar">
    <div class="sidebar-head">
      <span>消息总线</span>
      <span class="pill" id="agentCount">0 Agents</span>
    </div>
    <div class="msgs" id="msgList"></div>
    <form class="composer" onsubmit="sendHumanMsg(event)">
      <div class="row">
        <input id="msgTo" value="@all" style="width:96px" placeholder="@all / agent">
        <input id="msgText" style="flex:1" placeholder="插话或给 Agent 留言..." required>
        <button class="primary" type="submit">发送</button>
      </div>
    </form>
  </aside>
</main>

<div class="drawer-backdrop" id="drawerBackdrop" onclick="closeDrawer()"></div>
<aside class="drawer" id="drawer" aria-label="任务详情">
  <div class="drawer-head" id="drawerHead"></div>
  <div class="drawer-body" id="drawerBody"></div>
</aside>

<dialog id="boardDlg">
  <h3>新建 Swarm 看板</h3>
  <form onsubmit="createBoard(event)">
    <div class="field"><label>看板标题</label><input id="bTitle" required placeholder="例如：Swarm Board 前端重构"></div>
    <div class="field"><label>总目标与验收标准</label><textarea id="bGoal" rows="3" placeholder="描述需求、仓库路径、测试要求..."></textarea></div>
    <div class="row" style="justify-content:flex-end">
      <button type="button" class="ghost" onclick="boardDlg.close()">取消</button>
      <button type="submit" class="primary">创建看板</button>
    </div>
  </form>
</dialog>

<dialog id="dispatchDlg">
  <h3>🚀 派发原生 Gemini Task 会话</h3>
  <form onsubmit="dispatchTask(event)">
    <div class="field"><label>任务标题</label><input id="tTitle" required placeholder="例如：实现登录页并联调接口"></div>
    <div class="field"><label>角色标签</label><input id="tRole" value="lead" placeholder="lead / backend / frontend / reviewer"></div>
    <div class="field"><label>详细指令（支持 Markdown，会写入看板并随触发邮件发给 Gemini）</label><textarea id="tDesc" rows="5" required placeholder="说明要干什么、涉及哪个节点、验收标准..."></textarea></div>
    <div class="field"><label><input type="checkbox" id="tSendMail" ${smtpConfigured ? "checked" : ""}> 同时发送触发邮件拉起新 Gemini Task 会话</label></div>
    <div class="row" style="justify-content:flex-end">
      <button type="button" class="ghost" onclick="dispatchDlg.close()">取消</button>
      <button type="submit" class="primary">创建并派发</button>
    </div>
  </form>
</dialog>

<div class="toast" id="toast"></div>

<script>${script}</script>
</body>
</html>`;
}

export function renderLoginHtml(err = "") {
  const safeErr = String(err || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign In · Swarm Board</title>
<style>
  :root {
    --bg-app: #090b10;
    --bg-surface: #11141d;
    --bg-elevated: #171b26;
    --border-subtle: rgba(255, 255, 255, 0.08);
    --border-focus: #6366f1;
    --accent: #6366f1;
    --text-primary: #f3f4f6;
    --text-secondary: #9ca3af;
    --text-muted: #6b7280;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
    color: var(--text-primary);
    background:
      radial-gradient(640px 360px at 50% 0%, rgba(99, 102, 241, 0.14), transparent 70%),
      radial-gradient(480px 320px at 80% 100%, rgba(16, 185, 129, 0.06), transparent 70%),
      var(--bg-app);
  }
  .card {
    width: 100%;
    max-width: 380px;
    background: rgba(17, 20, 29, 0.82);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border: 1px solid var(--border-subtle);
    border-radius: 16px;
    padding: 28px;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.05);
  }
  .brand { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; }
  .brand-mark {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: linear-gradient(135deg, rgba(99, 102, 241, 0.28), rgba(99, 102, 241, 0.08));
    border: 1px solid rgba(99, 102, 241, 0.4);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
  }
  .brand-title { font-size: 15px; font-weight: 600; letter-spacing: -0.01em; }
  .brand-sub { font-size: 12px; color: var(--text-muted); }
  h1 { margin: 0 0 6px; font-size: 18px; font-weight: 600; letter-spacing: -0.02em; }
  .lead { margin: 0 0 18px; font-size: 13px; color: var(--text-secondary); line-height: 1.5; }
  label { display: block; font-size: 12px; font-weight: 500; color: var(--text-secondary); margin-bottom: 6px; }
  input[type=password] {
    width: 100%;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--border-subtle);
    background: var(--bg-app);
    color: var(--text-primary);
    font-size: 14px;
    outline: none;
    transition: border-color .15s, box-shadow .15s;
  }
  input[type=password]:focus {
    border-color: var(--border-focus);
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.2);
  }
  .err {
    margin-top: 10px;
    padding: 9px 12px;
    border-radius: 8px;
    background: rgba(239, 68, 68, 0.12);
    border: 1px solid rgba(239, 68, 68, 0.3);
    color: #fca5a5;
    font-size: 12px;
  }
  button {
    width: 100%;
    margin-top: 16px;
    padding: 10px 14px;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: var(--accent);
    color: #fff;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.15);
    transition: background .15s, transform .05s;
  }
  button:hover { background: #5558e6; }
  button:active { transform: translateY(1px); }
</style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <div class="brand-mark">🐝</div>
      <div>
        <div class="brand-title">Swarm Board</div>
        <div class="brand-sub">Mission Control · Multi-Agent</div>
      </div>
    </div>
    <h1>登录协作看板</h1>
    <p class="lead">输入面板密码（同 OAuth 审批密码）以查看任务看板与实时消息总线。</p>
    <form method="POST" action="/login">
      <label for="password">面板密码</label>
      <input id="password" type="password" name="password" placeholder="输入面板密码" autocomplete="current-password" required autofocus>
      ${safeErr ? `<div class="err">${safeErr}</div>` : ""}
      <button type="submit">进入 Swarm Board</button>
    </form>
  </div>
</body>
</html>`;
}
