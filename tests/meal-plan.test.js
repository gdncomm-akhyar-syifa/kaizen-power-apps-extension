const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('./load')('core/dates.js', 'core/meal-plan.js');

const day = (date, extra = {}) => ({
  date,
  options: [
    { id: `${date}-r`, name: 'Rice', category: 'Regular' },
    { id: `${date}-v`, name: 'Tofu', category: 'Vegetarian' },
  ],
  ...extra,
});
const MON = '2030-01-07';
const TUE = '2030-01-08';
const WED = '2030-01-09';
const build = (days, extra = {}) =>
  K.buildMealPlan({ days, weekdays: [0, 1, 2, 3, 4], category: 'Vegetarian', ...extra });

test('fills every chosen weekday with the chosen category', () => {
  assert.deepEqual(build([day(MON), day(TUE)], { weekdays: [0] }), [
    { date: MON, status: 'order', optionId: `${MON}-v` },
    { date: TUE, status: 'skip', optionId: null },
  ]);
});

test('a change to one day beats the weekday choice', () => {
  const overrides = { [MON]: null, [TUE]: `${TUE}-r` };
  const plan = build([day(MON), day(TUE)], { weekdays: [0], overrides });
  assert.deepEqual(plan.map((p) => [p.status, p.optionId]), [['skip', null], ['order', `${TUE}-r`]]);
});

test('never reorders an ordered day or orders a closed one', () => {
  const days = [day(MON, { orderedId: `${MON}-r` }), day(TUE, { closed: true })];
  assert.deepEqual(build(days).map((p) => p.status), ['ordered', 'closed']);
});

test('flags a day without the category instead of picking something else', () => {
  assert.deepEqual(build([day(MON)], { category: 'Vegan' })[0], {
    date: MON, status: 'noMatch', optionId: null,
  });
});

test('one failed order does not stop the rest', async () => {
  const seen = [];
  const results = await K.submitMealPlan(build([day(MON), day(TUE), day(WED)]), async ({ date }) => {
    seen.push(date);
    if (date === TUE) throw new Error('Sold out');
  });
  assert.deepEqual(seen, [MON, TUE, WED]);
  assert.deepEqual(results.map((r) => r.ok), [true, false, true]);
  assert.equal(results[1].error, 'Sold out');
});

test('week ranges skip days already past', () => {
  assert.deepEqual(K.dates.range('this', WED), { from: WED, to: '2030-01-13' });
  assert.deepEqual(K.dates.range('next', WED), { from: '2030-01-14', to: '2030-01-20' });
  assert.deepEqual(K.dates.range('fortnight', '2030-01-13'), { from: '2030-01-14', to: '2030-01-27' });
});
