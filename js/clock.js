// Clock: updates the time and date shown on the page.
(function () {
  const clockEl = document.getElementById("clock");
  const dateEl = document.getElementById("date");

  const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

  function render() {
    const now = new Date();
    // Drop the AM/PM marker for a cleaner look.
    clockEl.textContent = timeFmt.format(now).replace(/\s?[AP]M$/i, "");
    dateEl.textContent = dateFmt.format(now);
  }

  function tick() {
    render();
    // Re-render right at the start of the next second.
    setTimeout(tick, 1000 - (Date.now() % 1000));
  }

  tick();
})();
