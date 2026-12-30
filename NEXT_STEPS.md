# Next steps

## Product scope

Kaizen is a **Free Rooms only** browser extension. Meals and Connect/Diagnostics have been removed from the product and source manifest. The extension is read-only: users complete actual reservations in the Power App.

## Current state

| Area | State |
|---|---|
| Live room list | Implemented; verify against the real app |
| Live bookings | Implemented; verify pagination and date boundaries |
| Building and room type filters | Implemented; Sarana Jaya / Office Semarang and Internal / External |
| Room search | Implemented |
| Date, start time, duration and attendee filters | Implemented |
| Custom duration | 15–480 minutes in 15-minute increments |
| Availability timeline | 08:00–18:00 per room; available, booked, unknown, and selected slot states |
| Room booking / cancellation | Not implemented; use the Power App |
| Meals and Connect | Removed from product scope |

## Validation checklist

- [ ] Compare Kaizen with the Power App for multiple dates, times, buildings, and floors.
- [ ] Verify rooms with string/boolean inactive flags are excluded correctly.
- [ ] Verify capacity filtering for rooms with missing or string-valued capacity.
- [ ] Verify bookings at the start/end boundary of a selected slot.
- [ ] Verify bookings before 08:00 and after 18:00 are communicated clearly.
- [ ] Verify custom durations at 15, 135, and 480 minutes.
- [ ] Verify date/time changes, search, and filters do not show stale results.
- [ ] Test keyboard navigation, screen-reader labels, dark mode, and narrow panel sizes.
- [ ] Run `npm test` with Node 22 or newer.

## Important implementation rules

- Never commit `extension/config.js`; it contains local app configuration.
- The page bridge must remain read-only. Sign-in details stay in the Power App page and must never be stored or logged.
- If data is incomplete or cannot be read, show an error instead of guessing that a room is free.
- Do not add room booking writes without an approved, complete flow and explicit product approval.
