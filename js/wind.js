// Wind: one gentle breeze shared by the snow and the chimney smoke.
// Mostly a light push to the right that slowly strengthens and eases off.
window.QuietWind = {
  at(sec) {
    return 0.42 + 0.3 * Math.sin(sec / 23) + 0.18 * Math.sin(sec / 9.7 + 1) + 0.06 * Math.sin(sec / 3.1 + 2);   // about -0.1 .. 0.95
  },
  now() { return this.at(performance.now() / 1000); }
};
