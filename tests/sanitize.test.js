const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('./load')('core/sanitize.js');

const clean = (extra) =>
  K.sanitizeCall({ method: 'GET', url: 'https://api.example.com/items', status: 200, ...extra });

test('keeps only the headers that describe the call', () => {
  const { headers } = clean({
    headers: {
      Authorization: 'Bearer abc.def',
      Cookie: 'a=b',
      'X-MS-Request-Url': '/items?user=jo.doe%40corp.example&sig=zzz&$top=5',
    },
  });
  assert.deepEqual(headers, { 'x-ms-request-url': '/items?user=<email>&sig=<secret>&$top=5' });
});

test('removes people and secrets but keeps room details', () => {
  const body = {
    value: [{
      RoomName: 'Sakura', Floor: 3, Author: { Id: 7, DisplayName: 'Jo Doe' }, BookedBy: 'Jo Doe',
      Notes: 'ask jo.doe@corp.example', access_token: 'zzz',
    }],
  };
  assert.deepEqual(clean({ responseBody: JSON.stringify(body) }).responseBody, {
    value: [{
      RoomName: 'Sakura', Floor: 3, Author: { Id: '<person>', DisplayName: '<person>' },
      BookedBy: '<person>', Notes: 'ask <email>', access_token: '<secret>',
    }],
  });
});

test('cleans JSON inside batch bodies and drops their credentials', () => {
  const responseBody = [
    '--batch_1', 'Authorization: Bearer abc', 'GET /x?token=abc HTTP/1.1', '',
    '{"FullName":"Jo Doe","Seats":4}', '{"FullName":"Jo Doe"', '--batch_1--',
  ].join('\r\n');
  const result = JSON.stringify(clean({ responseBody }).responseBody);
  assert.doesNotMatch(result, /Jo Doe|abc/);
  assert.match(result, /"Seats":4/);
});

test('shortens long lists', () => {
  assert.deepEqual(clean({ responseBody: '[1,2,3,4,5]' }).responseBody, [1, 2, 3, '… 2 more']);
});

test('never stores bodies it cannot parse', () => {
  assert.equal(clean({ responseBody: 'Jo Doe' }).responseBody, '<not JSON, 6 characters>');
});

test('ignores sign-in and telemetry calls', () => {
  for (const url of [
    'https://login.microsoftonline.com/x', 'https://eu.events.data.microsoft.com/x',
    'https://api.example.com/oauth2/v2.0/token', 'blob:https://x/y', 'nonsense',
  ]) {
    assert.equal(clean({ url }), null, url);
  }
});

test('masks ids consistently', () => {
  const [a, b] = ['aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', '11111111-2222-3333-4444-555555555555'];
  assert.equal(K.maskIds(`${a} ${b} ${a.toUpperCase()}`), '<id-1> <id-2> <id-1>');
});

test('removes names and check-in codes from booking rows but keeps floor numbers', () => {
  const responseBody = JSON.stringify([
    { field_1: 'Jo Doe', field_3: '16A', Booking_code: '1234' }, { field_1: 16, Title: '16A' },
  ]);
  assert.deepEqual(clean({ responseBody }).responseBody, [
    { field_1: '<person>', field_3: '16A', Booking_code: '<secret>' }, { field_1: 16, Title: '16A' },
  ]);
});
