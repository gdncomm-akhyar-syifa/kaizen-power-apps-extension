// Turns a recorded network call into something safe to look at outside the browser: enough
// to see how the app talks to its backend, without credentials or people's details.
(() => {
  const K = (globalThis.Kaizen ??= {});

  const KEEP_HEADERS = ['content-type', 'accept', 'x-ms-request-url', 'x-ms-request-method'];
  const SECRET_KEY = /booking_?code|token|secret|password|assertion|cookie|authorization|credential|apikey|^sig$|^code$/i;
  const PERSON_KEY = new RegExp(
    'display_?name|full_?name|first_?name|last_?name|given_?name|surname|user|login|employee|' +
      'staff|requester|organi[sz]er|owner|author|editor|creator|attendee|guest|phone|mobile|' +
      'mail|upn|claims|picture|photo|birth|address|person|member|booker|by$|by_?name$',
    'i',
  );
  const EMAIL = /[\w.+'-]+(?:@|%40|%2540)[\w-]+(?:\.[\w-]+)+/gi;
  const JWT = /eyJ[\w-]{8,}\.[\w-]+(?:\.[\w-]*)?/g;
  const BEARER = /bearer\s+[\w.~+/=-]+/gi;
  const IDS = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}|[0-9a-f]{28,}/gi;

  const SKIP_HOST = /(^|\.)(login\.microsoftonline\.com|login\.live\.com|login\.windows\.net|msauth\.net|events\.data\.microsoft\.com|applicationinsights\.azure\.com|visualstudio\.com)$/i;
  const SKIP_PATH = /\/oauth2?\/|\/token(\/|$)/i;

  // SharePoint lists imported from Excel have columns called just "field_1". In this app's
  // booking lists that is the name of whoever booked; in the room list it is the floor number.
  const isPerson = (key, value) =>
    PERSON_KEY.test(key) || (key === 'field_1' && typeof value === 'string');

  const MAX_ITEMS = 3;
  const MAX_TEXT = 400;
  const MAX_LINES = 80;

  const cleanText = (text) => {
    const clean = text
      .replace(JWT, '<secret>')
      .replace(BEARER, '<secret>')
      .replace(EMAIL, '<email>');
    return clean.length > MAX_TEXT ? `${clean.slice(0, MAX_TEXT)}… (cut)` : clean;
  };

  const cleanUrl = (raw) => {
    const [base, query] = String(raw).split(/\?(.*)/s);
    if (query === undefined) return cleanText(base);
    const params = query.split('&').map((pair) => {
      const [key, value] = pair.split(/=(.*)/s);
      if (value === undefined) return cleanText(key);
      return SECRET_KEY.test(key) ? `${key}=<secret>` : `${key}=${cleanText(value)}`;
    });
    return `${cleanText(base)}?${params.join('&')}`;
  };

  const cleanValue = (value, person = false) => {
    if (Array.isArray(value)) {
      const items = value.slice(0, MAX_ITEMS).map((v) => cleanValue(v, person));
      if (value.length > MAX_ITEMS) items.push(`… ${value.length - MAX_ITEMS} more`);
      return items;
    }
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).map(([key, v]) => [
          cleanText(key),
          SECRET_KEY.test(key) ? '<secret>' : cleanValue(v, person || isPerson(key, v)),
        ]),
      );
    }
    if (person && value !== null && typeof value !== 'boolean' && value !== '') return '<person>';
    return typeof value === 'string' ? cleanText(value) : value;
  };

  const tryJson = (text) => {
    try {
      return { value: JSON.parse(text) };
    } catch {
      return null;
    }
  };

  const cleanBody = (text) => {
    if (!text) return null;
    const json = tryJson(text);
    if (json) return cleanValue(json.value);
    // OData batches are multipart text with a JSON document on some of the lines.
    if (/^\s*--/.test(text)) {
      return text
        .split(/\r?\n/)
        .slice(0, MAX_LINES)
        .filter((line) => !/^(authorization|cookie|set-cookie)\s*:/i.test(line))
        .map((line) => {
          const part = /^\s*[{[]/.test(line) && tryJson(line);
          if (part) return cleanValue(part.value);
          if (/^\s*[{[]/.test(line)) return `<unreadable, ${line.length} characters>`;
          return cleanUrl(line);
        });
    }
    return `<not JSON, ${text.length} characters>`;
  };

  // Returns null for calls that should not be recorded at all.
  K.sanitizeCall = (call) => {
    let url;
    try {
      url = new URL(call.url);
    } catch {
      return null;
    }
    if (!/^https?:$/.test(url.protocol)) return null;
    if (SKIP_HOST.test(url.hostname) || SKIP_PATH.test(url.pathname)) return null;

    const headers = {};
    for (const [name, value] of Object.entries(call.headers ?? {})) {
      const key = name.toLowerCase();
      if (KEEP_HEADERS.includes(key)) headers[key] = cleanUrl(value);
    }
    return {
      method: call.method,
      url: cleanUrl(call.url),
      headers,
      requestBody: cleanBody(call.requestBody),
      status: call.status,
      responseBody: cleanBody(call.responseBody),
    };
  };

  // Swaps ids for <id-1>, <id-2>... The same id keeps the same label, so links still show.
  K.maskIds = (text) => {
    const seen = new Map();
    return text.replace(IDS, (id) => {
      const key = id.toLowerCase();
      if (!seen.has(key)) seen.set(key, `<id-${seen.size + 1}>`);
      return seen.get(key);
    });
  };
})();
