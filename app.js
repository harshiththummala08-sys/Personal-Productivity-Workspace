const $ = (id) => document.getElementById(id);
const todayISO = new Date().toISOString().slice(0, 10);
const priorityRank = { High: 0, Medium: 1, Low: 2 };
const statuses = [
  ["todo", "To do"],
  ["doing", "Doing"],
  ["done", "Done"]
];

const seed = {
  projects: ["Coursework", "Portfolio", "Health"],
  tasks: [
    { id: crypto.randomUUID(), title: "Finish productivity dashboard", project: "Coursework", priority: "High", due: todayISO, status: "doing" },
    { id: crypto.randomUUID(), title: "Review project notes", project: "Portfolio", priority: "Medium", due: offsetDate(2), status: "todo" },
    { id: crypto.randomUUID(), title: "Plan weekly goals", project: "Health", priority: "Low", due: offsetDate(5), status: "done" }
  ],
  goals: [
    { id: crypto.randomUUID(), name: "Complete focused sessions", target: 12, current: 5 },
    { id: crypto.randomUUID(), name: "Submit polished frontend", target: 1, current: 0 }
  ]
};
let data = JSON.parse(localStorage.getItem("workspaceData") || "null") || seed;
let timerSeconds = 25 * 60;
let timerHandle = null;

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function save() {
  localStorage.setItem("workspaceData", JSON.stringify(data));
}

function render() {
  renderProjects();
  renderStats();
  renderTasks();
  renderKanban();
  renderGoals();
  renderCalendar();
  renderChart();
}

function renderProjects() {
  $("taskProject").innerHTML = data.projects.map(p => `<option>${p}</option>`).join("");
  $("projectList").innerHTML = data.projects.map(project => {
    const count = data.tasks.filter(t => t.project === project).length;
    return `<div class="task"><span class="pill">${count}</span><div><strong>${project}</strong><div class="meta">Active workspace lane</div></div></div>`;
  }).join("");
}

function filteredTasks() {
  const query = $("search").value.toLowerCase();
  const status = $("filterStatus").value;
  const sort = $("sortBy").value;
  return [...data.tasks]
    .filter(t => t.title.toLowerCase().includes(query) || t.project.toLowerCase().includes(query))
    .filter(t => status === "all" || t.status === status)
    .sort((a, b) => {
      if (sort === "priority") return priorityRank[a.priority] - priorityRank[b.priority];
      if (sort === "project") return a.project.localeCompare(b.project);
      return (a.due || "9999").localeCompare(b.due || "9999");
    });
}

function renderTasks() {
  $("taskList").innerHTML = filteredTasks().map(taskTemplate).join("") || `<p class="muted">No tasks match the current filters.</p>`;
}

function taskTemplate(t) {
  return `<article class="task ${t.status === "done" ? "done" : ""}">
    <input type="checkbox" ${t.status === "done" ? "checked" : ""} onchange="setStatus('${t.id}', this.checked ? 'done' : 'todo')">
    <div>
      <strong class="task-title">${escapeHTML(t.title)}</strong>
      <div class="meta">${t.project} · due ${t.due || "unscheduled"}</div>
    </div>
    <span class="${t.priority.toLowerCase()}">${t.priority}</span>
    <button onclick="removeTask('${t.id}')" aria-label="Delete task">Delete</button>
  </article>`;
}

function renderStats() {
  const done = data.tasks.filter(t => t.status === "done").length;
  const soon = data.tasks.filter(t => t.status !== "done" && t.due && (new Date(t.due) - new Date(todayISO)) / 86400000 <= 3).length;
  const score = data.tasks.length ? Math.round((done / data.tasks.length) * 100) : 0;
  $("totalTasks").textContent = data.tasks.length;
  $("doneTasks").textContent = done;
  $("dueSoon").textContent = soon;
  $("focusScore").textContent = `${score}%`;
}

function renderKanban() {
  $("kanban").innerHTML = statuses.map(([key, label]) => `
    <section class="kanban-col" data-status="${key}" ondragover="event.preventDefault()" ondrop="dropTask(event, '${key}')">
      <h3>${label}</h3>
      ${data.tasks.filter(t => t.status === key).map(t => `
        <article class="kanban-card" draggable="true" ondragstart="event.dataTransfer.setData('text/plain','${t.id}')">
          <strong>${escapeHTML(t.title)}</strong>
          <div class="meta">${t.project} · ${t.priority}</div>
        </article>`).join("")}
    </section>`).join("");
}

function renderGoals() {
  $("goalList").innerHTML = data.goals.map(g => {
    const pct = Math.min(100, Math.round((g.current / g.target) * 100));
    return `<article class="goal">
      <strong>${escapeHTML(g.name)}</strong>
      <div class="bar"><span style="width:${pct}%"></span></div>
      <div class="topbar"><span class="meta">${g.current}/${g.target} complete</span><button onclick="advanceGoal('${g.id}')">+ Progress</button></div>
    </article>`;
  }).join("");
}

function renderCalendar() {
  const base = new Date();
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const due = data.tasks.filter(t => t.due === iso);
    return `<div class="day"><strong>${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</strong>${due.map(t => `<span class="dot" title="${escapeHTML(t.title)}"></span>`).join("")}</div>`;
  });
  $("calendarGrid").innerHTML = days.join("");
}

function renderChart() {
  const c = $("chart"), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  const buckets = statuses.map(([key, label]) => ({ label, value: data.tasks.filter(t => t.status === key).length }));
  const max = Math.max(1, ...buckets.map(b => b.value));
  ctx.font = "16px system-ui";
  ctx.fillStyle = "#1d2522";
  buckets.forEach((b, i) => {
    const x = 70 + i * 190;
    const h = (b.value / max) * 190;
    ctx.fillStyle = ["#5b67a6", "#b45731", "#2f7d6d"][i];
    ctx.fillRect(x, 240 - h, 95, h);
    ctx.fillStyle = "#1d2522";
    ctx.fillText(b.label, x, 270);
    ctx.fillText(String(b.value), x + 36, 225 - h);
  });
}

function setStatus(id, status) {
  data.tasks = data.tasks.map(t => t.id === id ? { ...t, status } : t);
  save(); render();
}
function dropTask(event, status) {
  setStatus(event.dataTransfer.getData("text/plain"), status);
}
function removeTask(id) {
  data.tasks = data.tasks.filter(t => t.id !== id);
  save(); render();
}
function advanceGoal(id) {
  data.goals = data.goals.map(g => g.id === id ? { ...g, current: Math.min(g.target, g.current + 1) } : g);
  save(); render();
}
function escapeHTML(text) {
  return text.replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m]));
}

$("taskForm").addEventListener("submit", (e) => {
  e.preventDefault();
  data.tasks.unshift({ id: crypto.randomUUID(), title: $("taskTitle").value, project: $("taskProject").value, priority: $("taskPriority").value, due: $("taskDue").value, status: "todo" });
  e.target.reset();
  save(); render();
});
$("projectForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("projectName").value.trim();
  if (name && !data.projects.includes(name)) data.projects.push(name);
  e.target.reset();
  save(); render();
});
$("goalForm").addEventListener("submit", (e) => {
  e.preventDefault();
  data.goals.push({ id: crypto.randomUUID(), name: $("goalName").value, target: Number($("goalTarget").value || 1), current: 0 });
  e.target.reset();
  save(); render();
});
["search", "filterStatus", "sortBy"].forEach(id => $(id).addEventListener("input", renderTasks));
$("quickAdd").addEventListener("click", () => $("taskTitle").focus());
$("startTimer").addEventListener("click", () => {
  if (timerHandle) return;
  timerHandle = setInterval(() => {
    timerSeconds = Math.max(0, timerSeconds - 1);
    updateTimer();
    if (!timerSeconds) clearInterval(timerHandle);
  }, 1000);
});
$("resetTimer").addEventListener("click", () => {
  clearInterval(timerHandle);
  timerHandle = null;
  timerSeconds = 25 * 60;
  updateTimer();
});
function updateTimer() {
  const m = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const s = String(timerSeconds % 60).padStart(2, "0");
  $("timer").textContent = `${m}:${s}`;
}
render();
