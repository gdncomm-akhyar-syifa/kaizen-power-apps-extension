# Kaizen Free Rooms

A Chrome/Edge extension that adds a focused, read-only room availability panel to the office Power App.

## What it does

- Reads live room and booking data from the Power App.
- Shows available rooms across floors.
- Filters between Sarana Jaya and Office Semarang, and between Internal and External rooms.
- Searches room names and floors.
- Excludes floor 2 rooms that do not appear in the Power App room list.
- Filters by meeting date, start time, duration (including custom 15-minute increments), and attendee count.
- Shows the calculated meeting end time beside duration, including custom durations.
- Defaults to rooms available for the selected meeting, with an **All rooms** view for exploring the day.
- Shows each room's 08:00–18:00 availability, booked periods, selected meeting window, and unknown data state.
- Uses the Blibli Extension logo in the room finder header.
- Bundles IBM Plex Sans for consistent typography, under the SIL Open Font License (`extension/assets/OFL-IBM-Plex-Sans.txt`).

Kaizen does not create or cancel reservations. Complete the booking in the Power App.

> **Status:** Room availability is read-only and still needs verification against the real app across different dates, buildings, and time ranges.

## Install

1. Copy `extension/config.example.js` to `extension/config.js` and fill in the app's details. The extension will not load without it.
2. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the `extension` folder.
4. Open the Power App and click **Free rooms** in the bottom right corner.

After changing a file, press Reload on the extension card, then reload the Power App.

## Data source

The extension reads the same room and booking lists used by the Power App. Authentication remains in the page; sign-in details are not stored by the extension. The bridge is read-only.

## Test

`npm test` (Node 22 or newer, nothing to install).
