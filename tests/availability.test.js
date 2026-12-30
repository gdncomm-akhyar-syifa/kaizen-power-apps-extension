const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('./load')('core/dates.js', 'core/availability.js');

const t = (time) => K.dates.at('2030-01-07', time);
const rooms = [
  { id: 'a', name: 'A', floor: 10, capacity: 4 },
  { id: 'b', name: 'B', floor: 2, capacity: 10 },
  { id: 'c', name: 'C', floor: 2, capacity: 4 },
];
const find = (bookings, extra = {}) =>
  K.freeRooms({ rooms, bookings, start: t('10:00'), end: t('11:00'), ...extra });
const ids = (list) => list.map((r) => r.room.id);

test('lists every floor, lowest first and smallest room first', () => {
  assert.deepEqual(ids(find([])), ['c', 'b', 'a']);
});

test('leaves out rooms with any overlapping booking', () => {
  for (const [start, end] of [['09:30', '10:15'], ['10:45', '12:00'], ['10:15', '10:30'], ['09:00', '12:00']]) {
    const result = find([{ roomId: 'a', start: t(start), end: t(end) }]);
    assert.deepEqual(ids(result), ['c', 'b'], `${start}-${end}`);
  }
});

test('back-to-back bookings do not clash', () => {
  const result = find([
    { roomId: 'a', start: t('09:00'), end: t('10:00') },
    { roomId: 'a', start: t('11:00'), end: t('12:00') },
  ]);
  assert.equal(result.find((r) => r.room.id === 'a').freeUntil, t('11:00'));
});

test('reports the nearest later booking, or null when there is none', () => {
  const result = find([
    { roomId: 'a', start: t('16:00'), end: t('17:00') },
    { roomId: 'a', start: t('13:00'), end: t('14:00') },
  ]);
  assert.equal(result.find((r) => r.room.id === 'a').freeUntil, t('13:00'));
  assert.equal(result.find((r) => r.room.id === 'b').freeUntil, null);
});

test('filters by number of people', () => {
  assert.deepEqual(ids(find([], { minCapacity: 5 })), ['b']);
});

test('rejects an end that is not after the start', () => {
  assert.throws(() => find([], { end: t('10:00') }), /after the start/);
});

test('pins the home floor first and keeps normal order for the rest', () => {
  assert.deepEqual(ids(find([], { homeFloor: 10 })), ['a', 'c', 'b']);
  assert.deepEqual(ids(find([], { homeFloor: '10' })), ['a', 'c', 'b']);
  assert.deepEqual(ids(find([], { homeFloor: null })), ['c', 'b', 'a']);
  assert.deepEqual(ids(find([], { homeFloor: '' })), ['c', 'b', 'a']);
});

test('pins ground floor 0 correctly', () => {
  const withGround = [...rooms, { id: 'g', name: 'G', floor: 0, capacity: 4 }];
  const result = K.freeRooms({
    rooms: withGround,
    bookings: [],
    start: t('10:00'),
    end: t('11:00'),
    homeFloor: 0,
  });
  assert.equal(result[0].room.id, 'g');
});
