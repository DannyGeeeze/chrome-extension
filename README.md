# Quiet Tab

A quiet Chrome new tab: a big thin clock (Jost) with gentle `*` snow under a sky that follows the real sun (blue by day, sunset colors, then night-black), a sun that crosses it by day, a moon at night that shows the real phase for today, northern lights on some nights, a countdown to Christmas, a short list of upcoming tests and assignments beside the clock, and a tiny winter village along the bottom: a sledding hill, a lit Christmas tree with carolers, a menorah with all its candles lit, kids and a dog playing in the snow, an owl in a pine, a cabin whose lights go out one by one late at night, and Santa, who only visits when you press the Santa button: he lands on the roof, goes down the chimney and comes out the front door.

## Install (Chrome, Mac or Windows)
1. On this page, click the green **Code** button, then **Download ZIP**. Unzip it.
2. In Chrome, go to `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the unzipped folder (the one with `manifest.json` in it).
4. Open a new tab. If Chrome asks whether to keep the new tab page, choose **Keep it**.

To update later: download the new ZIP, replace the folder's contents, and click the reload arrow on Quiet Tab in `chrome://extensions`.

## Structure
- `manifest.json` – extension config (Manifest V3)
- `newtab.html` – the page
- `css/style.css` – look and feel; `fonts/` – Jost, bundled so it works offline (license in `fonts/OFL.txt`)
- `js/clock.js` – time, date and days until Christmas
- Snow-capped mountains far in the back, hazy blue by day and moonlit at night (in `js/scene.js`)
- `js/sky.js` – the sky and sun, worked out from the date and time (preview with `?hour=13.5`)
- `js/wind.js` – a gentle shared breeze that tilts the snow and carries the chimney smoke
- `js/snow.js` – snowfall
- `js/aurora.js` – northern lights on about one night in three (`?aurora=1` to preview)
- `js/moon.js` – the moon, lit to match the real phase for the current date (hover for phase and % lit)
- `css/upcoming.css` + `js/upcoming.js` – the Upcoming list: click **+ Add**, type a name and pick a date ("test", "quiz" or "project" in the name picks the present's color); click a present to unwrap it when you're done. The **Upcoming** button (top left) shows or hides the list. Saved only in this Chrome.
- `css/scene.css` + `js/scene.js` – the winter scene; random, never loops
- `icons/` – extension icons

Preview a moment of the scene with `newtab.html?t=<sec>&seed=<n>&s=<secs since Santa was called>`, a moon date with `?date=2026-12-24T03:00`, or a time of night for the cabin lights with `?hour=23.5`.
