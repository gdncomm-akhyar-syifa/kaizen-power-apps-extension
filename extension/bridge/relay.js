// Routes read-only room-list requests from the extension to the Power App page.
(() => {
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
    if (message.type !== 'live:read' || !tables.includes(message.table)) return false;
    const id = ++lastId;
    waiting.set(id, respond);
    const { table, query, fields } = message;
    window.dispatchEvent(new CustomEvent('kaizen:read', {
      detail: JSON.stringify({ id, table, query, fields }),
    }));
    return true;
  });
})();
