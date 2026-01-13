const API_BASE = "http://localhost:8000/api/chat";

// State
let currentSessionId = null;
let isGenerating = false;

// DOM Elements
const sessionListEl = document.getElementById("session-list");
const messageContainerEl = document.getElementById("message-container");
const messageInputEl = document.getElementById("message-input");
const sendBtnEl = document.getElementById("send-btn");
const newChatBtnEl = document.getElementById("new-chat-btn");
const deleteSessionBtnEl = document.getElementById("delete-session-btn");
const currentSessionTitleEl = document.getElementById("current-session-title");

// ==========================================
// Initialization
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  loadSessions();
  setupEventListeners();
});

function setupEventListeners() {
  // 新建会话
  newChatBtnEl.addEventListener("click", createNewSession);

  // 删除会话
  deleteSessionBtnEl.addEventListener("click", deleteCurrentSession);

  // 发送消息
  sendBtnEl.addEventListener("click", handleSendMessage);

  // 输入框回车发送 (Shift+Enter 换行)
  messageInputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  });

  // 输入框自动高度
  messageInputEl.addEventListener("input", function () {
    this.style.height = "auto";
    this.style.height = this.scrollHeight + "px";
    if (this.value === "") this.style.height = "auto";
    updateSendButtonState();
  });
}

function updateSendButtonState() {
  sendBtnEl.disabled = messageInputEl.value.trim() === "" || isGenerating;
}

// ==========================================
// Session Management
// ==========================================

async function loadSessions() {
  try {
    const res = await fetch(`${API_BASE}/sessions`);
    const sessions = await res.json();
    renderSessionList(sessions);

    // 如果没有当前会话但有列表，默认选中第一个（可选）
    // if (!currentSessionId && sessions.length > 0) {
    //     selectSession(sessions[0].id);
    // }
  } catch (err) {
    console.error("加载会话失败:", err);
  }
}

function renderSessionList(sessions) {
  sessionListEl.innerHTML = "";
  sessions.forEach((session) => {
    const div = document.createElement("div");
    div.className = `session-item ${session.id === currentSessionId ? "active" : ""}`;
    div.textContent = session.title || "新对话";
    div.onclick = () => selectSession(session.id);
    sessionListEl.appendChild(div);
  });
}

async function createNewSession() {
  try {
    const res = await fetch(`${API_BASE}/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "新对话" }),
    });
    const session = await res.json();
    currentSessionId = session.id;

    // 刷新列表并选中
    await loadSessions();
    selectSession(session.id);
  } catch (err) {
    console.error("创建会话失败:", err);
  }
}

async function selectSession(sessionId) {
  if (isGenerating) return; // 生成中禁止切换

  currentSessionId = sessionId;
  deleteSessionBtnEl.style.display = "block";

  // 更新UI高亮
  const items = sessionListEl.querySelectorAll(".session-item");
  items.forEach((item) => item.classList.remove("active"));
  // 这里简单重新加载列表来更新高亮，或者手动查找DOM更新
  loadSessions();

  // 加载历史消息
  loadMessages(sessionId);
}

async function deleteCurrentSession() {
  if (!currentSessionId || !confirm("确定要删除这个会话吗？")) return;

  try {
    await fetch(`${API_BASE}/sessions/${currentSessionId}`, {
      method: "DELETE",
    });
    currentSessionId = null;
    deleteSessionBtnEl.style.display = "none";
    currentSessionTitleEl.textContent = "请选择或新建一个会话";
    messageContainerEl.innerHTML = `
            <div class="empty-state">
                <p>会话已删除</p>
            </div>`;
    loadSessions();
  } catch (err) {
    console.error("删除会话失败:", err);
  }
}

// ==========================================
// Message Handling
// ==========================================

async function loadMessages(sessionId) {
  messageContainerEl.innerHTML = ""; // 清空
  try {
    // 获取会话详情以更新标题
    const sessionRes = await fetch(`${API_BASE}/sessions/${sessionId}`);
    const session = await sessionRes.json();
    currentSessionTitleEl.textContent = session.title || "新对话";

    // 渲染消息
    if (session.messages && session.messages.length > 0) {
      session.messages.forEach((msg) => {
        appendMessage(msg.role, msg.content, msg.tool_calls);
      });
    } else {
      messageContainerEl.innerHTML = `
                <div class="empty-state">
                    <p>开始一个新的研究话题...</p>
                </div>`;
    }
    scrollToBottom();
  } catch (err) {
    console.error("加载消息失败:", err);
  }
}

async function handleSendMessage() {
  const content = messageInputEl.value.trim();
  if (!content || !currentSessionId || isGenerating) return;

  // UI Reset
  messageInputEl.value = "";
  messageInputEl.style.height = "auto";
  updateSendButtonState();

  // 1. 如果是空状态，先清空提示
  if (messageContainerEl.querySelector(".empty-state")) {
    messageContainerEl.innerHTML = "";
  }

  // 2. 显示用户消息
  appendMessage("user", content);
  scrollToBottom();

  // 3. 创建 Assistant 消息占位符
  const assistantBubble = appendMessage("assistant", ""); // 内容为空，稍后流式填充
  const contentEl = assistantBubble.querySelector(".message-content");

  // 4. 发起流式请求
  isGenerating = true;
  sendBtnEl.disabled = true;

  try {
    await streamMessage(
      currentSessionId,
      content,
      (chunk, isFinal, toolCalls) => {
        if (toolCalls && toolCalls.length > 0) {
          // 如果有工具调用，显示在上方
          const toolsInfo = toolCalls
            .map((t) => `调用工具: ${t.name}`)
            .join("<br>");
          // 检查是否已经插入过工具提示，避免重复
          if (!assistantBubble.querySelector(".tool-usage")) {
            const toolDiv = document.createElement("div");
            toolDiv.className = "tool-usage";
            toolDiv.innerHTML = toolsInfo;
            assistantBubble.insertBefore(toolDiv, contentEl);
          }
        }

        if (chunk) {
          // 简单的追加文本，实际项目中可以使用 markdown 解析库 (如 marked.js)
          // 这里做一个简单的换行处理
          const formattedChunk = chunk.replace(/\n/g, "<br>");
          contentEl.innerHTML += formattedChunk;
          scrollToBottom();
        }
      },
    );

    // 消息发送完毕，刷新一下会话列表（标题可能更新了，如果有标题生成逻辑的话）
    // loadSessions();
  } catch (err) {
    contentEl.innerHTML += `<br><span style="color:red">[出错: ${err.message}]</span>`;
  } finally {
    isGenerating = false;
    updateSendButtonState();
  }
}

// fetch处理前后端流式消息
async function streamMessage(sessionId, message, onChunk) {
  const response = await fetch(`${API_BASE}/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: sessionId,
      message: message,
      stream: true,
    }),
  });

  if (!response.ok) throw new Error(response.statusText);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n\n"); // SSE 消息以双换行分隔
    buffer = lines.pop(); // 保留最后一个不完整的块

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ")) continue;

      const dataStr = trimmed.slice(6); // 去掉 'data: '
      if (dataStr === "[DONE]") return; // 结束标记

      try {
        const data = JSON.parse(dataStr);
        // 回调处理数据
        onChunk(data.content, data.is_final, data.tool_calls);
      } catch (e) {
        console.error("解析 SSE JSON 失败", e);
      }
    }
  }
}

// ==========================================
// UI Helpers
// ==========================================

function appendMessage(role, content, toolCalls = null) {
  const msgDiv = document.createElement("div");
  msgDiv.className = `message ${role}`;

  let toolsHtml = "";
  if (toolCalls) {
    // 如果是历史消息加载进来的 tool_calls，可能是字符串也可能是对象，需解析
    let tools = toolCalls;
    if (typeof toolCalls === "string") {
      try {
        tools = JSON.parse(toolCalls);
      } catch (e) {}
    }

    if (Array.isArray(tools)) {
      const names = tools.map((t) => t.name).join(", ");
      toolsHtml = `<div class="tool-usage"> 已调用: ${names}</div>`;
    }
  }

  // 简单文本处理，将换行符转换为 <br>
  const displayContent = (content || "").replace(/\n/g, "<br>");

  msgDiv.innerHTML = `
        <div class="message-bubble">
            ${toolsHtml}
            <div class="message-content">${displayContent}</div>
        </div>
    `;

  messageContainerEl.appendChild(msgDiv);
  return msgDiv; // 返回 DOM 元素以便后续流式更新
}

function scrollToBottom() {
  messageContainerEl.scrollTop = messageContainerEl.scrollHeight;
}
