// Dates are local "YYYY-MM-DD" strings, times are "HH:MM", instants are epoch milliseconds.
(() => {
  const K = (globalThis.Kaizen ??= {});
  const pad = (n) => String(n).padStart(2, '0');

  const toDate = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const isoDate = (date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const addDays = (iso, days) => {
    const date = toDate(iso);
    date.setDate(date.getDate() + days);
    return isoDate(date);
  };
  const at = (iso, time) => {
    const [h, m] = time.split(':').map(Number);
    return toDate(iso).setHours(h, m, 0, 0);
  };
  const timeOf = (ms) => {
    const date = new Date(ms);
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };
  // 0 = Monday ... 6 = Sunday
  const weekday = (iso) => (toDate(iso).getDay() + 6) % 7;

  const roundDown = (ms, minutes) => {
    const step = minutes * 60000;
    return Math.floor(ms / step) * step;
  };

  const RANGES = { this: [0, 6], next: [7, 13], fortnight: [7, 20] };
  // Never starts before today, so past days of the current week are left out.
  const range = (name, today) => {
    const monday = addDays(today, -weekday(today));
    const [first, last] = RANGES[name];
    const from = addDays(monday, first);
    return { from: from < today ? today : from, to: addDays(monday, last) };
  };

  const label = (iso) =>
    toDate(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

  K.dates = { isoDate, addDays, at, timeOf, weekday, roundDown, range, label };
})();
