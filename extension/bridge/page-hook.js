// Learns the Power App's SharePoint room-list endpoint and keeps its auth context in-page.
// This bridge is read-only. It does not record or export network traffic.
(() => {
  if (window.__kaizenHook) return;
  Object.defineProperty(window, '__kaizenHook', { value: true });

  const CONNECTOR =
    /^(https:\/\/[^?]*\/apis\/sharepointonline\/connections\/[^/]+\/datasets\/[^/]+\/tables\/[^/?]+)\/([^?]*)(?:\?(.*))?$/;
  const NOT_FOR_READING = /^(content-|if-|x-http-method)/i;
  const MAX_PAGES = 100;
  const tables = {};
  let access = null;

  const announceTables = () => window.dispatchEvent(
    new CustomEvent('kaizen:tables', { detail: JSON.stringify(Object.keys(tables)) }),
  );

  const recognise = (path, query) => {
    if (path === 'entities/Booking_Status') return 'bookings';
    const select = new URLSearchParams(query).get('$select')?.split(',') ?? [];
    if (select.includes('field_6') && select.includes('type')) return 'rooms';
    return null;
  };

  const learn = (url, headers, credentials) => {
    const [, base, path, query] = url.match(CONNECTOR);
    access = {
      credentials,
      headers: Object.fromEntries(
        Object.entries(headers).filter(([name]) => !NOT_FOR_READING.test(name)),
      ),
    };
    const name = recognise(path, query);
    if (name && tables[name] !== base) {
      tables[name] = base;
      announceTables();
    }
  };

  const decodeAll = (value) => {
    let current = value;
    for (let i = 0; i < 4 && /%[0-9a-f]{2}/i.test(current); i++) current = decodeURIComponent(current);
    return current.toLowerCase();
  };

  const originalFetch = window.fetch;
  const readAll = async ({ table, query, fields }) => {
    const base = tables[table];
    if (!base || !access) throw new Error('Waiting for the Power App to load its room data. Reload the app and try again.');
    const rows = [];
    let url = `${base}/items?${new URLSearchParams(query)}`;
    for (let page = 0; page < MAX_PAGES; page++) {
      const response = await originalFetch.call(window, url, access);
      if (response.status === 401 || response.status === 403) {
        throw new Error('Your sign-in has expired. Reload the app and try again.');
      }
      if (!response.ok) throw new Error(`The app server returned error ${response.status}.`);
      const body = await response.json();
      if (!Array.isArray(body.value)) throw new Error('The server returned data in an unexpected format.');
      for (const row of body.value) {
        rows.push(Object.fromEntries(fields.map((field) => [field, row[field] ?? null])));
      }
      const next = body['@odata.nextLink'];
      if (!next) return rows;
      if (!decodeAll(next).startsWith(`${decodeAll(base)}/items`)) {
        throw new Error('The next page pointed somewhere unexpected.');
      }
      url = next;
    }
    throw new Error('There were too many pages to read.');
  };

  window.addEventListener('kaizen:hello', announceTables);
  window.addEventListener('kaizen:read', async (event) => {
    const { id, ...request } = JSON.parse(event.detail);
    let answer;
    try {
      answer = { id, rows: await readAll(request) };
    } catch (error) {
      answer = { id, error: error.message };
    }
    window.dispatchEvent(new CustomEvent('kaizen:answer', { detail: JSON.stringify(answer) }));
  });

  window.fetch = function (input, init) {
    try {
      const request = input instanceof Request ? input : null;
      const url = new URL(request?.url ?? String(input), document.baseURI).href;
      if (CONNECTOR.test(url)) {
        const headers = Object.fromEntries(new Headers(init?.headers ?? request?.headers));
        learn(url, headers, init?.credentials ?? request?.credentials ?? 'same-origin');
      }
    } catch {
      // The Power App request continues untouched if it cannot be inspected.
    }
    return originalFetch.apply(this, arguments);
  };

  const requests = new WeakMap();
  const { open, setRequestHeader, send } = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.open = function (method, url) {
    requests.delete(this);
    try {
      const href = new URL(url, document.baseURI).href;
      if (CONNECTOR.test(href)) requests.set(this, { url: href, headers: {} });
    } catch {
      // The browser reports invalid request URLs itself.
    }
    return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
    const details = requests.get(this);
    if (details) details.headers[name] = String(value);
    return setRequestHeader.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    const details = requests.get(this);
    if (details) {
      learn(details.url, details.headers, this.withCredentials ? 'include' : 'same-origin');
    }
    return send.apply(this, arguments);
  };
})();
