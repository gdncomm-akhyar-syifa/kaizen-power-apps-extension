(() => {
  const K = (globalThis.Kaizen ??= {});
  const { h } = K;
  const { at, isoDate, addDays, timeOf, roundDown } = K.dates;
  const DURATIONS = [[30, '30 min'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [240, '4 hours']];
  const DAY_START = '08:00';
  const DAY_END = '18:00';

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = h('textarea', { value: text });
      area.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      if (!ok) throw new Error('clipboard unavailable');
    }
  };

  const isSameFloor = (floor, homeFloor) =>
    homeFloor != null && homeFloor !== '' && String(floor) === String(homeFloor);

  K.registerFeature({
    id: 'rooms',
    title: 'Free rooms',
    needs: 'rooms',

    async render(root, { source, prefs, announce = () => {} }) {
      const now = roundDown(Date.now(), 15);
      const state = {
        date: isoDate(new Date(now)),
        time: timeOf(now),
        minutes: await prefs.get('rooms.minutes', 60),
        people: await prefs.get('rooms.people', 1),
        building: await prefs.get('rooms.building.v2', 'Sarana Jaya'),
        type: await prefs.get('rooms.type.v2', 'Internal'),
        homeFloor: await prefs.get('rooms.homeFloor', null),
        search: '',
        resultMode: 'available',
      };
      const results = h('div', { class: 'results', 'aria-live': 'polite' });
      const filters = h('div', { class: 'filter-grid' });
      let latest = 0;
      let allRooms = [];

      const duration = h('select', { 'aria-label': 'Meeting duration' },
        ...DURATIONS.map(([value, label]) => h('option', { value: String(value) }, label)),
        h('option', { value: 'custom' }, 'Custom…'));
      duration.value = DURATIONS.some(([value]) => value === state.minutes) ? String(state.minutes) : 'custom';

      const customInput = h('input', {
        type: 'number', min: 15, max: 480, step: 15, value: state.minutes,
        'aria-label': 'Custom duration in minutes',
      });
      const customDuration = h('label', { class: 'field custom-duration', hidden: duration.value !== 'custom' },
        'Custom duration · minutes', customInput);

      const dateInput = h('input', { type: 'date', value: state.date, 'aria-label': 'Meeting date' });
      const timeInput = h('input', { type: 'time', step: 900, value: state.time, 'aria-label': 'Start time' });
      const peopleInput = h('input', { type: 'number', min: 1, max: 100, value: state.people, 'aria-label': 'Number of people' });
      const searchInput = h('input', { type: 'search', placeholder: 'Search room name or floor…', 'aria-label': 'Search rooms' });
      const search = h('div', { class: 'search-wrap' },
        h('span', { class: 'search-icon', 'aria-hidden': 'true' }, '⌕'), searchInput);

      const save = (key, value) => { prefs.set(key, value); };
      const refresh = async ({ force = false } = {}) => {
        const run = ++latest;
        if (force) source.clearCache?.();
        const start = at(state.date, state.time);
        const end = start + state.minutes * 60000;
        results.replaceChildren(h('div', { class: 'state', role: 'status' },
          h('strong', {}, force ? 'Refreshing rooms…' : 'Finding available rooms…'),
          h('p', {}, 'Checking room capacity and existing bookings.')));
        try {
          const dayEnd = at(addDays(state.date, 1), '00:00');
          const [roomResult, bookingResult] = await Promise.allSettled([
            source.listRooms(),
            source.listBookings({ from: start, to: Math.max(dayEnd, end) }),
          ]);
          if (run !== latest) return;
          if (roomResult.status === 'rejected') throw roomResult.reason;
          allRooms = roomResult.value;
          const bookings = bookingResult.status === 'fulfilled' ? bookingResult.value : null;
          renderFilters(allRooms);
          const filtered = allRooms.filter((room) =>
            String(room.building ?? '') === state.building &&
            String(room.type ?? '') === state.type &&
            (!state.search || `${room.name} ${room.floor ?? ''} ${room.building ?? ''}`.toLowerCase().includes(state.search)));
          const suitable = filtered.filter((room) => room.capacity == null || room.capacity >= state.people);
          const free = bookings
            ? K.freeRooms({ rooms: suitable, bookings, start, end, minCapacity: state.people, homeFloor: state.homeFloor })
            : [];
          const updatedAt = bookingResult.status === 'fulfilled' ? (source.lastUpdated?.() ?? Date.now()) : null;
          renderResults(free, suitable, bookings, start, end, bookingResult.status === 'rejected', updatedAt);
          if (force) announce('Rooms refreshed');
        } catch (error) {
          if (run !== latest) return;
          results.replaceChildren(h('div', { class: 'state state-error' },
            h('strong', {}, 'Rooms could not be loaded'),
            h('p', {}, error.message),
            h('button', { class: 'button-secondary', onclick: () => refresh({ force: true }) }, 'Try again')));
        }
      };

      const renderFilters = () => {
        const makeSelect = (key, label, values) => {
          const select = h('select', { 'aria-label': label },
            ...values.map((value) => h('option', { value }, value)));
          select.value = values.includes(state[key]) ? state[key] : values[0];
          if (select.value !== state[key]) {
            state[key] = select.value;
            save(`rooms.${key}.v2`, state[key]);
          }
          select.onchange = () => {
            state[key] = select.value;
            save(`rooms.${key}.v2`, state[key]);
            refresh();
          };
          return h('label', { class: 'field' }, label, select);
        };
        filters.replaceChildren(
          makeSelect('building', 'Building', ['Sarana Jaya', 'Office Semarang']),
          makeSelect('type', 'Room type', ['Internal', 'External']),
        );
      };

      const renderResults = (free, filtered, bookings, start, end, bookingsUnknown, updatedAt) => {
        const rerender = () => renderResults(free, filtered, bookings, start, end, bookingsUnknown, updatedAt);
        const slot = `${timeOf(start)}–${timeOf(end)}`;
        const rooms = state.resultMode === 'available' ? free.map((entry) => entry.room) : filtered;
        const freeById = new Map(free.map((entry) => [entry.room.id, entry]));
        const heading = h('div', { class: 'results-head' },
          h('div', {},
            h('p', { class: 'summary' }, bookingsUnknown ? 'Availability unavailable' :
              `${rooms.length} ${rooms.length === 1 ? 'room' : 'rooms'} ${state.resultMode === 'available' ? 'available' : 'shown'}`),
            h('p', { class: 'summary-sub' }, `${state.date} · ${slot} · ${state.people} ${state.people === 1 ? 'person' : 'people'}`)),
          h('div', { class: 'live-meta' },
            h('span', { class: `live-indicator${bookingsUnknown ? ' data-unknown' : ''}` },
              h('i', { class: 'live-dot' }),
              bookingsUnknown ? 'Data unavailable' : updatedAt ? `Updated ${timeOf(updatedAt)}` : 'Live data'),
            h('button', {
              type: 'button',
              class: 'refresh-btn',
              'aria-label': 'Refresh rooms and bookings',
              onclick: () => refresh({ force: true }),
            }, '↻ Refresh')));
        const modeSwitch = h('div', { class: 'result-switch', role: 'group', 'aria-label': 'Room results' },
          ...[['available', 'Available rooms'], ['all', 'All rooms']].map(([mode, label]) =>
            h('button', {
              type: 'button', class: 'result-option', 'aria-pressed': String(state.resultMode === mode),
              onclick: () => { state.resultMode = mode; rerender(); },
            }, label)));
        const children = [heading, modeSwitch,
          h('div', { class: 'info-banner' },
            h('span', { 'aria-hidden': 'true' }, 'ⓘ'),
            h('span', {}, h('strong', {}, 'Booking happens in Power App. '), 'Kaizen helps you find a free room; it does not create reservations.'))];

        if (bookingsUnknown) {
          children.push(h('div', { class: 'unknown-banner', role: 'status' },
            h('strong', {}, 'Booking data could not be confirmed.'),
            h('span', {}, 'Room timelines are marked unknown until live data is available.'),
            h('button', { class: 'button-secondary', onclick: () => refresh({ force: true }) }, 'Try again')));
        }

        if (state.resultMode === 'available' && !bookingsUnknown && !free.length) {
          const suggestions = [30, 60, 90].filter((minutes) => minutes < state.minutes);
          const empty = h('div', { class: 'empty' },
            h('strong', {}, filtered.length ? 'No rooms match this time and capacity' : 'No rooms match these filters'),
            h('p', {}, 'Try a shorter meeting, fewer attendees, or another time.'));
          if (suggestions.length) {
            empty.append(h('div', { class: 'suggestions' }, ...suggestions.map((minutes) =>
              h('button', { class: 'suggestion', onclick: () => setDuration(minutes) }, `Try ${minutes} min`))));
          }
          children.push(empty);
          results.replaceChildren(...children);
          return;
        }
        if (bookingsUnknown && state.resultMode === 'available') {
          children.push(h('div', { class: 'empty' },
            h('strong', {}, 'No rooms can be confirmed yet'),
            h('p', {}, 'Retry when the Power App room data is available.')));
          results.replaceChildren(...children);
          return;
        }
        if (!rooms.length) {
          children.push(h('div', { class: 'empty' },
            h('strong', {}, 'No rooms match these filters'),
            h('p', {}, 'Choose another building or room type, or search a different name.')));
          results.replaceChildren(...children);
          return;
        }

        appendTimeline(children, rooms, bookings, freeById, start, end, bookingsUnknown, rerender);
        results.replaceChildren(...children);
      };

      const appendTimeline = (children, rooms, bookings, freeById, start, end, bookingsUnknown, rerender) => {
        children.push(h('div', { class: 'timeline-key' },
          h('span', { class: 'key-item' }, h('i', { class: 'key-swatch' }), 'Available'),
          h('span', { class: 'key-item' }, h('i', { class: 'key-swatch occupied' }), 'Booked'),
          h('span', { class: 'key-item' }, h('i', { class: 'key-swatch unknown' }), 'Unknown'),
          h('span', { class: 'key-item' }, h('i', { class: 'key-swatch selected' }), 'Selected time')));
        const sorted = [...rooms].sort((a, b) =>
          Number(isSameFloor(b.floor, state.homeFloor)) - Number(isSameFloor(a.floor, state.homeFloor)) ||
          String(a.floor).localeCompare(String(b.floor), 'en', { numeric: true }) ||
          (a.capacity ?? 0) - (b.capacity ?? 0) ||
          a.name.localeCompare(b.name, 'en', { numeric: true }));
        const grouped = new Map();
        for (const room of sorted) {
          const floor = room.floor ?? 'Other';
          if (!grouped.has(floor)) grouped.set(floor, []);
          grouped.get(floor).push(room);
        }
        for (const [floor, entries] of grouped) {
          const pinned = isSameFloor(floor, state.homeFloor);
          children.push(h('div', { class: 'floor-head' },
            h('h3', { class: 'floor' }, `Floor ${floor}`),
            h('button', {
              type: 'button',
              class: 'pin-btn',
              'aria-pressed': String(pinned),
              'aria-label': pinned ? `Unpin floor ${floor}` : `Pin floor ${floor} to top`,
              onclick: () => {
                state.homeFloor = pinned ? null : floor;
                save('rooms.homeFloor', state.homeFloor);
                announce(pinned ? `Unpinned floor ${floor}` : `Pinned floor ${floor} to top`);
                rerender();
              },
            }, pinned ? 'Pinned' : 'Pin')));
          for (const room of entries) children.push(roomCard(room, freeById.get(room.id), bookings, start, end, bookingsUnknown));
        }
      };

      const roomCard = (room, freeEntry, bookings, start, end, bookingsUnknown) => {
        const dayStart = at(isoDate(new Date(start)), DAY_START);
        const dayEnd = at(isoDate(new Date(start)), DAY_END);
        const span = dayEnd - dayStart;
        const position = (value) => Math.max(0, Math.min(100, ((value - dayStart) / span) * 100));
        const roomBookings = (bookings ?? []).filter((booking) =>
          booking.roomId === room.id && booking.end > dayStart && booking.start < dayEnd);
        const selectedFree = Boolean(freeEntry);
        const nextFree = selectedFree ? null : roomBookings
          .filter((booking) => booking.start < end && booking.end > start)
          .reduce((latestEnd, booking) => Math.max(latestEnd, booking.end), start);
        const openRanges = [];
        let cursor = dayStart;
        for (const booking of [...roomBookings].sort((a, b) => a.start - b.start)) {
          const busyStart = Math.max(dayStart, booking.start);
          const busyEnd = Math.min(dayEnd, booking.end);
          if (busyStart > cursor) openRanges.push([cursor, busyStart]);
          cursor = Math.max(cursor, busyEnd);
        }
        if (cursor < dayEnd) openRanges.push([cursor, dayEnd]);
        const timeline = h('div', {
          class: `availability-track${bookingsUnknown ? ' is-unknown' : ''}`,
          role: 'img',
          'aria-label': `${room.name}: ${bookingsUnknown ? 'availability unknown' : selectedFree ? 'selected time is available' : 'booked during the selected time'}; selected ${timeOf(start)} to ${timeOf(end)}; timeline from 08:00 to 18:00`,
        },
        !bookingsUnknown && h('span', { class: 'timeline-day-open' }),
        ...roomBookings.map((booking) => h('span', {
          class: 'timeline-booking',
          style: `left:${position(Math.max(dayStart, booking.start))}%;width:${Math.max(.5, position(Math.min(dayEnd, booking.end)) - position(Math.max(dayStart, booking.start)))}%`,
        })),
        h('span', {
          class: 'timeline-requested',
          style: `left:${position(start)}%;width:${Math.max(.5, position(end) - position(start))}%`,
        }));
        const meta = [
          room.capacity == null ? null : `${room.capacity} seats`,
          room.building || null,
          bookingsUnknown ? 'Availability unknown' : selectedFree && freeEntry.freeUntil ? `Free until ${timeOf(freeEntry.freeUntil)}` : selectedFree ? 'Free for the rest of the day' : nextFree > start ? `Free after ${timeOf(nextFree)}` : null,
        ].filter(Boolean);
        const status = bookingsUnknown ? 'Unknown' : selectedFree ? 'Available' : 'Booked';
        let copiedTimer;
        const copyButton = h('button', {
          type: 'button',
          class: 'copy-btn',
          'aria-label': `Copy ${room.name}`,
          onclick: async () => {
            try {
              await copyText(room.name);
              copyButton.textContent = 'Copied';
              copyButton.dataset.copied = 'true';
              announce(`Copied ${room.name}`);
              clearTimeout(copiedTimer);
              copiedTimer = setTimeout(() => {
                copyButton.textContent = 'Copy';
                delete copyButton.dataset.copied;
              }, 1500);
            } catch {
              announce(`Could not copy ${room.name}`);
            }
          },
        }, 'Copy');
        return h('article', { class: 'room-card' },
          h('div', { class: 'room-heading' },
            h('div', {},
              h('strong', { class: 'room-name' }, room.name),
              h('div', { class: 'room-meta' }, ...meta.map((item) => h('span', {}, item)))),
            h('span', { class: `room-status${bookingsUnknown ? ' is-unknown' : selectedFree ? '' : ' is-booked'}` }, status)),
          h('div', { class: 'timeline-labels', 'aria-hidden': 'true' },
            h('span', {}, '08:00'), h('span', {}, `${timeOf(start)}–${timeOf(end)} selected`), h('span', {}, '18:00')),
          timeline,
          h('div', { class: 'room-footer' },
            h('details', { class: 'room-details' },
              h('summary', {}, 'Open periods'),
              h('p', {}, bookingsUnknown ? 'Schedule unavailable' : openRanges.length
                ? openRanges.map(([from, to]) => `${timeOf(from)}–${timeOf(to)}`).join(' · ')
                : 'No open time between 08:00 and 18:00')),
            copyButton));
      };

      const setDuration = (minutes) => {
        state.minutes = minutes;
        duration.value = String(minutes);
        customDuration.hidden = true;
        customInput.value = String(minutes);
        save('rooms.minutes', minutes);
        refresh();
      };

      duration.onchange = () => {
        if (duration.value === 'custom') {
          customDuration.hidden = false;
          customInput.focus();
        } else setDuration(Number(duration.value));
      };
      customInput.onchange = () => {
        const value = Number(customInput.value);
        if (!Number.isInteger(value) || value < 15 || value > 480 || value % 15 !== 0) {
          customInput.setCustomValidity('Enter 15–480 minutes in 15-minute increments.');
          customInput.reportValidity();
          return;
        }
        customInput.setCustomValidity('');
        setDuration(value);
      };
      dateInput.onchange = () => { if (dateInput.value) { state.date = dateInput.value; refresh(); } };
      timeInput.onchange = () => { if (timeInput.value) { state.time = timeInput.value; refresh(); } };
      peopleInput.onchange = () => {
        state.people = Math.max(1, Math.min(100, Number(peopleInput.value) || 1));
        peopleInput.value = state.people;
        save('rooms.people', state.people);
        refresh();
      };
      searchInput.oninput = () => {
        state.search = searchInput.value.trim().toLowerCase();
        refresh();
      };

      root.append(
        h('div', { class: 'controls' },
          filters,
          h('div', { class: 'pair' },
            h('label', { class: 'field' }, 'Date', dateInput),
            h('label', { class: 'field' }, 'Start time', timeInput)),
          h('div', { class: 'pair' },
            h('label', { class: 'field' }, 'Duration', duration),
            h('label', { class: 'field' }, 'People', peopleInput)),
          customDuration,
          h('label', { class: 'field' }, 'Find a room', search)),
        results,
      );
      await refresh();
    },
  });
})();
