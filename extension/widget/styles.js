(globalThis.Kaizen ??= {}).styles = `
@font-face {
  font-family: 'IBM Plex Sans'; font-style: normal; font-weight: 400 700; font-display: swap;
  src: url("${chrome.runtime.getURL('assets/ibm-plex-sans-latin.woff2')}") format('woff2');
}
:host {
  --bg: #ffffff; --surface: #f3f4f6; --line: #e5e7eb; --ink: #111827; --muted: #6b7280;
  --primary: #2563eb; --primary-soft: #dbeafe; --available: #15803d; --available-ink: #166534; --available-soft: #ecfdf3;
  --booked: #b42318; --booked-ink: #912018; --unknown: #64748b; --focus: #2563eb;
  --selected-fill: rgb(37 99 235 / .36);
  all: initial; position: fixed; right: 20px; bottom: 20px; z-index: 2147483000;
  color: var(--ink); font: 14px/1.45 'IBM Plex Sans', "Segoe UI", system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :host {
    --bg: #111827; --surface: #1f2937; --line: #374151; --ink: #f9fafb; --muted: #9ca3af;
    --primary: #60a5fa; --primary-soft: #1e3a8a; --available: #22c55e; --available-ink: #4ade80; --available-soft: #052e16;
    --booked: #f87171; --booked-ink: #fca5a5; --unknown: #9ca3af; --focus: #93c5fd;
    --selected-fill: rgb(96 165 250 / .42);
  }
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
button, input, select { color: inherit; font: inherit; }
button { cursor: pointer; }
button:disabled { opacity: .55; cursor: default; }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
.launcher {
  display: inline-flex; align-items: center; min-height: 46px; padding: 0 18px;
  border: 0; border-radius: 24px; color: #fff; background: var(--primary); font-weight: 600;
  box-shadow: 0 8px 24px rgb(0 0 0 / .22);
}
.panel {
  display: flex; flex-direction: column; width: min(440px, calc(100vw - 32px));
  height: min(760px, calc(100vh - 32px)); overflow: hidden; background: var(--bg);
  border: 1px solid var(--line); border-radius: 18px; box-shadow: 0 18px 56px rgb(0 0 0 / .24);
}
.top { display: flex; align-items: center; justify-content: space-between; min-height: 72px; padding: 0 18px; border-bottom: 1px solid var(--line); }
.brand { display: flex; align-items: center; gap: 11px; }
.brand-mark { display: grid; place-items: center; width: 52px; height: 40px; overflow: hidden; border: 1px solid var(--line); border-radius: 11px; background: #fff; }
.brand-mark img { display: block; width: 48px; height: 36px; object-fit: contain; }
.brand div { display: grid; gap: 0; }
.brand strong { font-size: 16px; letter-spacing: -.2px; }
.brand div span { color: var(--muted); font-size: 12px; }
.close { display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 10px; background: transparent; font-size: 23px; color: var(--muted); }
.close:hover { background: var(--surface); color: var(--ink); }
.body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.controls { display: grid; gap: 13px; padding: 16px 18px; border-bottom: 1px solid var(--line); background: var(--bg); }
.filter-grid, .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.field { display: grid; gap: 5px; min-width: 0; color: var(--muted); font-size: 12px; font-weight: 600; }
.duration-end { grid-column: 1 / -1; margin-top: -8px; color: var(--primary); font-size: 12px; line-height: 1.35; font-weight: 600; font-variant-numeric: tabular-nums; }
input, select {
  width: 100%; min-width: 0; height: 40px; padding: 0 11px; border: 1px solid var(--line);
  border-radius: 9px; background: var(--bg); color: var(--ink); font-size: 14px; color-scheme: light dark;
}
input:hover, select:hover { border-color: var(--muted); }
.search-wrap { position: relative; }
.search-wrap input { padding-left: 35px; }
.search-icon { position: absolute; left: 12px; top: 10px; color: var(--muted); pointer-events: none; }
.custom-duration { margin-top: -3px; }
.results { padding: 16px 18px 24px; }
.results-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.summary { margin: 0; font-size: 18px; line-height: 1.25; font-weight: 700; letter-spacing: -.35px; font-variant-numeric: tabular-nums; }
.summary-sub { margin: 4px 0 0; color: var(--muted); font-size: 12px; }
.live-meta { display: grid; justify-items: end; gap: 6px; flex: none; }
.live-indicator { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--available); }
.live-indicator.data-unknown .live-dot { background: var(--unknown); }
.refresh-btn {
  min-height: 26px; padding: 0 9px; border: 1px solid var(--line); border-radius: 7px;
  background: var(--bg); color: var(--muted); font-size: 11px; font-weight: 600; white-space: nowrap;
}
.refresh-btn:hover { background: var(--surface); color: var(--ink); border-color: var(--muted); }
.result-switch { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; margin: 0 0 14px; padding: 3px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); }
.result-option { min-height: 35px; padding: 0 10px; border: 0; border-radius: 7px; background: transparent; color: var(--muted); font-size: 12px; font-weight: 650; }
.result-option[aria-pressed="true"] { background: var(--primary-soft); color: var(--primary); box-shadow: 0 1px 3px rgb(0 0 0 / .08); }
.info-banner { display: flex; gap: 9px; align-items: flex-start; margin: 0 0 15px; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--primary) 18%, var(--line)); border-radius: 10px; background: var(--primary-soft); color: var(--muted); font-size: 12px; }
.info-banner strong { color: var(--ink); font-weight: 650; }
.unknown-banner { display: grid; gap: 3px; margin: 0 0 13px; padding: 11px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); color: var(--muted); font-size: 12px; }
.unknown-banner strong { color: var(--ink); }
.unknown-banner .button-secondary { margin-top: 5px; }
.timeline-key { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 14px 0 7px; color: var(--muted); font-size: 11px; }
.key-item { display: inline-flex; align-items: center; gap: 5px; }
.key-swatch { width: 9px; height: 9px; border-radius: 3px; background: var(--available); }
.key-swatch.occupied { background: var(--booked); }
.key-swatch.unknown { background: var(--unknown); }
.key-swatch.selected { border: 1px solid var(--primary); background: var(--bg); box-shadow: inset 0 0 0 2px var(--primary-soft); }
.floor-head { display: flex; align-items: center; gap: 8px; margin: 20px 0 5px; }
.floor { flex: 1; display: flex; align-items: center; gap: 8px; margin: 0; color: var(--muted); font-size: 12px; font-weight: 700; letter-spacing: .3px; text-transform: uppercase; }
.floor::after { content: ''; flex: 1; height: 1px; background: var(--line); }
.pin-btn {
  flex: none; min-height: 24px; padding: 0 8px; border: 1px solid var(--line); border-radius: 999px;
  background: var(--bg); color: var(--muted); font-size: 11px; font-weight: 600;
}
.pin-btn:hover { background: var(--surface); color: var(--ink); border-color: var(--muted); }
.pin-btn[aria-pressed="true"] { border-color: var(--primary); background: var(--primary-soft); color: var(--primary); }
.room-card { padding: 14px 0 15px; border-bottom: 1px solid var(--line); }
.room-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.room-name { display: block; font-size: 14px; font-weight: 650; letter-spacing: -.1px; }
.room-meta { display: flex; flex-wrap: wrap; gap: 5px 10px; margin-top: 4px; color: var(--muted); font-size: 12px; }
.room-meta span { white-space: nowrap; }
.room-status { flex: none; padding: 5px 9px; border-radius: 20px; background: var(--available-soft); color: var(--available-ink); font-size: 10px; font-weight: 600; }
.room-status.is-booked { background: color-mix(in srgb, var(--booked) 9%, var(--bg)); color: var(--booked-ink); }
.room-status.is-unknown { background: var(--surface); color: var(--muted); }
.timeline-labels { display: grid; grid-template-columns: 1fr 2fr 1fr; align-items: center; margin-top: 12px; color: var(--muted); font-size: 10px; font-variant-numeric: tabular-nums; }
.timeline-labels span:nth-child(2) { justify-self: center; padding: 3px 8px; border: 1px solid var(--primary); border-radius: 6px; background: var(--primary); color: #fff; font-weight: 600; white-space: nowrap; }
.timeline-labels span:last-child { justify-self: end; }
.availability-track { position: relative; height: 15px; margin-top: 4px; overflow: hidden; border-radius: 8px; background: var(--unknown); box-shadow: inset 0 0 0 1px rgb(0 0 0 / .08); }
.timeline-day-open { position: absolute; inset: 0; background: var(--available); }
.timeline-requested { position: absolute; z-index: 2; top: -1px; bottom: -1px; min-width: 4px; border: 2px solid var(--primary); border-radius: 8px; background: var(--selected-fill); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .82); }
.timeline-booking { position: absolute; z-index: 1; top: 0; bottom: 0; min-width: 2px; background: var(--booked); }
.availability-track.is-unknown { background: repeating-linear-gradient(135deg, var(--surface) 0 5px, var(--unknown) 5px 7px); box-shadow: inset 0 0 0 1px var(--unknown); }
.room-details { margin-top: 7px; color: var(--muted); font-size: 11px; }
.room-details summary { width: fit-content; cursor: pointer; font-weight: 600; }
.room-details p { margin: 5px 0 0; line-height: 1.6; font-variant-numeric: tabular-nums; }
.room-foot { margin-top: 5px; color: var(--muted); font-size: 11px; }
.state { display: grid; gap: 8px; padding: 28px 18px; color: var(--muted); }
.state strong { color: var(--ink); font-size: 15px; }
.state p { margin: 0; }
.state-error { color: var(--bad, #a92a1c); }
.button-secondary { justify-self: start; min-height: 36px; padding: 0 13px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); font-weight: 600; }
.empty { padding: 24px 16px; border: 1px dashed var(--line); border-radius: 12px; text-align: center; }
.empty strong { display: block; margin-bottom: 5px; color: var(--ink); }
.empty p { margin: 0; color: var(--muted); font-size: 12px; }
.suggestions { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; margin-top: 12px; }
.suggestion { min-height: 34px; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); font-size: 12px; font-weight: 600; }
.suggestion:hover { background: var(--surface); }
.status { padding: 10px 16px; border-top: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 12px; }
@media (max-width: 480px) {
  :host { right: 8px; bottom: 8px; }
  .panel { width: calc(100vw - 16px); height: calc(100vh - 16px); border-radius: 15px; }
  .controls { padding: 13px 14px; gap: 11px; }
  .results { padding: 14px; }
  .top { min-height: 60px; padding: 0 14px; }
}
`;
