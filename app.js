"use strict";

(() => {
  const KEY = "taskflow.tasks.v1";
  const DEFAULT_PRIORITY = "medium";
  const PRIORITIES = { low: "Alacsony", medium: "Közepes", high: "Magas" };
  const form = document.querySelector("#task-form");
  const input = document.querySelector("#task-title");
  const priorityInput = document.querySelector("#task-priority");
  const addButton = document.querySelector("#add-task");
  const list = document.querySelector("#task-list");
  const counter = document.querySelector("#task-counter");
  const empty = document.querySelector("#empty-state");
  const inputError = document.querySelector("#input-error");
  const corruptWarning = document.querySelector("#corrupt-warning");
  const saveError = document.querySelector("#save-error");
  const readError = document.querySelector("#read-error");
  let tasks = [];
  let readable = false;

  const cleanTitle = value => value.replace(/\s+/gu, " ").trim();
  const normalizePriority = value =>
    typeof value === "string" && Object.hasOwn(PRIORITIES, value) ? value : DEFAULT_PRIORITY;

  // A régi mentések a következő sikeres módosításkor kapják meg az új mezőt.
  function parseTasks(raw) {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error("Nem lista");
    const ids = new Set();
    return data.map(task => {
      if (!task || typeof task.id !== "string" || !task.id.trim() ||
          ids.has(task.id) || typeof task.title !== "string" ||
          !cleanTitle(task.title) || typeof task.completed !== "boolean") {
        throw new Error("Hibás feladat");
      }
      ids.add(task.id);
      return {
        id: task.id,
        title: cleanTitle(task.title),
        completed: task.completed,
        priority: normalizePriority(task.priority),
      };
    });
  }

  // Csak sikeres, egyetlen localStorage-írás után változhat a munkalista.
  function save(nextTasks) {
    if (!readable) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(nextTasks));
    } catch {
      saveError.textContent = "Nem sikerült menteni, ezért a módosítás nem történt meg. A böngésző tárhelye megtelhetett, vagy a tárolás tiltva van. Ellenőrizd a böngésző beállításait, majd próbáld meg újra a műveletet.";
      saveError.hidden = false;
      return false;
    }
    tasks = nextTasks;
    updateCounter();
    saveError.hidden = true;
    corruptWarning.hidden = true;
    return true;
  }

  function updateCounter() {
    const completed = tasks.filter(task => task.completed).length;
    counter.textContent = `${completed} / ${tasks.length} feladat kész`;
  }

  function render() {
    updateCounter();
    list.replaceChildren();
    empty.hidden = !readable || tasks.length > 0;
    tasks.forEach((task, index) => {
      const row = document.createElement("li");
      row.className = task.completed ? "task completed" : "task";
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.id = `task-checkbox-${index}`;
      checkbox.type = "checkbox";
      checkbox.checked = task.completed;
      label.htmlFor = checkbox.id;
      label.className = "task-title";
      label.textContent = task.title;
      const prioritySelect = document.createElement("select");
      prioritySelect.className = "task-priority";
      prioritySelect.setAttribute("aria-label", `${task.title} prioritása`);
      for (const [value, name] of Object.entries(PRIORITIES)) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = name;
        prioritySelect.append(option);
      }
      prioritySelect.value = task.priority;
      prioritySelect.dataset.priority = task.priority;
      prioritySelect.addEventListener("change", () => {
        const priority = normalizePriority(prioritySelect.value);
        if (priority !== tasks[index].priority) {
          save(tasks.map(item => item.id === task.id ? { ...item, priority } : item));
        }
        prioritySelect.value = tasks[index].priority;
        prioritySelect.dataset.priority = tasks[index].priority;
      });
      const copy = document.createElement("div");
      copy.className = "task-copy";
      copy.append(label, prioritySelect);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "delete";
      remove.textContent = "Törlés";
      remove.setAttribute("aria-label", `${task.title} törlése`);
      checkbox.addEventListener("change", () => {
        const next = tasks.map(item => item.id === task.id
          ? { ...item, completed: !item.completed } : item);
        if (save(next)) {
          row.classList.toggle("completed", tasks[index].completed);
        }
        checkbox.checked = tasks[index].completed;
        checkbox.focus();
      });
      remove.addEventListener("click", () => {
        if (!save(tasks.filter(item => item.id !== task.id))) return;
        render();
        const checkboxes = list.querySelectorAll('input[type="checkbox"]');
        (checkboxes[Math.min(index, checkboxes.length - 1)] || input).focus();
      });
      row.append(checkbox, copy, remove);
      list.append(row);
    });
  }

  input.addEventListener("input", () => {
    inputError.textContent = "";
    input.removeAttribute("aria-invalid");
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!readable) return;
    const title = cleanTitle(input.value);
    if (!title) {
      inputError.textContent = "Adj nevet a feladatnak!";
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }
    // Az idő és a véletlen rész mellett a munkalistával is ellenőrizzük az egyediséget.
    let id;
    do { id = `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
    while (tasks.some(task => task.id === id));
    const priority = normalizePriority(priorityInput.value);
    if (save([...tasks, { id, title, completed: false, priority }])) {
      input.value = "";
      priorityInput.value = DEFAULT_PRIORITY;
      inputError.textContent = "";
      input.removeAttribute("aria-invalid");
      render();
      input.focus();
    }
  });

  let raw;
  try {
    raw = localStorage.getItem(KEY);
    readable = true;
  } catch {
    readError.textContent = "A feladatlista nem tölthető be. Ellenőrizd, hogy a böngésző engedélyezi-e a webhely helyi adattárolását, majd töltsd újra az oldalt.";
    readError.hidden = false;
  }
  if (readable && raw !== null) {
    try { tasks = parseTasks(raw); }
    catch {
      corruptWarning.textContent = "A korábbi lista sérült, ezért nem tölthető be. Üres listát mutatunk. Az első új feladat sikeres mentése felülírja a hibás mentést.";
      corruptWarning.hidden = false;
    }
  }
  input.value = "";
  priorityInput.value = DEFAULT_PRIORITY;
  input.disabled = !readable;
  priorityInput.disabled = !readable;
  addButton.disabled = !readable;
  render();
})();
