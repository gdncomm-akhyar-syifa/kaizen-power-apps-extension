// Runs inside the page itself so it can see the app's own data calls. It only listens: every
// call goes through untouched. Until the relay says whether this tab is being recorded, calls
// wait in memory; if it is not, they are dropped and nothing more is collected.
//
// It also lets the widget read the same lists the app reads. The sign-in details that needs are
// taken from the app's latest call and stay in this page: they are never stored or passed on.
(() => {
  if (window.__kaizenHook) return;
  Object.defineProperty(window, '__kaizenHook', { value: true });

  const MAX_WAITING = 200;
  const READABLE = /json|multipart/i;
  // Saves often answer with an empty 204, so anything that is not a plain read is kept.
  const READ_ONLY = /^(get|head|options)$/i;
  let mode = 'pending';
  let waiting = [];

  const CONNECTOR =
    /^(https:\/\/[^?]*\/apis\/sharepointonline\/connections\/[^/]+\/datasets\/[^/]+\/tables\/[^/?]+)\/([^?]*)(?:\?(.*))?$/;
  const NOT_FOR_READING = /^(content-|if-|x-http-method)/i;
  const MAX_PAGES = 100;
  const tables = {};
  let access = null;

  const announceTables = () =>
    window.dispatchEvent(
      new CustomEvent('kaizen:tables', { detail: JSON.stringify(Object.keys(tables)) }),
    );

  // Lists have ids rather than names in these calls, so each is recognised by what the app asks
  // it for. "Booking_Status" is case-sensitive: the history list spells it "Booking_status".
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

  const decodeAll = (text) => {
    let current = text;
    for (let i = 0; i < 4 && /%[0-9a-f]{2}/i.test(current); i++) current = decodeURIComponent(current);
    return current.toLowerCase();
  };

  // Reads every page. The server often returns empty pages before the ones with rows, and a
  // missed page would make a taken room look free, so stopping early is always an error.
  const readAll = async ({ table, query, fields }) => {
    const base = tables[table];
    const rows = [];
    let url = `${base}/items?${new URLSearchParams(query)}`;
    for (let page = 0; page < MAX_PAGES; page++) {
      const response = await originalFetch.call(window, url, access);
      if (response.status === 401 || response.status === 403) {
        throw new Error('your sign-in has expired. Reload the app and try again');
      }
      if (!response.ok) throw new Error(`the app’s server answered with error ${response.status}`);
      const body = await response.json();
      if (!Array.isArray(body.value)) throw new Error('the answer was not in the expected format');
      for (const row of body.value) {
        rows.push(Object.fromEntries(fields.map((field) => [field, row[field] ?? null])));
      }
      const next = body['@odata.nextLink'];
      if (!next) return rows;
      if (!decodeAll(next).startsWith(`${decodeAll(base)}/items`)) {
        throw new Error('the next page pointed somewhere unexpected');
      }
      url = next;
    }
    throw new Error('there were too many pages to read');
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

  const send = (call) =>
    window.dispatchEvent(new CustomEvent('kaizen:call', { detail: JSON.stringify(call) }));

  const collect = (call) => {
    if (mode === 'on') send(call);
    else if (mode === 'pending' && waiting.length < MAX_WAITING) waiting.push(call);
  };

  window.addEventListener('kaizen:mode', (event) => {
    mode = event.detail === 'on' ? 'on' : 'off';
    if (mode === 'on') waiting.forEach(send);
    waiting = [];
  });

  const bodyText = async (body) => {
    if (body == null) return null;
    if (typeof body === 'string') return body;
    if (body instanceof URLSearchParams) return body.toString();
    if (body instanceof Blob) return body.text();
    if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
      return new TextDecoder().decode(body);
    }
    return null;
  };

  const originalFetch = window.fetch;
  window.fetch = function (input, init) {
    let details = null;
    try {
      const request = input instanceof Request ? input : null;
      const url = new URL(request?.url ?? String(input), document.baseURI).href;
      const headers = Object.fromEntries(new Headers(init?.headers ?? request?.headers));
      if (CONNECTOR.test(url)) {
        learn(url, headers, init?.credentials ?? request?.credentials ?? 'same-origin');
      }
      if (mode !== 'off') {
        const requestCopy = request && !init?.body && !request.bodyUsed ? request.clone() : null;
        details = {
          method: init?.method ?? request?.method ?? 'GET',
          url,
          headers,
          body: () => (requestCopy ? requestCopy.text() : bodyText(init?.body)),
        };
      }
    } catch {
      // Not something we can describe. The app's call still goes ahead below.
    }

    const result = originalFetch.apply(this, arguments);
    if (details) {
      result
        .then(async (response) => {
          const readable = READABLE.test(response.headers.get('content-type') ?? '');
          if (!readable && READ_ONLY.test(details.method)) return;
          const copy = readable ? response.clone() : null;
          const { body, ...rest } = details;
          collect({
            ...rest,
            requestBody: await body(),
            status: response.status,
            responseBody: copy ? await copy.text() : null,
          });
        })
        .catch(() => {});
    }
    return result;
  };

  const requests = new WeakMap();
  const { open, setRequestHeader, send: sendXhr } = XMLHttpRequest.prototype;

  XMLHttpRequest.prototype.open = function (method, url) {
    requests.delete(this);
    try {
      const href = new URL(url, document.baseURI).href;
      if (mode !== 'off' || CONNECTOR.test(href)) {
        requests.set(this, { method, url: href, headers: {} });
      }
    } catch {
      // The browser reports the bad address itself below.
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
    if (details && CONNECTOR.test(details.url)) {
      learn(details.url, details.headers, this.withCredentials ? 'include' : 'same-origin');
    }
    if (details && mode !== 'off') {
      this.addEventListener(
        'load',
        async () => {
          try {
            const readable = READABLE.test(this.getResponseHeader('content-type') ?? '');
            if (!readable && READ_ONLY.test(details.method)) return;
            let responseBody = null;
            if (readable) {
              const isText = this.responseType === '' || this.responseType === 'text';
              if (isText) responseBody = this.responseText;
              else if (this.responseType === 'json') responseBody = JSON.stringify(this.response);
              else responseBody = await bodyText(this.response);
            }
            collect({
              ...details,
              requestBody: await bodyText(body),
              status: this.status,
              responseBody,
            });
          } catch {
            // Skip this one; the app has already received its response.
          }
        },
        { once: true },
      );
    }
    return sendXhr.apply(this, arguments);
  };
})();
