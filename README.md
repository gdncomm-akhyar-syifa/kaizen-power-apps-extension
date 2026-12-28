# Kaizen

A Chrome/Edge extension that adds a small panel to the office Power App:

- **Free rooms**: every free room on every floor in one list, starting from right now.
- **Meals**: fill a week or two in one go, change single days, order everything with one button.
- **Connect**: records how the app talks to its backend, with sign-in details removed.

> **Status:** early work in progress. The code is not in this repository yet, and rooms and
> meals use **sample data** until real sources are added (see below).

## Install

1. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and pick the `extension` folder.
3. Open the Power App and click **Rooms & meals** in the bottom right corner.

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
