// Passes recorded calls from the page to the extension, cleaned before they leave the page, and
// passes the widget's requests for a list to the page that can read it.
(() => {
  const setMode = (on) =>
    window.dispatchEvent(new CustomEvent('kaizen:mode', { detail: on ? 'on' : 'off' }));

  window.addEventListener('kaizen:call', (event) => {
    try {
      const call = Kaizen.sanitizeCall(JSON.parse(event.detail));
      if (call) chrome.runtime.sendMessage({ type: 'recording:call', call }).catch(() => {});
    } catch {
      // Unreadable call, or the extension was reloaded underneath this page.
    }
  });

  let tables = [];
  let lastId = 0;
  const waiting = new Map();

  window.addEventListener('kaizen:tables', (event) => {
    tables = JSON.parse(event.detail);
  });
  window.addEventListener('kaizen:answer', (event) => {
    const { id, ...answer } = JSON.parse(event.detail);
    waiting.get(id)?.(answer);
    waiting.delete(id);
  });
  window.dispatchEvent(new CustomEvent('kaizen:hello'));

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message.type === 'recording:changed') setMode(message.on);
    // Every frame gets this. Only the one where the app reads that list answers.
    if (message.type !== 'live:read' || !tables.includes(message.table)) return false;
    const id = ++lastId;
    waiting.set(id, respond);
    const { table, query, fields } = message;
    window.dispatchEvent(
      new CustomEvent('kaizen:read', { detail: JSON.stringify({ id, table, query, fields }) }),
    );
    return true;
  });

  chrome.runtime
    .sendMessage({ type: 'recording:status' })
    .then((status) => setMode(Boolean(status?.on)))
    .catch(() => setMode(false));
})();
