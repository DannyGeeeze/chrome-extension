// Upcoming: a plain bullet list of tests and assignments, to the right of the clock.
// Each bullet is a tiny present; clicking it unwraps it (marks it done).
// Saved in chrome.storage.local, so it stays on this computer only.
(function () {
  const TYPES = { test: "#e0574f", quiz: "#e8b04a", hw: "#6fa3d8", project: "#6cbf7a" };
  const KEY = "quietTab.upcoming";
  const DAY = 86400000;
  const fixed = new URLSearchParams(location.search).get("date");   // previews: ?date=2026-12-18T09:00
  const nowDate = () => (fixed ? new Date(fixed) : new Date());

  const listEl = document.getElementById("upcoming");
  const btn = document.getElementById("upcoming-btn");
  const countEl = document.getElementById("upcoming-count");
  if (!listEl || !btn) return;

  const store = (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) ? {
    load: () => new Promise((r) => chrome.storage.local.get(KEY, (v) => r(v[KEY]))),
    save: (data) => chrome.storage.local.set({ [KEY]: data })
  } : {
    load: () => Promise.resolve(JSON.parse(localStorage.getItem(KEY) || "null")),
    save: (data) => localStorage.setItem(KEY, JSON.stringify(data))
  };

  let state = { show: true, items: [] };
  let adding = false;

  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  function nextSchoolDay(from) {
    const d = day(from);
    do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
    return d;
  }
  function guessType(title) {
    if (/\b(test|exam|final|midterm)s?\b/i.test(title)) return "test";
    if (/\bquiz(zes)?\b/i.test(title)) return "quiz";
    if (/\b(project|presentation)s?\b/i.test(title)) return "project";
    return "hw";
  }
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" });
  const short = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  function dueText(days, d) {
    if (days < -1) return -days + " days late";
    if (days === -1) return "Yesterday";
    if (days === 0) return "Today";
    if (days === 1) return "Tomorrow";
    if (days < 7) return weekday.format(d);
    if (days < 21) return "In " + days + " days";
    return short.format(d);
  }

  function save() { store.save(state); }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function present(color) {
    const g = el("span", "up-gift");
    g.style.setProperty("--wrap", color);
    g.append(el("span", "up-star"), el("span", "up-box"), el("span", "up-lid"));
    return g;
  }

  function render() {
    const today = day(nowDate());
    // Unwrapped items fall off a week after they were due.
    const items = state.items
      .filter((it) => !(it.done && (today - parse(it.date)) / DAY > 7))
      .map((it) => ({ it, d: parse(it.date) }))
      .sort((a, b) => a.d - b.d || a.it.id - b.it.id);
    const open = items.filter((x) => !x.it.done);
    const done = items.filter((x) => x.it.done).slice(-2);

    countEl.textContent = open.length;
    btn.setAttribute("aria-expanded", String(state.show));
    btn.classList.toggle("on", state.show);
    listEl.hidden = !state.show;
    listEl.replaceChildren();

    for (const { it, d } of open.slice(0, 7).concat(done)) {
      const days = Math.round((d - today) / DAY);
      const row = el("div", "up-row" + (it.done ? " done" : ""));
      const gift = el("button", "up-gift-btn");
      gift.type = "button";
      gift.title = it.done ? "Unwrapped (mark not done)" : "Unwrap (mark done)";
      gift.setAttribute("aria-label", gift.title);
      gift.append(present(TYPES[it.type] || TYPES.hw));
      gift.addEventListener("click", () => { it.done = !it.done; save(); render(); });
      const title = el("div", "up-title", it.title);
      title.title = it.title + " · " + short.format(d);
      const due = el("div", "up-due", it.done ? "" : dueText(days, d));
      if (!it.done && days <= 0) due.classList.add("now");
      else if (!it.done && days === 1) due.classList.add("soon");
      const del = el("button", "up-del", "×");
      del.type = "button";
      del.setAttribute("aria-label", "Remove " + it.title);
      del.addEventListener("click", () => { state.items = state.items.filter((x) => x !== it); save(); render(); });
      row.append(gift, title, due, del);
      listEl.append(row);
    }

    if (adding) {
      const form = el("form", "up-form");
      const name = el("input", "up-in up-name");
      name.type = "text"; name.placeholder = "Chem test, essay, quiz..."; name.maxLength = 80;
      const date = el("input", "up-in up-date");
      date.type = "date"; date.value = iso(nextSchoolDay(nowDate()));
      form.append(name, date);
      form.addEventListener("submit", (e) => { e.preventDefault(); add(name.value, date.value); });
      form.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { adding = false; render(); }
        if (e.key === "Enter" && e.target === date) { e.preventDefault(); add(name.value, date.value); }
      });
      name.addEventListener("input", () => { addBtn.textContent = name.value.trim() ? "Add" : "Cancel"; });
      listEl.append(form);
      requestAnimationFrame(() => name.focus());
    }

    const addBtn = el("button", "up-add", adding ? "Cancel" : "+ Add");
    addBtn.type = "button";
    addBtn.addEventListener("click", () => {
      const name = listEl.querySelector(".up-name");
      if (adding && name && name.value.trim()) add(name.value, listEl.querySelector(".up-date").value);
      else { adding = !adding; render(); }
    });
    listEl.append(addBtn);
  }

  function add(title, date) {
    title = title.trim();
    if (!title) return;
    const id = state.items.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    state.items.push({ id, title, type: guessType(title), date: date || iso(nextSchoolDay(nowDate())), done: false });
    adding = false;
    save();
    render();
  }

  btn.addEventListener("click", () => { state.show = !state.show; save(); render(); });

  store.load().then((saved) => {
    if (saved && Array.isArray(saved.items)) state = { show: saved.show !== false, items: saved.items };
    render();
    // Keep "Today" / "Tomorrow" right past midnight.
    setInterval(() => { if (!adding) render(); }, 60 * 1000);
  });
})();
