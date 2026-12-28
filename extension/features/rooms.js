(() => {
  const K = (globalThis.Kaizen ??= {});
  const { h, chips } = K;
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
        building: await prefs.get('rooms.building', null),
        type: await prefs.get('rooms.type', 'Internal'),
      };
      const results = h('div', { class: 'results' });
      const filters = h('div', { class: 'pair', hidden: true });
      let latest = 0;

      const refresh = async () => {
        const run = ++latest;
        const start = at(state.date, state.time);
        const end = start + state.minutes * 60000;
        // Quick answers replace the list directly, without a flash of "Loading".
        const slow = setTimeout(() => {
          if (run === latest) results.replaceChildren(h('p', { role: 'status' }, 'Loading rooms…'));
        }, 200);
        try {
          const dayEnd = at(addDays(state.date, 1), '00:00');
          const [rooms, bookings] = await Promise.all([
            source.listRooms(),
            source.listBookings({ from: start, to: Math.max(dayEnd, end) }),
          ]);
          // A newer search has started since, so this answer is out of date.
          if (run !== latest) return;
          showFilters(rooms);
          const wanted = rooms.filter((room) =>
            (!room.building || room.building === state.building) &&
            (!room.type || room.type === state.type));
          show(
            K.freeRooms({ rooms: wanted, bookings, start, end, minCapacity: state.people }),
            start,
            end,
          );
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

      // Building and meeting type only appear when there is something to choose between.
      const showFilters = (rooms) => {
        const picker = (key, label) => {
          const counts = Map.groupBy(rooms.filter((r) => r[key]), (r) => r[key]);
          const names = [...counts.keys()].sort();
          if (names.length && !names.includes(state[key])) {
            state[key] = names.reduce((a, b) => (counts.get(b).length > counts.get(a).length ? b : a));
          }
          if (names.length < 2) return null;
          const select = h('select', {
            onchange: () => {
              state[key] = select.value;
              prefs.set(`rooms.${key}`, select.value);
              refresh();
            },
          }, names.map((name) => h('option', { value: name }, name)));
          select.value = state[key];
          return h('label', { class: 'field' }, label, select);
        };
        if (filters.children.length) return;
        filters.append(...[picker('building', 'Building'), picker('type', 'Meeting type')].filter(Boolean));
        filters.hidden = !filters.children.length;
      };

      const show = (free, start, end) => {
        const slot = `${timeOf(start)}–${timeOf(end)}`;
        const floors = Map.groupBy(free, ({ room }) => room.floor);
        results.replaceChildren(
          h('p', { class: 'summary' }, free.length
            ? `${free.length} ${free.length === 1 ? 'room' : 'rooms'} free, ${slot}`
            : `No rooms free, ${slot}`),
          free.length ? '' : h('p', {}, 'Try a shorter meeting, fewer people or another time.'),
          free.length && !source.bookRoom
            ? h('p', { class: 'detail' }, 'Kaizen cannot book yet. Book the one you want in the app.')
            : '',
          ...[...floors].flatMap(([floor, list]) => [
            h('h3', { class: 'floor' }, `Floor ${floor}`),
            ...list.map((entry) => roomRow(entry, start, end, slot)),
          ]),
        );
      };

      const roomRow = ({ room, freeUntil }, start, end, slot) => {
        let armed = false;
        const button = h('button', {
          class: 'plain',
          'aria-label': `Book ${room.name}`,
          onclick: async () => {
            // The second click confirms, because a booking is visible to everyone.
            if (!armed) {
              armed = true;
              button.className = 'primary';
              button.textContent = 'Confirm';
              button.setAttribute('aria-label', `Confirm booking ${room.name}, ${slot}`);
              return;
            }
            button.disabled = true;
            try {
              await source.bookRoom({ roomId: room.id, start, end });
              announce(source.isDemo
                ? `Sample only: ${room.name} was not really booked`
                : `Booked ${room.name}, ${slot}`);
            } catch (error) {
              announce(`${room.name} was not booked: ${error.message}`);
            }
            refresh();
          },
        }, 'Book');
        const seats = room.capacity == null ? '' : `${room.capacity} seats, `;
        return h('div', { class: 'row' },
          h('div', {},
            h('strong', {}, room.name),
            h('span', { class: 'detail' },
              `${seats}${freeUntil ? `free until ${timeOf(freeUntil)}` : 'free for the rest of the day'}`)),
          source.bookRoom && button);
      };

      const onField = (key, read = (v) => v) => (event) => {
        if (!event.target.value) return;
        state[key] = read(event.target.value);
        refresh();
      };

      root.append(
        h('div', { class: 'controls' },
          filters,
          h('div', { class: 'pair' },
            h('label', { class: 'field' }, 'Date',
              h('input', { type: 'date', value: state.date, onchange: onField('date') })),
            h('label', { class: 'field' }, 'Start',
              h('input', { type: 'time', step: 900, value: state.time, onchange: onField('time') }))),
          chips({
            label: 'Length',
            options: DURATIONS,
            selected: state.minutes,
            onchange: (minutes) => {
              state.minutes = minutes;
              prefs.set('rooms.minutes', minutes);
              refresh();
            },
          }),
          h('label', { class: 'field' }, 'People',
            h('input', {
              type: 'number', min: 1, value: state.people,
              onchange: onField('people', (value) => {
                const people = Math.max(1, Number(value) || 1);
                prefs.set('rooms.people', people);
                return people;
              }),
            }))),
        results,
      );
      await refresh();
    },
  });
})();
