(globalThis.Kaizen ??= {}).styles = `
:host {
  --bg: #ffffff; --raised: #f3f5f4; --line: #d9dedc; --ink: #17211d; --soft: #56635d;
  --accent: #0b6b4f; --on-accent: #ffffff; --warn-bg: #fff1cf; --warn-ink: #5d4200;
  --bad: #a92a1c;
  all: initial;
  position: fixed; right: 20px; bottom: 20px; z-index: 2147483000;
  font: 14px/1.45 "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
  color: var(--ink);
}
@media (prefers-color-scheme: dark) {
  :host {
    --bg: #18201d; --raised: #232d29; --line: #38443f; --ink: #edf2f0; --soft: #a5b3ad;
    --accent: #6fd3ae; --on-accent: #08251b; --warn-bg: #44360f; --warn-ink: #ffe3a0;
    --bad: #ff9c8f;
  }
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; }
button:disabled { cursor: default; opacity: .55; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.launcher {
  height: 44px; padding: 0 18px; border: 0; border-radius: 22px;
  background: var(--accent); color: var(--on-accent); font-weight: 600;
  box-shadow: 0 4px 14px rgb(0 0 0 / .25);
}
.panel {
  display: flex; flex-direction: column;
  width: min(400px, calc(100vw - 40px)); height: min(660px, calc(100vh - 40px));
  background: var(--bg); border: 1px solid var(--line); border-radius: 12px;
  box-shadow: 0 12px 40px rgb(0 0 0 / .28); overflow: hidden;
}
.top { display: flex; align-items: center; border-bottom: 1px solid var(--line); padding: 0 8px; }
.tabs { display: flex; flex: 1; overflow-x: auto; }
.tab {
  padding: 13px 12px 11px; border: 0; border-bottom: 2px solid transparent;
  background: none; color: var(--soft); white-space: nowrap;
}
.tab:focus-visible { outline-offset: -3px; }
.tab[aria-selected="true"] { color: var(--ink); font-weight: 600; border-color: var(--accent); }
.close { width: 36px; height: 36px; border: 0; border-radius: 8px; background: none; font-size: 20px; }
.close:hover { background: var(--raised); }
.notice { padding: 9px 16px; background: var(--warn-bg); color: var(--warn-ink); font-size: 13px; }
.body { flex: 1; overflow-y: auto; }
.controls { display: grid; gap: 12px; padding: 16px; border-bottom: 1px solid var(--line); }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.filter-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.custom-duration { margin-top: -4px; }
.room-card { padding: 10px 0 12px; border-bottom: 1px solid var(--line); }
.room-main { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: center; }
.availability-track { position: relative; height: 8px; margin-top: 10px; overflow: hidden; border-radius: 8px; background: var(--raised); }
.timeline-requested { position: absolute; top: 0; bottom: 0; border-radius: 3px; background: var(--accent); opacity: .9; }
.timeline-booking { position: absolute; top: 0; bottom: 0; min-width: 2px; border-radius: 2px; background: var(--soft); opacity: .65; }
.suggestion { margin: 5px 5px 0 0; min-height: 32px; font-size: 12px; }
.empty-help { margin-bottom: 8px; }
.field { display: grid; gap: 4px; font-size: 13px; color: var(--soft); }
input, select {
  width: 100%; min-width: 0; height: 36px; padding: 0 10px; color: var(--ink); font-size: 14px;
  background: var(--bg); border: 1px solid var(--line); border-radius: 8px; color-scheme: light dark;
}
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip {
  height: 34px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px;
  background: var(--bg);
}
.chip:hover { background: var(--raised); }
.chip[aria-pressed="true"] {
  background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600;
}
.results { padding: 14px 16px 20px; }
.summary { margin: 0 0 6px; font-size: 16px; font-weight: 600; }
.floor { margin: 16px 0 0; font-size: 13px; font-weight: 600; color: var(--soft); }
.row {
  display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; align-items: center;
  padding: 10px 0; border-bottom: 1px solid var(--line);
}
.row strong { font-weight: 600; }
.detail { display: block; font-size: 13px; color: var(--soft); font-variant-numeric: tabular-nums; }
.meal { grid-template-columns: 92px 1fr; }
.primary, .plain { min-height: 36px; padding: 0 14px; border-radius: 8px; font-weight: 600; }
.primary { border: 1px solid var(--accent); background: var(--accent); color: var(--on-accent); }
.plain { border: 1px solid var(--line); background: var(--bg); }
.plain:hover { background: var(--raised); }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
.sticky { position: sticky; bottom: 0; padding: 12px 16px; background: var(--bg); border-top: 1px solid var(--line); }
.sticky .primary { width: 100%; min-height: 42px; }
.bad { color: var(--bad); }
.text { padding: 16px; display: grid; gap: 14px; }
.text p, .text ol { margin: 0; }
.text ol { padding-left: 20px; display: grid; gap: 6px; }
.preview {
  margin: 0; max-height: 240px; overflow: auto; padding: 10px; border-radius: 8px;
  background: var(--raised); font: 12px/1.5 Consolas, monospace; white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.status { padding: 10px 16px; border-top: 1px solid var(--line); background: var(--raised); }
@media (max-width: 480px) {
  :host { right: 8px; bottom: 8px; }
  .panel { width: calc(100vw - 16px); height: calc(100vh - 16px); }
  .controls { padding: 12px; gap: 10px; }
  .results { padding: 12px; }
  .filter-grid { grid-template-columns: 1fr 1fr; }
}
`;
