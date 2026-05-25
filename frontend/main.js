const messagesEl = document.getElementById("messages");
const form = document.getElementById("form");
const input = document.getElementById("input");
const fileInput = document.getElementById("file");
const fileList = document.getElementById("file-list");
const themeToggle = document.getElementById("theme-toggle");
const clearBtn = document.getElementById("clear-btn");

let history = [];
const STORAGE_KEY = "doc-summarizer-history";
const THEME_KEY = "doc-summarizer-theme";

// Configure markdown to convert single newlines into <br>
marked.setOptions({ breaks: true });

// ===== Theme handling =====
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
}
applyTheme(localStorage.getItem(THEME_KEY) || "light");

themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

// ===== Multiple file handling =====
fileInput.addEventListener("change", () => {
  fileList.innerHTML = "";
  Array.from(fileInput.files).forEach(f => {
    const chip = document.createElement("div");
    chip.className = "file-chip";
    chip.textContent = "📎 " + f.name;
    fileList.appendChild(chip);
  });
});

// ===== Suggestion buttons =====
function bindSuggestions() {
  document.querySelectorAll(".suggestion").forEach(btn => {
    btn.addEventListener("click", () => {
      input.value = btn.dataset.text;
      input.focus();
    });
  });
}
bindSuggestions();

// ===== Welcome handling =====
function clearWelcome() {
  const welcome = document.getElementById("welcome");
  if (welcome) welcome.remove();
}

function showWelcome() {
  messagesEl.innerHTML = `
    <div class="welcome" id="welcome">
      <div class="welcome-icon">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#EC4899" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="9" y1="15" x2="15" y2="15"/>
          <line x1="9" y1="11" x2="15" y2="11"/>
        </svg>
      </div>
      <h2>Hey there! ✨</h2>
      <p>Drop documents and let's chat about them!</p>
      <div class="suggestions">
        <button class="suggestion" data-text="Summarize the main points">📝 Summarize main points</button>
        <button class="suggestion" data-text="What are the key takeaways?">💡 Key takeaways</button>
        <button class="suggestion" data-text="Explain this in simple terms">🎯 Explain simply</button>
      </div>
    </div>
  `;
  bindSuggestions();
}

// ===== Message rendering =====
function addMessage(role, text) {
  clearWelcome();
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  if (role === "bot") {
    div.innerHTML = marked.parse(text);
  } else {
    div.textContent = text;
  }
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return div;
}

function addTypingIndicator() {
  clearWelcome();
  const div = document.createElement("div");
  div.className = "msg bot";
  div.innerHTML = '<div class="typing"><span></span><span></span><span></span></div>';
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return div;
}

// ===== History save/load =====
function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    console.warn("History too large to save");
  }
}

function loadHistory() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return;
  try {
    history = JSON.parse(saved);
    if (!history.length) return;
    clearWelcome();
    history.forEach(m => {
      const role = m.role === "assistant" ? "bot" : "user";
      let displayText = m.content;
      // Strip file content from displayed user messages
      if (role === "user" && displayText.includes("User question:")) {
        displayText = displayText.split("User question:").pop().trim();
      }
      addMessage(role, displayText);
    });
  } catch {
    history = [];
  }
}
loadHistory();

// ===== Clear chat =====
clearBtn.addEventListener("click", () => {
  if (!history.length && document.getElementById("welcome")) return;
  if (!confirm("Clear all messages?")) return;
  history = [];
  localStorage.removeItem(STORAGE_KEY);
  showWelcome();
});

// ===== Submit =====
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = input.value.trim();
  if (!msg) return;

  addMessage("user", msg);
  input.value = "";

  const typingDiv = addTypingIndicator();

  const formData = new FormData();
  formData.append("message", msg);
  formData.append("history", JSON.stringify(history));
  Array.from(fileInput.files).forEach(f => formData.append("files", f));

  try {
    const res = await fetch("http://localhost:8000/api/chat", {
      method: "POST",
      body: formData,
    });

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let fullText = "";
    let botDiv = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      for (const line of chunk.split("\n")) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6);
          if (data === "[DONE]") break;
          try {
            const { text } = JSON.parse(data);
            if (!botDiv) {
              typingDiv.remove();
              botDiv = document.createElement("div");
              botDiv.className = "msg bot";
              messagesEl.appendChild(botDiv);
            }
            fullText += text;
            botDiv.innerHTML = marked.parse(fullText);
            messagesEl.scrollTop = messagesEl.scrollHeight;
          } catch {}
        }
      }
    }

    history.push({ role: "user", content: msg });
    history.push({ role: "assistant", content: fullText });
    saveHistory();
  } catch (err) {
    typingDiv.remove();
    addMessage("bot", "**Oops!** Something went wrong. Please check that the server is running.");
  }

  fileInput.value = "";
  fileList.innerHTML = "";
});