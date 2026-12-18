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

  const pickedFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });
  const monthFmt = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
  const HOLLY = '<svg viewBox="0 0 22 12" width="20" height="11" aria-hidden="true"><path d="M1 7 L4 4 L6 6 L9 3 L11 6 L8 8 L6 7 L4 9 Z" fill="#2f7a46"/><path d="M21 7 L18 4 L16 6 L13 3 L11 6 L14 8 L16 7 L18 9 Z" fill="#3d8f56"/><rect x="9" y="6" width="3" height="3" fill="#d23a33"/><rect x="11.5" y="8" width="3" height="3" fill="#e0574f"/><rect x="7.5" y="8.5" width="3" height="3" fill="#b8302a"/></svg>';
  const SNOWCAP = '<svg class="up-cal-snow" viewBox="0 0 100 7" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 H100 V3 Q95 6 90 3 Q84 7 78 3.5 Q70 6 64 3 Q57 7 50 3.2 Q43 6 36 3 Q30 6.5 24 3 Q17 6 11 3.4 Q5 6 0 3 Z" fill="#dfe6ef"/></svg>';

  // A small holiday calendar: holly, a snowy edge, the picked day wrapped like a present,
  // a star on Christmas, and a colored dot on days that already have something due.
  function calendar(selected, onPick) {
    const box = el("div", "up-cal");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Pick a due date");
    let month = new Date(selected.getFullYear(), selected.getMonth(), 1);
    const today = day(nowDate());
    function draw() {
      box.innerHTML = SNOWCAP;
      const head = el("div", "up-cal-head");
      const title = el("div", "up-cal-title");
      title.innerHTML = HOLLY;
      title.append(el("span", null, monthFmt.format(month)));
      const prev = el("button", "up-cal-nav", "‹"); prev.type = "button"; prev.setAttribute("aria-label", "Previous month");
      const next = el("button", "up-cal-nav", "›"); next.type = "button"; next.setAttribute("aria-label", "Next month");
      prev.addEventListener("click", () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); draw(); });
      next.addEventListener("click", () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); draw(); });
      head.append(prev, title, next);
      const grid = el("div", "up-cal-grid");
      for (const w of ["S", "M", "T", "W", "T", "F", "S"]) grid.append(el("div", "up-cal-wd", w));
      const due = {};
      for (const it of state.items) if (!it.done) (due[it.date] = due[it.date] || []).push(TYPES[it.type] || TYPES.hw);
      const start = new Date(month); start.setDate(1 - month.getDay());
      for (let i = 0; i < 42; i++) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const b = el("button", "up-cal-day");
        b.type = "button";
        b.append(el("span", "up-cal-num", d.getDate()));
        const k = iso(d);
        if (d.getMonth() !== month.getMonth()) b.classList.add("out");
        if (d.getDay() === 0 || d.getDay() === 6) b.classList.add("wkend");
        if (+d === +today) b.classList.add("today");
        if (+d === +day(selected)) b.classList.add("sel");
        if (d.getMonth() === 11 && d.getDate() === 25) { b.classList.add("xmas"); b.title = "Christmas"; }
        if (d < today) b.classList.add("past");
        if (due[k]) {
          const dots = el("span", "up-cal-dots");
          for (const c of due[k].slice(0, 3)) { const dot = el("span"); dot.style.background = c; dots.append(dot); }
          b.append(dots);
        }
        b.setAttribute("aria-label", pickedFmt.format(d));
        b.addEventListener("click", () => onPick(d));
        grid.append(b);
      }
      const foot = el("div", "up-cal-foot");
      for (const [label, d] of [["Today", today], ["Tomorrow", new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)]]) {
        const q = el("button", "up-cal-quick", label); q.type = "button";
        q.addEventListener("click", () => onPick(d));
        foot.append(q);
      }
      box.append(head, grid, foot);
    }
    draw();
    return box;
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
      let picked = nextSchoolDay(nowDate());
      const dateBtn = el("button", "up-in up-date");
      dateBtn.type = "button";
      dateBtn.setAttribute("aria-haspopup", "dialog");
      const showPicked = () => { dateBtn.textContent = pickedFmt.format(picked); };
      showPicked();
      let cal = null;
      const closeCal = () => { if (cal) { cal.remove(); cal = null; dateBtn.setAttribute("aria-expanded", "false"); } };
      dateBtn.addEventListener("click", () => {
        if (cal) return closeCal();
        cal = calendar(picked, (d) => { picked = d; showPicked(); closeCal(); name.focus(); });
        form.append(cal);
        dateBtn.setAttribute("aria-expanded", "true");
      });
      form.append(name, dateBtn);
      form.addEventListener("submit", (e) => { e.preventDefault(); add(name.value, iso(picked)); });
      form.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { if (cal) closeCal(); else { adding = false; render(); } }
      });
      document.addEventListener("pointerdown", function outside(e) {
        if (!form.isConnected) return document.removeEventListener("pointerdown", outside);
        if (cal && !form.contains(e.target)) closeCal();
      });
      name.addEventListener("input", () => { addBtn.textContent = name.value.trim() ? "Add" : "Cancel"; });
      listEl.append(form);
      requestAnimationFrame(() => name.focus());
    }

    const addBtn = el("button", "up-add", adding ? "Cancel" : "+ Add");
    addBtn.type = "button";
    addBtn.addEventListener("click", () => {
      const name = listEl.querySelector(".up-name");
      if (adding && name && name.value.trim()) name.form.requestSubmit();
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
