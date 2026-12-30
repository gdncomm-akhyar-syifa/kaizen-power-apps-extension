# Next steps

For whoever picks this up next. Start with the [README](README.md) to install it.

## Where things stand

| Part | State |
|---|---|
| Free rooms | Reads live rooms and bookings. Cannot book. Filter defaults and duration UX improved; still needs real-app verification |
| Meals | The planner works, but on sample data. Nothing is really ordered |
| Diagnostics | Optional developer-only recorder, hidden unless `developerMode: true` |
| UI | Usable, needs a proper design pass |

## To do, in this order

### 1. Check Free rooms against the real app

- [ ] Compare a few dates, times and buildings with what the app shows.
- [ ] Check that a room you just booked in the app disappears from the list (allow a minute, as
      bookings are kept for 60 seconds).
- [ ] Check how long the first load takes. The booking list is read page by page, and most pages
      are empty. Do not stop early to save time: a missed page makes a taken room look free.

### 2. Add room booking

Add `bookRoom({ roomId, start, end })` to `extension/data/live-rooms.js`. The **Book** and
**Confirm** buttons already exist and appear once that method does. `bridge/page-hook.js` can only
read today, so it also needs a narrow way to write.

The app does all of this for one booking, in this order:

1. Creates an Outlook event.
2. Adds a row to the booking details list. Its title is a timestamp followed by the room code.
3. Adds a row with the same title to the booking history list, including the Outlook event's id.
4. Updates both rows with a check-in code and the status "Waiting for Checkin".
5. Sends two emails.

Still to work out:

- [ ] What to do when a step fails halfway, so nobody ends up with half a booking.
- [ ] Check the room is still free right before booking.
- [ ] Meeting title, attendees and the snack, coffee and lunch box fields. The app asks for these
      and the widget has no inputs for them yet.
- [ ] The full email and event text. Recordings cut long text at 400 characters.
- [ ] Who the second email goes to.
- [ ] How cancelling works. It has not been recorded.

Ask the app's owner first if possible. One flow on their side that does all five steps would be
much safer than repeating them here.

### 3. Connect meals

**Do not switch away from the demo source until the ordering and cancellation flows have been safely recorded.** The current recordings cover reads on app startup only; they do not establish the write payloads or failure behaviour.

Write `extension/data/live-meals.js` with `provides: 'meals'` (methods are in the README), and swap
it for `demo-meals.js` in `manifest.json`.

- [ ] Record ordering lunch for two different days, and cancelling one. Only the reads that happen
      when the app opens have been recorded so far.
- [ ] The menu list has one row per dish: date, vendor, dish and zone. An order seems to pick a
      vendor for a day, not a dish, so group the rows by date and vendor.
- [ ] An order also stores a floor and a wing, so the widget needs to ask for them once and
      remember them.
- [ ] Respect the cut-off time. The app reads it from a settings list, one entry per weekday.
- [ ] Leave out cancelled orders when showing what is already ordered.

### 4. Polish the UI

The first pass now includes all-room defaults for building/type filters, compact filter layout, custom meeting durations (15–480 minutes), clearer no-results suggestions, and a requested-slot availability indicator. The UI still needs visual and accessibility verification in Chrome/Edge.

The current look is a working draft. It needs a better, more polished design.

- [ ] The filters take up about half the panel in Free rooms. Make them compact so more rooms show
      without scrolling.
- [ ] The length buttons wrap onto a second line. Consider start and end times instead.
- [ ] Show each room's day as a small timeline, so near misses are easy to spot.
- [ ] Suggest the next free time when nothing is free.
- [ ] Better loading, empty and error states.
- [ ] Match the Power App's look, and use the same language as the app where it helps.
- [ ] Check small screens, keyboard use and screen readers.
- [ ] Add an extension icon.

### Later ideas

- Desk booking. The app has a desk list, but nobody has looked at how it works yet.
- Favourite rooms, and repeating a previous booking.
- Browser tests. Only the logic is tested in this repository.

## Rules worth keeping

- **Never commit `extension/config.js` or a recording.** Both are ignored by git. Recordings can
  contain colleagues' names and booking codes even after cleaning, so do not share them either.
- **Sign-in details stay in the page.** `page-hook.js` borrows them from the app's own calls. They
  must never be stored, logged or sent to the rest of the extension.
- **Show an error rather than a guess.** If part of the data is missing, do not show a list.
- **Test bookings are real.** Cancel them afterwards.
- Check with IT before sharing the extension with colleagues.
