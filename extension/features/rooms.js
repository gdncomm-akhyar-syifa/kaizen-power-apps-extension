(() => {
  const K = (globalThis.Kaizen ??= {});
  const { h } = K;
  const { at, isoDate, addDays, timeOf, roundDown } = K.dates;

  const DURATIONS = [[30, '30 min'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [240, '4 hours']];

  K.registerFeature({
    id: 'rooms',
    title: 'Free rooms',
    needs: 'rooms',

    async render(root, { source, prefs, announce }) {
      const now = roundDown(Date.now(), 15);
      const state = {
        date: isoDate(new Date(now)),
        time: timeOf(now),
        minutes: await prefs.get('rooms.minutes', 60),
        people: await prefs.get('rooms.people', 1),
        // v2 keys deliberately clear the old implicit "Internal" filter. Start with all rooms.
        building: await prefs.get('rooms.building.v2', ''),
        type: await prefs.get('rooms.type.v2', ''),
        custom: false,
      };
      const results = h('div', { class: 'results' });
      const filters = h('div', { class: 'filter-grid' });
      let latest = 0;

      const refresh = async () => {
        const run = ++latest;
        const start = at(state.date, state.time);
        const end = start + state.minutes * 60000;
        const slow = setTimeout(() => {
          if (run === latest) results.replaceChildren(h('p', { role: 'status' }, 'Loading rooms…'));
        }, 200);
        try {
          const dayEnd = at(addDays(state.date, 1), '00:00');
          const [rooms, bookings] = await Promise.all([
            source.listRooms(),
            source.listBookings({ from: start, to: Math.max(dayEnd, end) }),
          ]);
          if (run !== latest) return;
          showFilters(rooms);
          const wanted = rooms.filter((room) =>
            (!state.building || String(room.building ?? '') === state.building) &&
            (!state.type || String(room.type ?? '') === state.type));
          const free = K.freeRooms({
            rooms: wanted, bookings, start, end, minCapacity: state.people,
          });
          show(free, wanted, bookings, start, end);
        } catch (error) {
          if (run !== latest) return;
          results.replaceChildren(
            h('p', { class: 'bad' }, `Could not load rooms: ${error.message}`),
            h('button', { class: 'plain', onclick: refresh }, 'Try again'),
          );
        } finally {
          clearTimeout(slow);
        }
      };

      const showFilters = (rooms) => {
        const picker = (key, label, allLabel) => {
          const names = [...new Set(rooms.map((r) => r[key]).filter((v) => v != null && String(v).trim() !== '').map(String))].sort();
          if (!names.length) return null;
          const select = h('select', {
            onchange: () => {
              state[key] = select.value;
              prefs.set(`rooms.${key}.v2`, select.value);
              refresh();
            },
          },
          h('option', { value: '' }, allLabel),
          names.map((name) => h('option', { value: name }, name)));
          select.value = names.includes(state[key]) ? state[key] : '';
          if (select.value !== state[key]) state[key] = '';
          return h('label', { class: 'field' }, label, select);
        };
        filters.replaceChildren(
          ...[picker('building', 'Building', 'All buildings'), picker('type', 'Room type', 'All room types')].filter(Boolean),
        );
        filters.hidden = !filters.children.length;
      };

      const show = (free, wanted, bookings, start, end) => {
        const slot = `${timeOf(start)}–${timeOf(end)}`;
        const floors = Map.groupBy(free, ({ room }) => room.floor ?? 'Other');
        const summary = h('p', { class: 'summary' }, free.length
          ? `${free.length} ${free.length === 1 ? 'room' : 'rooms'} available · ${slot}`
          : `No rooms available · ${slot}`);
        const children = [summary];
        if (!free.length) {
          children.push(h('p', { class: 'detail empty-help' }, 'Try a shorter duration, reduce the number of people, or choose another time.'));
          for (const minutes of [30, 60, 90]) {
            if (minutes >= state.minutes) continue;
            children.push(h('button', {
              class: 'plain suggestion',
              onclick: () => { state.minutes = minutes; state.custom = false; duration.value = String(minutes); customDuration.hidden = true; prefs.set('rooms.minutes', minutes); refresh(); },
            }, `Try ${minutes} min instead`));
          }
        }
        if (free.length && !source.bookRoom) {
          children.push(h('p', { class: 'detail' }, 'Kaizen cannot book yet. Book the room in the Power App.'));
        }
        for (const [floor, list] of floors) {
          children.push(h('h3', { class: 'floor' }, `Floor ${floor}`));
          for (const entry of list) children.push(roomRow(entry, bookings, start, end));
        }
        results.replaceChildren(...children);
      };

      const roomRow = ({ room, freeUntil }, bookings, start, end) => {
        const slot = `${timeOf(start)}–${timeOf(end)}`;
        const button = source.bookRoom ? h('button', {
          class: 'plain',
          'aria-label': `Book ${room.name}`,
          onclick: async () => {
            if (button.dataset.armed !== 'yes') {
              button.dataset.armed = 'yes';
              button.className = 'primary';
              button.textContent = 'Confirm';
              button.setAttribute('aria-label', `Confirm booking ${room.name}, ${slot}`);
              return;
            }
            button.disabled = true;
            try {
              await source.bookRoom({ roomId: room.id, start, end });
              announce(source.isDemo ? `Sample only: ${room.name} was not really booked` : `Booked ${room.name}, ${slot}`);
            } catch (error) {
              announce(`${room.name} was not booked: ${error.message}`);
            }
            refresh();
          },
        }, 'Book') : null;
        const seats = room.capacity == null ? '' : `${room.capacity} seats · `;
        const until = freeUntil ? `free until ${timeOf(freeUntil)}` : 'free for the rest of the day';
        const date = isoDate(new Date(start));
        const dayStart = at(date, '08:00');
        const dayEnd = at(date, '18:00');
        const dayLength = dayEnd - dayStart;
        const position = (time) => Math.max(0, Math.min(100, ((time - dayStart) / dayLength) * 100));
        const roomBookings = bookings.filter((booking) => booking.roomId === room.id && booking.end > dayStart && booking.start < dayEnd);
        const timeline = h('div', { class: 'availability-track', role: 'img', 'aria-label': `${room.name}: requested slot ${slot} is free; other bookings shown across 08:00 to 18:00` },
          h('span', { class: 'timeline-requested', style: `left:${position(start)}%;width:${Math.max(0, position(end) - position(start))}%` }),
          ...roomBookings.map((booking) => h('span', {
            class: 'timeline-booking',
            style: `left:${position(Math.max(dayStart, booking.start))}%;width:${Math.max(0.5, position(Math.min(dayEnd, booking.end)) - position(Math.max(dayStart, booking.start)))}%`,
          })));
        return h('div', { class: 'room-card' },
          h('div', { class: 'room-main' },
            h('div', {},
              h('strong', {}, room.name),
              h('span', { class: 'detail' }, `${seats}${until}`)),
            button),
          timeline,
        );
      };

      const onField = (key, read = (v) => v) => (event) => {
        if (!event.target.value) return;
        state[key] = read(event.target.value);
        refresh();
      };

      const duration = h('select', {
        'aria-label': 'Meeting duration',
        onchange: () => {
          state.custom = duration.value === 'custom';
          if (!state.custom) {
            state.minutes = Number(duration.value);
            prefs.set('rooms.minutes', state.minutes);
            customDuration.hidden = true;
            refresh();
          } else {
            customDuration.hidden = false;
            customInput.focus();
          }
        },
      },
      DURATIONS.map(([value, label]) => h('option', { value: String(value) }, label)),
      h('option', { value: 'custom' }, 'Custom…'));
      duration.value = DURATIONS.some(([v]) => v === state.minutes) ? String(state.minutes) : 'custom';

      const customInput = h('input', {
        type: 'number', min: 15, max: 480, step: 15, value: state.minutes,
        'aria-label': 'Custom duration in minutes',
        onchange: () => {
          const value = Number(customInput.value);
          if (!Number.isInteger(value) || value < 15 || value > 480 || value % 15 !== 0) {
            customInput.setCustomValidity('Enter 15–480 minutes in 15-minute increments.');
            customInput.reportValidity();
            return;
          }
          customInput.setCustomValidity('');
          state.minutes = value;
          prefs.set('rooms.minutes', value);
          refresh();
        },
      });
      const customDuration = h('label', { class: 'field custom-duration', hidden: duration.value !== 'custom' },
        'Custom minutes (15–480)', customInput);

      root.append(
        h('div', { class: 'controls' },
          filters,
          h('div', { class: 'pair' },
            h('label', { class: 'field' }, 'Date',
              h('input', { type: 'date', value: state.date, onchange: onField('date') })),
            h('label', { class: 'field' }, 'Start',
              h('input', { type: 'time', step: 900, value: state.time, onchange: onField('time') }))),
          h('div', { class: 'pair' },
            h('label', { class: 'field' }, 'Duration', duration),
            h('label', { class: 'field' }, 'People',
              h('input', {
                type: 'number', min: 1, max: 100, value: state.people,
                onchange: onField('people', (value) => {
                  const people = Math.max(1, Math.min(100, Number(value) || 1));
                  prefs.set('rooms.people', people);
                  return people;
                }),
              }))),
          customDuration),
        results,
      );
      await refresh();
    },
  });
})();
