"use strict";

import { Calendar } from "@fullcalendar/core";
import dayGridPlugin from "@fullcalendar/daygrid";
import listPlugin from "@fullcalendar/list";
import { addDays as addCalendarDays, addMonths, differenceInCalendarDays, getDaysInMonth } from "date-fns";

const STORAGE_KEY = "camelot-hub-prototype-v1";
const departments = ["Management", "Kitchen", "Servers", "Bartenders", "Bussers", "Food runners", "Inn", "All staff"];
const eventTypes = ["Holiday & memo", "Menu planning", "Menu approval", "Menu release", "Staffing & hiring", "Maintenance", "Reminder"];
const frequencies = ["None", "Weekly", "Monthly", "Quarterly", "Yearly"];
const today = () => dateString(new Date());
function dateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}
function addDays(value, days) {
  return dateString(addCalendarDays(parseDate(value), days));
}
function nextDate(value, frequency, anchorDay = parseDate(value).getDate()) {
  if (frequency === "Weekly") return addDays(value, 7);
  const date = parseDate(value);
  const months = { Monthly: 1, Quarterly: 3, Yearly: 12 }[frequency];
  if (!months) return null;
  date.setDate(1);
  const next = addMonths(date, months);
  next.setDate(Math.min(anchorDay, getDaysInMonth(next)));
  return dateString(next);
}
function dateLabel(value, options = { month: "short", day: "numeric" }) {
  return parseDate(value).toLocaleDateString("en-US", options);
}
function daysBetween(from, to) {
  return differenceInCalendarDays(parseDate(to), parseDate(from));
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
const e = escapeHTML;
const id = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function sampleData() {
  return {
    events: [
      { id: id(), title: "Spring menu planning begins", date: addDays(today(), 2), type: "Menu planning", frequency: "Yearly", reminder: 7, private: false, notes: "Start gathering ideas with the kitchen team." },
      { id: id(), title: "Kitchen equipment check", date: addDays(today(), 5), type: "Maintenance", frequency: "Monthly", reminder: 3, private: false, notes: "Review equipment and schedule any service." },
      { id: id(), title: "Seasonal hiring check-in", date: addDays(today(), 9), type: "Staffing & hiring", frequency: "Quarterly", reminder: 7, private: false, notes: "" },
      { id: id(), title: "Ownership planning", date: addDays(today(), 12), type: "Reminder", frequency: "Quarterly", reminder: 7, private: true, notes: "Private ownership reminder." }
    ],
    tasks: [
      { id: id(), title: "Deep clean the walk-in", department: "Kitchen", assignee: "Kitchen", due: addDays(today(), -1), priority: "High", frequency: "Weekly", status: "Open", history: [] },
      { id: id(), title: "Review next week's schedule", department: "Management", assignee: "Management", due: today(), priority: "High", frequency: "Weekly", status: "Open", history: [] },
      { id: id(), title: "Restock service stations", department: "Servers", assignee: "Jamie Rivera", due: today(), priority: "Normal", frequency: "Weekly", status: "Open", history: [] },
      { id: id(), title: "Check patio furniture", department: "All staff", assignee: "All staff", due: addDays(today(), 3), priority: "When time allows", frequency: "None", status: "Open", history: [] },
      { id: id(), title: "Inspect bar refrigeration", department: "Bartenders", assignee: "Bartenders", due: addDays(today(), 4), priority: "Normal", frequency: "Monthly", status: "Completed", history: [] }
    ],
    employees: [
      { id: id(), name: "Jamie Rivera", department: "Servers", hired: "2022-05-16", hours: "32", earned: "80", used: "24", quarterly: "$250 · Q3", christmas: "$150 · 2025", eligibility: "Eligible", pay: "$18.00/hr · Jan 2025\n$17.00/hr · May 2022", insurance: "$120/month" },
      { id: id(), name: "Alex Morgan", department: "Kitchen", hired: "2021-09-10", hours: "40", earned: "120", used: "40", quarterly: "$300 · Q3", christmas: "$200 · 2025", eligibility: "Eligible", pay: "$24.00/hr · Jan 2025\n$22.00/hr · Sep 2021", insurance: "$150/month" }
    ],
    guidelines: "Sample only: bonus eligibility and amounts are determined by ownership. Replace with your approved guidelines."
  };
}
let state;
let storageAvailable = true;
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  state = saved ? JSON.parse(saved) : sampleData();
  if (!Array.isArray(state.tasks) || !Array.isArray(state.events) || !Array.isArray(state.employees) || typeof state.guidelines !== "string") throw new Error("Invalid saved data");
} catch (error) {
  storageAvailable = false;
  state = sampleData();
  document.querySelector(".prototype-banner").textContent = "Storage could not be loaded. Changes cannot be saved. Do not enter real employee information.";
  console.error("Could not load prototype data:", error);
}
function save() {
  if (!storageAvailable) {
    notify("Changes cannot be saved: browser storage is unavailable.");
    return false;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error("Could not save prototype data:", error);
    notify("Could not save changes. Check browser storage.");
    return false;
  }
}
let role = "owner";
let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let taskDepartment = "All departments";
let taskStatus = "Active";
let taskSearch = "";
let toastTimer;
let calendar;
const mobileViewport = window.matchMedia("(max-width: 650px)");
const content = document.querySelector("#content");
const modal = document.querySelector("#modal");
const modalContent = document.querySelector("#modal-content");
function updateNetworkStatus() {
  document.querySelector("#network-status").hidden = navigator.onLine;
}
window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);
updateNetworkStatus();
function notify(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3500);
}
function currentPage() {
  const page = location.hash.slice(1);
  return ["overview", "calendar", "tasks", "records"].includes(page) ? page : "overview";
}
function visibleTasks() {
  return role === "staff" ? state.tasks.filter(task => ["Jamie Rivera", "Servers", "All staff"].includes(task.assignee)) : state.tasks;
}
function visibleEvents() {
  if (role === "staff") return [];
  return state.events.filter(event => role === "owner" || !event.private);
}
function occurrences(start, end) {
  const results = [];
  for (const event of visibleEvents()) {
    let date = event.date;
    let iterations = 0;
    while (date && date <= end && iterations++ < 5000) {
      if (date >= start) results.push({ ...event, occurrence: date });
      date = nextDate(date, event.frequency, parseDate(event.date).getDate());
    }
  }
  return results.sort((a, b) => a.occurrence.localeCompare(b.occurrence) || a.title.localeCompare(b.title));
}
function priorityClass(priority) {
  return priority === "High" ? "high" : priority === "Normal" ? "normal" : "low";
}
function taskRow(task) {
  const overdue = task.status === "Open" && task.due < today();
  const label = task.status === "Completed" ? "Awaiting verification" : task.status === "Verified" ? "Verified" : overdue ? "Overdue" : dateLabel(task.due);
  const action = task.status === "Open" ? `<button class="check" data-action="complete-task" data-id="${e(task.id)}" aria-label="Mark ${e(task.title)} complete"></button>` : `<span class="check done" aria-label="${e(task.status)}">✓</span>`;
  const verify = task.status === "Completed" && role !== "staff" ? `<button class="button small" data-action="verify-task" data-id="${e(task.id)}">Verify</button>` : "";
  const history = task.history?.length ? ` · Completed ${dateLabel(task.history[task.history.length - 1].completedAt || task.history[task.history.length - 1].verifiedAt, { month: "short", day: "numeric", year: "numeric" })}, verified ${dateLabel(task.history[task.history.length - 1].verifiedAt, { month: "short", day: "numeric", year: "numeric" })}` : "";
  return `<div class="task-row">${action}<div class="row-main"><div class="row-title">${e(task.title)}</div><div class="row-sub">${e(task.department)} <span>·</span> ${e(task.assignee)} <span>·</span> ${e(label)}${e(history)}${task.frequency !== "None" ? ` <span>·</span> ${e(task.frequency)}` : ""}</div></div>${verify}<span class="tag ${overdue ? "overdue" : priorityClass(task.priority)}">${overdue ? "Overdue" : e(task.priority)}</span></div>`;
}
function eventRow(event) {
  return `<div class="event-row"><div class="date-box"><strong>${e(dateLabel(event.occurrence, { day: "numeric" }))}</strong><small>${e(dateLabel(event.occurrence, { month: "short" }))}</small></div><div class="row-main"><div class="row-title">${e(event.title)}${event.private ? " · Private" : ""}</div><div class="row-sub">${e(event.type)}${event.frequency !== "None" ? ` <span>·</span> ${e(event.frequency)}` : ""}${event.notes ? ` <span>·</span> ${e(event.notes)}` : ""}</div></div><div class="event-type">${e(dateLabel(event.occurrence, { weekday: "short" }))}</div></div>`;
}
function heading(kicker, title, description, button = "") {
  return `<div class="page-heading"><div class="heading-copy"><div class="eyebrow">${e(kicker)}</div><h1>${e(title)}</h1><p>${e(description)}</p></div>${button}</div>`;
}
function overview() {
  const tasks = visibleTasks();
  const open = tasks.filter(task => task.status === "Open");
  const overdue = open.filter(task => task.due < today());
  const due = open.filter(task => task.due === today());
  const upcoming = occurrences(today(), addDays(today(), 30));
  const reminders = occurrences(today(), addDays(today(), 14)).filter(event => daysBetween(today(), event.occurrence) <= Number(event.reminder));
  const shown = [...open].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
  const intro = role === "staff" ? "Here’s what’s on your list." : "Here's what's happening around Camelot.";
  return `${heading(dateLabel(today(), { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase(), "A little more organized.", intro, role !== "staff" ? '<button class="button primary" data-action="new-task">＋ &nbsp; New task</button>' : "")}
    <div class="summary-grid">
      <div class="summary-card"><div class="summary-top">Open tasks <span class="summary-icon">☑</span></div><div class="summary-value">${open.length}</div><div class="summary-foot">Things to take care of</div></div>
      <div class="summary-card"><div class="summary-top">Due today <span class="summary-icon amber">◷</span></div><div class="summary-value">${due.length}</div><div class="summary-foot">On the list for today</div></div>
      <div class="summary-card"><div class="summary-top">Overdue <span class="summary-icon rose">!</span></div><div class="summary-value">${overdue.length}</div><div class="summary-foot">Need a little attention</div></div>
      <div class="summary-card"><div class="summary-top">${role === "staff" ? "Awaiting review" : "Coming up"} <span class="summary-icon">▦</span></div><div class="summary-value">${role === "staff" ? tasks.filter(t => t.status === "Completed").length : upcoming.length}</div><div class="summary-foot">${role === "staff" ? "Completed tasks" : "Events in the next 30 days"}</div></div>
    </div>
    <div class="dashboard-grid"><div class="stack"><section class="panel"><div class="panel-header"><div><h2>Tasks that need attention</h2><p>A little progress goes a long way.</p></div><a class="text-link" href="#tasks">View all tasks →</a></div>${shown.length ? shown.map(taskRow).join("") : '<div class="empty">All caught up. There are no open tasks.</div>'}</section>
    ${role !== "staff" ? `<section class="panel"><div class="panel-header"><div><h2>Quick actions</h2><p>Keep everything moving along.</p></div></div><div class="quick-actions"><button class="button" data-action="new-task">＋ Add a task</button><button class="button" data-action="new-event">＋ Add an event</button><a class="button" href="#calendar">▦ View calendar</a></div></section>` : ""}</div>
    <div class="stack">${role !== "staff" ? `<section class="panel"><div class="panel-header"><div><h2>Coming up</h2><p>A look at the next 30 days.</p></div><a class="text-link" href="#calendar">View calendar →</a></div>${upcoming.length ? upcoming.slice(0, 4).map(eventRow).join("") : '<div class="empty">Nothing on the calendar in the next 30 days.</div>'}</section>
    <section class="panel reminder-panel"><div class="reminder-content"><span class="reminder-icon">✦</span><div><strong>A friendly reminder</strong><p>${reminders.length ? `${reminders.length} calendar ${reminders.length === 1 ? "event is" : "events are"} within the selected reminder window. ${e(reminders[0].title)} is ${reminders[0].occurrence === today() ? "today" : `on ${e(dateLabel(reminders[0].occurrence))}`}.` : "There are no calendar reminders due right now."} Reminders appear here while using this prototype; email is not connected.</p></div></div></section>` : `<section class="panel reminder-panel"><div class="reminder-content"><span class="reminder-icon">✦</span><div><strong>Thanks for helping out.</strong><p>Mark an assigned task complete when it's done. A manager can then verify it.</p></div></div></section>`}</div></div>`;
}
function options(values, selected) {
  return values.map(value => `<option value="${e(value)}"${value === selected ? " selected" : ""}>${e(value)}</option>`).join("");
}
function tasksPage() {
  const filtered = visibleTasks().filter(task => (taskDepartment === "All departments" || task.department === taskDepartment) && (taskStatus === "All statuses" || (taskStatus === "Active" ? task.status !== "Verified" : task.status === taskStatus)) && `${task.title} ${task.assignee} ${task.department}`.toLowerCase().includes(taskSearch.toLowerCase()));
  filtered.sort((a, b) => a.due.localeCompare(b.due));
  return `${heading("THE MASTER LIST", "Tasks, all in one place.", "Make a plan, share the work, and keep track of what’s done.", role !== "staff" ? '<button class="button primary" data-action="new-task">＋ &nbsp; New task</button>' : "")}
    <div class="filters"><input id="task-search" type="search" placeholder="Search tasks or assignees" aria-label="Search tasks" value="${e(taskSearch)}"><select id="task-department" aria-label="Filter by department">${options(["All departments", ...departments], taskDepartment)}</select><select id="task-status" aria-label="Filter by status">${options(["Active", "Open", "Completed", "Verified", "All statuses"], taskStatus)}</select></div>
    <section class="panel list-panel">${filtered.length ? filtered.map(taskRow).join("") : '<div class="empty">No tasks match these filters.</div>'}</section>
    <p class="row-sub">Completed tasks await manager verification. Verified recurring tasks create the next occurrence. Filter by “Verified” to see completion history.</p>`;
}
function calendarPage() {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const monthStart = dateString(start);
  const monthEnd = dateString(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const monthEvents = occurrences(monthStart, monthEnd);
  return `${heading("PLAN AHEAD", "The management calendar.", "Important dates, thoughtful reminders, fewer things to remember.", '<button class="button primary" data-action="new-event">＋ &nbsp; New event</button>')}
    <section class="panel"><div class="panel-header"><div class="month-controls"><button class="button small" data-action="previous-month" aria-label="Previous month">←</button><strong>${e(start.toLocaleDateString("en-US", { month: "long", year: "numeric" }))}</strong><button class="button small" data-action="next-month" aria-label="Next month">→</button></div><button class="text-link" data-action="today">Today</button></div><div id="calendar" aria-label="Management calendar"></div></section>
    <section class="panel calendar-details"><div class="panel-header"><div><h2>Dates to remember</h2><p>Events this month, including recurring dates.</p></div></div>${monthEvents.length ? monthEvents.map(eventRow).join("") : '<div class="empty">No events this month.</div>'}</section>`;
}
function recordsPage() {
  return `${heading("OWNER VIEW", "People & records.", "A little more clarity for the people who make Camelot special.", '<button class="button primary" data-action="new-employee">＋ &nbsp; Add person</button>')}
    <div class="notice"><strong>Sample data only.</strong> This browser-only prototype does not protect confidential records. Never enter real employee, pay, insurance, or bonus information.</div>
    <section class="panel"><div class="panel-header"><div><h2>Employee records</h2><p>Hours, vacation, pay, and benefits at a glance.</p></div></div><div class="record-grid">${state.employees.map(person => `<article class="record-card"><div class="record-heading"><span class="avatar">${e(person.name.split(" ").map(part => part[0]).slice(0, 2).join(""))}</span><div class="row-main"><strong>${e(person.name)}</strong><small>${e(person.department)} · Hired ${e(dateLabel(person.hired, { month: "short", day: "numeric", year: "numeric" }))}</small></div><button class="button small" data-action="edit-employee" data-id="${e(person.id)}">Edit</button></div><div class="record-stats"><div><small>Hours / week</small><strong>${e(person.hours)}</strong></div><div><small>Vacation earned / used</small><strong>${e(person.earned)} / ${e(person.used)} hrs</strong></div><div><small>Vacation remaining</small><strong>${e(Number(person.earned) - Number(person.used))} hrs</strong></div></div><div class="record-details">Quarterly bonus: ${e(person.quarterly || "—")}<br>Christmas bonus: ${e(person.christmas || "—")}<br>Bonus eligibility: ${e(person.eligibility || "—")}<br>Health insurance: ${e(person.insurance || "—")}<br>Pay history: ${e(person.pay || "—").replace(/\n/g, "<br>")}</div></article>`).join("") || '<div class="empty">No employee records yet.</div>'}</div></section>
    <section class="panel" style="margin-top:20px"><div class="panel-header"><div><h2>Bonus guidelines</h2><p>Keep the current guidelines close at hand.</p></div><button class="button small" data-action="edit-guidelines">Edit guidelines</button></div><div class="record-details">${e(state.guidelines).replace(/\n/g, "<br>")}</div></section>
    <section class="panel" style="margin-top:20px"><div class="panel-header"><div><h2>Restaurant performance</h2><p>A place for future tracking.</p></div></div><div class="empty">Performance tracking will be available in a future version.</div></section>`;
}
function render() {
  if (calendar) {
    calendar.destroy();
    calendar = null;
  }
  let page = currentPage();
  if ((page === "records" && role !== "owner") || (page === "calendar" && role === "staff")) {
    location.hash = "#overview";
    page = "overview";
  }
  document.querySelector("#breadcrumb").textContent = { overview: "OVERVIEW", calendar: "CALENDAR", tasks: "TASK LIST", records: "PEOPLE & RECORDS" }[page];
  document.querySelectorAll(".navigation a").forEach(link => {
    link.classList.toggle("active", link.dataset.page === page);
    link.classList.toggle("hidden", (link.dataset.page === "records" && role !== "owner") || (link.dataset.page === "calendar" && role === "staff"));
  });
  content.innerHTML = { overview, calendar: calendarPage, tasks: tasksPage, records: recordsPage }[page]();
  if (page === "calendar") {
    const isMobile = mobileViewport.matches;
    calendar = new Calendar(document.querySelector("#calendar"), {
      plugins: [dayGridPlugin, listPlugin],
      initialView: isMobile ? "listMonth" : "dayGridMonth",
      initialDate: dateString(month),
      headerToolbar: false,
      height: "auto",
      events(fetchInfo, successCallback) {
        successCallback(occurrences(fetchInfo.startStr.slice(0, 10), addDays(fetchInfo.endStr.slice(0, 10), -1)).map(event => ({
          title: `${event.title}${event.private ? " · Private" : ""}${isMobile ? ` · ${event.type}${event.notes ? ` · ${event.notes}` : ""}` : ""}`,
          start: event.occurrence,
          allDay: true
        })));
      }
    });
    calendar.render();
  }
}
function field(label, name, input, full = false) {
  return `<label class="form-field${full ? " full" : ""}">${label}${input.replace("{name}", name)}</label>`;
}
function input(name, value = "", type = "text", extra = "") {
  return `<input name="${name}" type="${type}" value="${e(value)}" ${extra}>`;
}
function select(name, values, selected) {
  return `<select name="${name}">${options(values, selected)}</select>`;
}
function openForm(title, body, kind, buttonText = "Save") {
  modalContent.innerHTML = `<form class="modal-inner" id="entry-form" data-kind="${kind}"><div class="modal-head"><h2>${e(title)}</h2><button class="icon-button" type="button" data-action="close-modal" aria-label="Close">×</button></div><div class="form-grid">${body}</div><div class="form-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">${e(buttonText)}</button></div></form>`;
  modal.showModal();
}
function taskForm() {
  openForm("Add a task",
    field("Task", "title", input("title", "", "text", "required maxlength=\"120\""), true) +
    field("Department", "department", select("department", departments, "Management")) +
    field("Assigned to", "assignee", input("assignee", "", "text", 'required maxlength="100" placeholder="Person or department"')) +
    field("Due date", "due", input("due", today(), "date", "required")) +
    field("Priority", "priority", select("priority", ["High", "Normal", "When time allows"], "Normal")) +
    field("Repeat after verification", "frequency", select("frequency", frequencies, "None")), "task", "Add task");
}
function eventForm() {
  openForm("Add an event",
    field("Event", "title", input("title", "", "text", 'required maxlength="120"'), true) +
    field("Date", "date", input("date", today(), "date", "required")) +
    field("Category", "type", select("type", eventTypes, eventTypes[0])) +
    field("Repeats", "frequency", select("frequency", frequencies, "None")) +
    field("Remind me", "reminder", '<select name="reminder"><option value="0">On the day</option><option value="1">1 day before</option><option value="3">3 days before</option><option value="7" selected>7 days before</option><option value="14">14 days before</option></select>') +
    (role === "owner" ? field("Visibility", "visibility", '<select name="visibility"><option value="shared">Management & owners</option><option value="private">Owners only</option></select>') : "") +
    field("Notes", "notes", '<textarea name="notes" maxlength="500" placeholder="Anything worth remembering?"></textarea>', true), "event", "Add event");
}
function employeeForm(person = {}) {
  openForm(person.id ? "Edit sample record" : "Add a sample person",
    `<input type="hidden" name="id" value="${e(person.id || "")}">` +
    field("Name", "name", input("name", person.name, "text", 'required maxlength="100"'), true) +
    field("Department", "department", select("department", departments, person.department || departments[0])) +
    field("Hire date", "hired", input("hired", person.hired || today(), "date", "required")) +
    field("Hours per week", "hours", input("hours", person.hours ?? "0", "number", 'required min="0" step="0.5"')) +
    field("Vacation earned (hours)", "earned", input("earned", person.earned ?? "0", "number", 'required min="0" step="0.5"')) +
    field("Vacation used (hours)", "used", input("used", person.used ?? "0", "number", 'required min="0" step="0.5"')) +
    field("Quarterly bonus", "quarterly", input("quarterly", person.quarterly, "text", 'maxlength="200"')) +
    field("Christmas bonus", "christmas", input("christmas", person.christmas, "text", 'maxlength="200"')) +
    field("Bonus eligibility", "eligibility", input("eligibility", person.eligibility, "text", 'maxlength="200"')) +
    field("Health insurance contributions", "insurance", input("insurance", person.insurance, "text", 'maxlength="200"'), true) +
    field("Pay history", "pay", `<textarea name="pay" maxlength="1000" placeholder="One entry per line">${e(person.pay || "")}</textarea>`, true), "employee");
}
function guidelinesForm() {
  openForm("Edit bonus guidelines", field("Guidelines", "guidelines", `<textarea name="guidelines" maxlength="2000" required>${e(state.guidelines)}</textarea>`, true), "guidelines");
}
document.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "close-modal") modal.close();
  else if (action === "new-task" && role !== "staff") taskForm();
  else if (action === "new-event" && role !== "staff") eventForm();
  else if (action === "new-employee" && role === "owner") employeeForm();
  else if (action === "edit-employee" && role === "owner") {
    const person = state.employees.find(item => item.id === button.dataset.id);
    if (person) employeeForm(person);
  } else if (action === "edit-guidelines" && role === "owner") guidelinesForm();
  else if (action === "previous-month" || action === "next-month") {
    month = new Date(month.getFullYear(), month.getMonth() + (action === "next-month" ? 1 : -1), 1);
    render();
  } else if (action === "today") {
    month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    render();
  } else if (action === "complete-task") {
    const task = visibleTasks().find(item => item.id === button.dataset.id && item.status === "Open");
    if (task) {
      task.status = "Completed";
      task.completedAt = today();
      if (save()) notify("Task completed and sent for manager verification.");
      render();
    }
  } else if (action === "verify-task" && role !== "staff") {
    const task = state.tasks.find(item => item.id === button.dataset.id && item.status === "Completed");
    if (task) {
      task.status = "Verified";
      task.history = [...(task.history || []), { completedAt: task.completedAt, verifiedAt: today() }];
      const anchorDay = task.anchorDay || parseDate(task.due).getDate();
      const next = nextDate(task.due, task.frequency, anchorDay);
      if (next) state.tasks.push({ ...task, id: id(), due: next, anchorDay, status: "Open", completedAt: null, history: [] });
      if (save()) notify(next ? "Task verified; the next occurrence was added." : "Task verified.");
      render();
    }
  }
});
document.addEventListener("submit", event => {
  if (!event.target.matches("form#entry-form")) return;
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  if (Object.values(data).some(value => typeof value === "string" && value.trim() === "" && ["task", "event"].includes(form.dataset.kind) && (value === data.title || value === data.assignee))) {
    notify("Please enter a task or event name and assignee.");
    return;
  }
  if (form.dataset.kind === "task" && role !== "staff") state.tasks.push({ id: id(), title: data.title.trim(), department: data.department, assignee: data.assignee.trim(), due: data.due, priority: data.priority, frequency: data.frequency, status: "Open", history: [] });
  else if (form.dataset.kind === "event" && role !== "staff") state.events.push({ id: id(), title: data.title.trim(), date: data.date, type: data.type, frequency: data.frequency, reminder: Number(data.reminder), private: role === "owner" && data.visibility === "private", notes: data.notes.trim() });
  else if (form.dataset.kind === "employee" && role === "owner") {
    if (!data.name.trim()) { notify("Please enter a name."); return; }
    if (Number(data.used) > Number(data.earned)) { notify("Vacation used cannot exceed vacation earned."); return; }
    const person = { ...data, id: data.id || id(), name: data.name.trim() };
    const index = state.employees.findIndex(item => item.id === person.id);
    if (index >= 0) state.employees[index] = person;
    else state.employees.push(person);
  } else if (form.dataset.kind === "guidelines" && role === "owner") {
    if (!data.guidelines.trim()) { notify("Please enter the guidelines."); return; }
    state.guidelines = data.guidelines.trim();
  } else return;
  const saved = save();
  modal.close();
  if (saved) notify("Saved in this browser.");
  render();
});
document.querySelector("#role").addEventListener("change", event => {
  role = event.target.value;
  if (modal.open) modal.close();
  render();
});
content.addEventListener("change", event => {
  if (event.target.id === "task-department") taskDepartment = event.target.value;
  else if (event.target.id === "task-status") taskStatus = event.target.value;
  else return;
  render();
});
content.addEventListener("input", event => {
  if (event.target.id !== "task-search") return;
  const position = event.target.selectionStart;
  taskSearch = event.target.value;
  render();
  const search = document.querySelector("#task-search");
  search.focus();
  search.setSelectionRange(position, position);
});
window.addEventListener("hashchange", render);
mobileViewport.addEventListener("change", () => {
  if (currentPage() === "calendar") render();
});
render();
