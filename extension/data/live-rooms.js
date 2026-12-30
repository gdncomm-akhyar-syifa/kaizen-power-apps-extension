// The real rooms and bookings, read from the same SharePoint lists the app uses. Read-only.
(() => {
  const K = (globalThis.Kaizen ??= {});
  const { at, addDays, isoDate } = K.dates;

  const GIVE_UP_AFTER = 20000;
  const ROOMS_FRESH_FOR = 10 * 60000;
  const BOOKINGS_FRESH_FOR = 60000;

  // Waits for the app to load the list itself first, because that is how we learn where it is.
  const read = async (table, query, fields) => {
    const deadline = Date.now() + GIVE_UP_AFTER;
    for (;;) {
      const reply = await chrome.runtime.sendMessage({ type: 'live:read', table, query, fields });
      if (reply?.error) throw new Error(reply.error);
      if (reply?.rows) return reply.rows;
      if (Date.now() > deadline) {
        throw new Error('the app has not loaded its own room list yet. Reload the page and try again');
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };

  // Keeps answers for a short while. A failed one is dropped, so "Try again" really does.
  const remember = (freshFor, load) => {
    const kept = new Map();
    const get = (key) => {
      const hit = kept.get(key);
      if (hit && Date.now() - hit.time < freshFor) return hit.answer;
      const entry = { time: Date.now(), fetchedAt: null, answer: null };
      entry.answer = load(key).then(
        (value) => {
          entry.fetchedAt = Date.now();
          return value;
        },
        (error) => {
          kept.delete(key);
          throw error;
        },
      );
      kept.set(key, entry);
      return entry.answer;
    };
    get.clear = () => kept.clear();
    get.lastUpdated = () => {
      let latest = null;
      for (const { fetchedAt } of kept.values()) {
        if (fetchedAt != null && (latest == null || fetchedAt > latest)) latest = fetchedAt;
      }
      return latest;
    };
    return get;
  };

  const isHidden = (room) =>
    (K.config?.hiddenRooms ?? []).some((rule) =>
      Object.entries(rule).every(([key, value]) => key === 'floor'
        ? String(room.floor ?? '').trim() === String(value).trim()
        : room[key] === value));

  const rooms = remember(ROOMS_FRESH_FOR, async () => {
    const rows = await read('rooms', { $top: 2000 }, [
      'Title', 'active', 'type', 'field_1', 'field_3', 'field_5', 'field_6',
    ]);
    return rows
      .filter((row) => {
        const active = String(row.active ?? '').trim().toLowerCase();
        return active !== 'false' && active !== '0' && String(row.Title ?? '').trim() !== '';
      })
      .map((row) => {
        const id = String(row.Title).trim();
        const description = String(row.field_3 ?? '').trim();
        return {
          id,
          name: `${id} ${description}`.trim(),
          floor: row.field_1,
          capacity: row.field_5,
          building: row.field_6,
          type: row.type,
        };
      })
      .filter((room) => !isHidden(room));
  });

  // A whole day at a time, so trying another start time or length is instant.
  const bookingsOn = remember(BOOKINGS_FRESH_FOR, async (date) => {
    const from = new Date(at(date, '00:00')).toISOString();
    const to = new Date(at(addDays(date, 1), '00:00')).toISOString();
    const rows = await read(
      'bookings',
      {
        $filter: `(start_time lt datetime'${to}')and(end_time gt datetime'${from}')`,
        $select: 'end_time,field_3,ID,start_time',
        $top: 2000,
      },
      ['field_3', 'start_time', 'end_time'],
    );
    return rows.map((row) => {
      const booking = {
        roomId: (row.field_3 ?? '').trim(),
        start: Date.parse(row.start_time),
        end: Date.parse(row.end_time),
      };
      if (!booking.roomId || Number.isNaN(booking.start) || Number.isNaN(booking.end)) {
        throw new Error('a booking was missing its room or time');
      }
      return booking;
    });
  });

  K.registerSource({
    provides: 'rooms',
    listRooms: () => rooms('all'),
    async listBookings({ from, to }) {
      const days = [];
      for (let day = isoDate(new Date(from)); at(day, '00:00') < to; day = addDays(day, 1)) {
        days.push(day);
      }
      return (await Promise.all(days.map(bookingsOn))).flat();
    },
    clearCache() {
      rooms.clear();
      bookingsOn.clear();
    },
    lastUpdated: () => bookingsOn.lastUpdated(),
  });
})();
