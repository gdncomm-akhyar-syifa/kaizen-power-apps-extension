(globalThis.Kaizen ??= {}).styles = `
:host {
  --bg: #ffffff; --surface: #f7f9f8; --line: #e3e9e6; --ink: #17221d; --muted: #65736c;
  --accent: #087653; --accent-soft: #e6f4ee; --occupied: #9aa8a1; --focus: #0b8a61;
  all: initial; position: fixed; right: 20px; bottom: 20px; z-index: 2147483000;
  color: var(--ink); font: 14px/1.45 "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :host {
    --bg: #17211c; --surface: #202c25; --line: #34443a; --ink: #eef5f0; --muted: #a6b5ab;
    --accent: #65d5a6; --accent-soft: #203d30; --occupied: #718078; --focus: #7ce4b7;
  }
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
button, input, select { color: inherit; font: inherit; }
button { cursor: pointer; }
button:disabled { opacity: .55; cursor: default; }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
.launcher {
  display: inline-flex; align-items: center; gap: 8px; min-height: 46px; padding: 0 18px;
  border: 0; border-radius: 24px; color: #fff; background: #086b4d; font-weight: 650;
  box-shadow: 0 8px 24px rgb(0 0 0 / .22);
}
.launcher span { font-size: 18px; }
.panel {
  display: flex; flex-direction: column; width: min(440px, calc(100vw - 32px));
  height: min(760px, calc(100vh - 32px)); overflow: hidden; background: var(--bg);
  border: 1px solid var(--line); border-radius: 18px; box-shadow: 0 18px 56px rgb(0 0 0 / .24);
}
.top { display: flex; align-items: center; justify-content: space-between; min-height: 68px; padding: 0 18px; border-bottom: 1px solid var(--line); }
.brand { display: flex; align-items: center; gap: 11px; }
.brand-mark { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 11px; background: var(--accent-soft); color: var(--accent); font-weight: 800; font-size: 18px; }
.brand div { display: grid; gap: 0; }
.brand strong { font-size: 16px; letter-spacing: -.2px; }
.brand div span { color: var(--muted); font-size: 12px; }
.close { display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 10px; background: transparent; font-size: 23px; color: var(--muted); }
.close:hover { background: var(--surface); color: var(--ink); }
.body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.controls { display: grid; gap: 13px; padding: 16px 18px; border-bottom: 1px solid var(--line); background: var(--bg); }
.filter-grid, .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.field { display: grid; gap: 5px; min-width: 0; color: var(--muted); font-size: 12px; font-weight: 600; }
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
.results-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.summary { margin: 0; font-size: 18px; line-height: 1.25; font-weight: 700; letter-spacing: -.35px; font-variant-numeric: tabular-nums; }
.summary-sub { margin: 4px 0 0; color: var(--muted); font-size: 12px; }
.live-indicator { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; color: var(--muted); font-size: 11px; }
.live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
.info-banner { display: flex; gap: 9px; align-items: flex-start; margin: 0 0 15px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); color: var(--muted); font-size: 12px; }
.info-banner strong { color: var(--ink); font-weight: 650; }
.timeline-key { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 14px 0 5px; color: var(--muted); font-size: 11px; }
.key-item { display: inline-flex; align-items: center; gap: 5px; }
.key-swatch { width: 9px; height: 9px; border-radius: 3px; background: var(--accent); }
.key-swatch.occupied { background: var(--occupied); }
.axis { display: flex; justify-content: space-between; margin: 0 0 0 1px; color: var(--muted); font-size: 10px; font-variant-numeric: tabular-nums; }
.floor { display: flex; align-items: center; gap: 8px; margin: 20px 0 5px; color: var(--muted); font-size: 12px; font-weight: 700; letter-spacing: .3px; text-transform: uppercase; }
.floor::after { content: ''; flex: 1; height: 1px; background: var(--line); }
.room-card { padding: 12px 0 13px; border-bottom: 1px solid var(--line); }
.room-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.room-name { display: block; font-size: 14px; font-weight: 650; letter-spacing: -.1px; }
.room-meta { display: flex; flex-wrap: wrap; gap: 5px 10px; margin-top: 4px; color: var(--muted); font-size: 12px; }
.room-meta span { white-space: nowrap; }
.room-status { flex: none; padding: 4px 8px; border-radius: 20px; background: var(--accent-soft); color: var(--accent); font-size: 10px; font-weight: 700; }
.availability-track { position: relative; height: 10px; margin-top: 11px; overflow: hidden; border-radius: 6px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); }
.timeline-requested { position: absolute; top: 0; bottom: 0; min-width: 2px; border-radius: 5px; background: var(--accent); }
.timeline-booking { position: absolute; top: 0; bottom: 0; min-width: 2px; border-radius: 3px; background: var(--occupied); }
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
