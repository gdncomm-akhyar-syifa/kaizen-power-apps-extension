const test = require('node:test');
const assert = require('node:assert/strict');

let answer;
const asked = [];
globalThis.chrome = {
  runtime: { sendMessage: async (message) => (asked.push(message), answer(message)) },
};
const K = require('./load')(
  'core/registry.js', 'core/dates.js', 'core/availability.js', 'data/live-rooms.js',
);
K.config = { hiddenRooms: [{ building: 'Main building', type: 'Internal', floor: 2 }] };
const source = K.sourceFor('rooms');
const row = (Title, extra = {}) => ({
  Title, active: true, type: 'Internal', field_1: 7, field_3: ' Room ', field_5: 4,
  field_6: 'Main building', ...extra,
});
const day = (date) => ({ from: K.dates.at(date, '10:00'), to: K.dates.at(date, '23:00') });

test('turns list rows into rooms and leaves out the ones the app leaves out', async () => {
  answer = () => ({
    rows: [row('7A'), row('7B', { active: false }), row('7C', { active: 'false' }),
      row('7D', { active: 0 }), row('   '), row('2A', { field_1: 2 }),
      row('2B', { field_1: '2' }),
      row('2C', { field_1: 2, type: 'External' }),
      row('2D', { field_1: 2, field_6: 'Other building' })],
  });
  assert.deepEqual(await source.listRooms(), [
    { id: '7A', name: '7A Room', floor: 7, capacity: 4, building: 'Main building', type: 'Internal' },
    { id: '2C', name: '2C Room', floor: 2, capacity: 4, building: 'Main building', type: 'External' },
    { id: '2D', name: '2D Room', floor: 2, capacity: 4, building: 'Other building', type: 'Internal' },
  ]);
});

test('a live booking makes its room unavailable', async () => {
  answer = () => ({
    rows: [{
      field_3: '7A ',
      start_time: new Date(K.dates.at('2030-01-07', '10:00')).toISOString(),
      end_time: new Date(K.dates.at('2030-01-07', '16:00')).toISOString(),
    }],
  });
  const bookings = await source.listBookings(day('2030-01-07'));
  const rooms = [{ id: '7A', name: '7A', floor: 7 }, { id: '7C', name: '7C', floor: 7 }];
  const free = K.freeRooms({
    rooms, bookings, start: K.dates.at('2030-01-07', '15:00'), end: K.dates.at('2030-01-07', '17:00'),
  });
  assert.deepEqual(free.map((f) => f.room.id), ['7C']);
});

test('asks for a day once, but asks again after a failure', async () => {
  asked.length = 0;
  answer = () => ({ rows: [] });
  await source.listBookings(day('2030-01-08'));
  await source.listBookings(day('2030-01-08'));
  assert.equal(asked.length, 1);

  answer = () => ({ error: 'nope' });
  await assert.rejects(source.listBookings(day('2030-01-09')), /nope/);
  answer = () => ({ rows: [] });
  assert.deepEqual(await source.listBookings(day('2030-01-09')), []);
});

test('refuses a booking it cannot read rather than calling the room free', async () => {
  answer = () => ({ rows: [{ field_3: '7A', start_time: null, end_time: null }] });
  await assert.rejects(source.listBookings(day('2030-01-10')), /missing its room or time/);
});

test('clearCache forces fresh room and booking reads and resets lastUpdated', async () => {
  source.clearCache();
  asked.length = 0;
  answer = (message) => ({ rows: message.table === 'rooms' ? [row('7A')] : [] });
  await source.listRooms();
  await source.listBookings(day('2030-01-11'));
  assert.equal(asked.length, 2);
  assert.equal(typeof source.lastUpdated(), 'number');

  // Cached reads do not hit the backend again.
  await source.listRooms();
  await source.listBookings(day('2030-01-11'));
  assert.equal(asked.length, 2);

  // Clearing cache resets lastUpdated and forces a refetch.
  source.clearCache();
  assert.equal(source.lastUpdated(), null);
  await source.listRooms();
  await source.listBookings(day('2030-01-11'));
  assert.equal(asked.length, 4);
  assert.equal(typeof source.lastUpdated(), 'number');
});
