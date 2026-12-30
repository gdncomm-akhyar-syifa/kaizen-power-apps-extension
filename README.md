# Kaizen

A Chrome/Edge extension that adds a small panel to the office Power App:

- **Free rooms**: every free room on every floor in one list, starting from right now.
- **Meals**: fill a week or two in one go, change single days, order everything with one button.
- **Diagnostics**: an optional developer-only recorder for investigating how the app talks to its backend.

 > **Status:** Free rooms reads live data but cannot book yet. Room filters now default to all room types,
> and custom durations are supported. Meals still shows **sample data** only; live ordering is not implemented.
> Diagnostics is hidden by default and can be enabled with `developerMode: true` in your local `config.js`.
> See [NEXT_STEPS.md](NEXT_STEPS.md) for what to build next.

## Install

1. Copy `extension/config.example.js` to `extension/config.js` and fill in the app's details.
   The extension will not load without it.
2. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the `extension` folder.
4. For developer diagnostics only, set `developerMode: true` in your local `extension/config.js` and reload the extension.
4. Open the Power App and click **Rooms & meals** in the bottom right corner.

After changing a file, press reload on the extension card, then reload the app.

## Add a tool

Create `extension/features/<name>.js`, then list it in `manifest.json` before `widget/shell.js`.
It becomes a new tab.

```js
Kaizen.registerFeature({
  id: 'parking',
  title: 'Parking',
  needs: 'parking', // optional: the kind of source it uses
  async render(root, { source, prefs, announce }) {
    root.append(Kaizen.h('p', {}, 'Hello'));
  },
});
```

## Connect real data

Register a source without `isDemo` and it replaces the sample one. Times are epoch milliseconds,
dates are `YYYY-MM-DD`.

| `provides` | Methods |
|---|---|
| `rooms` | `listRooms()` → `[{ id, name, floor, capacity }]`<br>`listBookings({ from, to })` → `[{ roomId, start, end }]`<br>`bookRoom({ roomId, start, end })`, throws if refused |
| `meals` | `listDays({ from, to })` → `[{ date, options: [{ id, name, category }], orderedId, closed }]`<br>`orderMeal({ date, optionId })`, throws if refused |

## Test

`npm test` (Node 22 or newer, nothing to install)
