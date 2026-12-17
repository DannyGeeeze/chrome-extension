// Clock: updates the time and date shown on the page.
(function () {
  const clockEl = document.getElementById("clock");
  const dateEl = document.getElementById("date");
  const countEl = document.getElementById("countdown");
  const fixed = new URLSearchParams(location.search).get("date");   // previews: ?date=2026-12-24T09:00

  const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

  // "8 days until Christmas", counted in whole calendar days on this computer's clock.
  function untilChristmas(now) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let xmas = new Date(now.getFullYear(), 11, 25);
    if (today > xmas) xmas = new Date(now.getFullYear() + 1, 11, 25);
    const days = Math.round((xmas - today) / 86400000);
    if (days === 0) return "Merry Christmas";
    if (days === 1) return "Christmas is tomorrow";
    return `${days} days until Christmas`;
  }

  function render() {
    const now = fixed ? new Date(fixed) : new Date();
    // Drop the AM/PM marker for a cleaner look.
    clockEl.textContent = timeFmt.format(now).replace(/\s?[AP]M$/i, "");
    dateEl.textContent = dateFmt.format(now);
    if (countEl) countEl.textContent = untilChristmas(now);
  }

  function tick() {
    render();
    // Re-render right at the start of the next second.
    setTimeout(tick, 1000 - (Date.now() % 1000));
  }

  tick();
})();
