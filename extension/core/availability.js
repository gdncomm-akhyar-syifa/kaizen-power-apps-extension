(() => {
  const K = (globalThis.Kaizen ??= {});

  // rooms: [{ id, name, floor, capacity }], bookings: [{ roomId, start, end }]
  // Returns the rooms with no booking overlapping start..end, homeFloor (if set) first,
  // then lowest floor first and smallest suitable room first, each with the time its next
  // booking starts (or null).
  K.freeRooms = ({ rooms, bookings, start, end, minCapacity = 1, homeFloor = null }) => {
    if (!(end > start)) throw new Error('The end time must be after the start time');
    const byRoom = Map.groupBy(bookings, (b) => b.roomId);
    const pinned = homeFloor != null && homeFloor !== '' ? String(homeFloor) : null;
    const isPinned = (room) => pinned !== null && String(room.floor) === pinned;

    return rooms
      .filter((room) => room.capacity == null || room.capacity >= minCapacity)
      .map((room) => ({ room, taken: byRoom.get(room.id) ?? [] }))
      .filter(({ taken }) => !taken.some((b) => b.start < end && b.end > start))
      .map(({ room, taken }) => {
        const later = taken.map((b) => b.start).filter((s) => s >= end);
        return { room, freeUntil: later.length ? Math.min(...later) : null };
      })
      .sort(
        (a, b) =>
          Number(isPinned(b.room)) - Number(isPinned(a.room)) ||
          String(a.room.floor).localeCompare(String(b.room.floor), 'en', { numeric: true }) ||
          (a.room.capacity ?? 0) - (b.room.capacity ?? 0) ||
          a.room.name.localeCompare(b.room.name, 'en', { numeric: true }),
      );
  };
})();
