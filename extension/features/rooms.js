(() => {
  const K = (globalThis.Kaizen ??= {});
  const { h } = K;
  const { at, isoDate, addDays, timeOf, roundDown } = K.dates;
  const DURATIONS = [[30, '30 min'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [240, '4 hours']];
  const DAY_START = '08:00';
  const DAY_END = '18:00';

  K.registerFeature({
    id: 'rooms',
    title: 'Free rooms',
    needs: 'rooms',

    async render(root, { source, prefs }) {
      const now = roundDown(Date.now(), 15);
      const state = {
        date: isoDate(new Date(now)),
        time: timeOf(now),
        minutes: await prefs.get('rooms.minutes', 60),
        people: await prefs.get('rooms.people', 1),
        building: await prefs.get('rooms.building.v2', ''),
        type: await prefs.get('rooms.type.v2', ''),
        search: '',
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
      const refresh = async () => {
        const run = ++latest;
        const start = at(state.date, state.time);
        const end = start + state.minutes * 60000;
        results.replaceChildren(h('div', { class: 'state', role: 'status' },
          h('strong', {}, 'Finding available rooms…'),
          h('p', {}, 'Checking room capacity and existing bookings.')));
        try {
          const dayEnd = at(addDays(state.date, 1), '00:00');
          const [rooms, bookings] = await Promise.all([
            source.listRooms(),
            source.listBookings({ from: start, to: Math.max(dayEnd, end) }),
          ]);
          if (run !== latest) return;
          allRooms = rooms;
          renderFilters(rooms);
          const filtered = rooms.filter((room) =>
            (!state.building || String(room.building ?? '') === state.building) &&
            (!state.type || String(room.type ?? '') === state.type) &&
            (!state.search || `${room.name} ${room.floor ?? ''} ${room.building ?? ''}`.toLowerCase().includes(state.search)));
          const free = K.freeRooms({ rooms: filtered, bookings, start, end, minCapacity: state.people });
          renderResults(free, filtered, bookings, start, end);
        } catch (error) {
          if (run !== latest) return;
          results.replaceChildren(h('div', { class: 'state state-error' },
            h('strong', {}, 'Rooms could not be loaded'),
            h('p', {}, error.message),
            h('button', { class: 'button-secondary', onclick: refresh }, 'Try again')));
        }
      };

      const renderFilters = (rooms) => {
        const makeSelect = (key, label, allLabel) => {
          const values = [...new Set(rooms.map((room) => room[key]).filter((value) => value != null && String(value).trim()).map(String))].sort();
          if (!values.length) return null;
          const select = h('select', { 'aria-label': label },
            h('option', { value: '' }, allLabel),
            ...values.map((value) => h('option', { value }, value)));
          select.value = values.includes(state[key]) ? state[key] : '';
          if (select.value !== state[key]) state[key] = '';
          select.onchange = () => {
            state[key] = select.value;
            save(`rooms.${key}.v2`, state[key]);
            refresh();
          };
          return h('label', { class: 'field' }, label, select);
        };
        filters.replaceChildren(
          ...[makeSelect('building', 'Building', 'All buildings'), makeSelect('type', 'Room type', 'All room types')].filter(Boolean),
        );
        filters.hidden = !filters.children.length;
      };

      const renderResults = (free, filtered, bookings, start, end) => {
        const slot = `${timeOf(start)}–${timeOf(end)}`;
        const heading = h('div', { class: 'results-head' },
          h('div', {},
            h('p', { class: 'summary' }, `${free.length} ${free.length === 1 ? 'room' : 'rooms'} available`),
            h('p', { class: 'summary-sub' }, `${state.date} · ${slot} · ${state.people} ${state.people === 1 ? 'person' : 'people'}`)),
          h('span', { class: 'live-indicator' }, h('i', { class: 'live-dot' }), 'Live data'));
        const children = [heading,
          h('div', { class: 'info-banner' },
            h('span', { 'aria-hidden': 'true' }, 'ⓘ'),
            h('span', {}, h('strong', {}, 'Booking happens in Power App. '), 'Kaizen helps you find a free room; it does not create reservations.'))];

        if (!free.length) {
          const suggestions = [30, 60, 90].filter((minutes) => minutes < state.minutes);
          const empty = h('div', { class: 'empty' },
            h('strong', {}, filtered.length ? 'No rooms match this time and capacity' : 'No rooms match these filters'),
            h('p', {}, 'Try a shorter meeting, fewer attendees, another time, or clear a filter.'));
          if (suggestions.length) {
            empty.append(h('div', { class: 'suggestions' }, ...suggestions.map((minutes) =>
              h('button', { class: 'suggestion', onclick: () => setDuration(minutes) }, `Try ${minutes} min`))));
          }
          children.push(empty);
          results.replaceChildren(...children);
          return;
        }

        children.push(
          h('div', { class: 'timeline-key' },
            h('span', { class: 'key-item' }, h('i', { class: 'key-swatch' }), 'Selected time'),
            h('span', { class: 'key-item' }, h('i', { class: 'key-swatch occupied' }), 'Existing booking')),
          h('div', { class: 'axis', 'aria-hidden': 'true' },
            h('span', {}, DAY_START), h('span', {}, '13:00'), h('span', {}, DAY_END)));
        const grouped = new Map();
        for (const entry of free) {
          const floor = entry.room.floor ?? 'Other';
          if (!grouped.has(floor)) grouped.set(floor, []);
          grouped.get(floor).push(entry);
        }
        for (const [floor, entries] of grouped) {
          children.push(h('h3', { class: 'floor' }, `Floor ${floor}`));
          for (const entry of entries) children.push(roomCard(entry, bookings, start, end));
        }
        results.replaceChildren(...children);
      };

      const roomCard = ({ room, freeUntil }, bookings, start, end) => {
        const dayStart = at(isoDate(new Date(start)), DAY_START);
        const dayEnd = at(isoDate(new Date(start)), DAY_END);
        const span = dayEnd - dayStart;
        const position = (value) => Math.max(0, Math.min(100, ((value - dayStart) / span) * 100));
        const roomBookings = bookings.filter((booking) =>
          booking.roomId === room.id && booking.end > dayStart && booking.start < dayEnd);
        const timeline = h('div', {
          class: 'availability-track',
          role: 'img',
          'aria-label': `${room.name}: selected time ${timeOf(start)} to ${timeOf(end)} is available; existing bookings are shown in grey from 08:00 to 18:00`,
        },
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
          freeUntil ? `Free until ${timeOf(freeUntil)}` : 'Free for the rest of the day',
        ].filter(Boolean);
        return h('article', { class: 'room-card' },
          h('div', { class: 'room-heading' },
            h('div', {},
              h('strong', { class: 'room-name' }, room.name),
              h('div', { class: 'room-meta' }, ...meta.map((item) => h('span', {}, item)))),
            h('span', { class: 'room-status' }, 'Available')),
          timeline,
          h('div', { class: 'room-foot' }, '08:00', ' — ', '18:00'));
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
