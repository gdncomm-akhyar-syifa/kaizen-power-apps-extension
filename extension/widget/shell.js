// Single-purpose room finder. No feature tabs or developer diagnostics.
(async () => {
  const K = globalThis.Kaizen;
  if (!location.pathname.includes(K.config.appId)) return;
  const { h } = K;
  const feature = K.features().find((item) => item.id === 'rooms');
  if (!feature) return;

  const prefs = {
    get: async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback,
    set: (key, value) => chrome.storage.local.set({ [key]: value }),
  };
  const send = async (type) => {
    const reply = await chrome.runtime.sendMessage({ type });
    if (reply?.error) throw new Error(reply.error);
    return reply;
  };

  const host = h('kaizen-widget');
  const shadow = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(K.styles);
  shadow.adoptedStyleSheets = [sheet];

  const body = h('div', { class: 'body', role: 'main' });
  const status = h('div', { class: 'status', role: 'status', hidden: true });
  const panel = h('section', { class: 'panel', 'aria-label': 'Kaizen Free Rooms', hidden: true },
    h('header', { class: 'top' },
      h('div', { class: 'brand' },
        h('span', { class: 'brand-mark' },
          h('img', { src: chrome.runtime.getURL('assets/bliextension-logo.png'), alt: 'Blibli Extension' })),
        h('div', {}, h('strong', {}, 'Kaizen'), h('span', {}, 'Free rooms'))),
      h('button', { class: 'close', 'aria-label': 'Close', onclick: () => toggle(false) }, '×')),
    body, status);
  const launcher = h('button', { class: 'launcher', onclick: () => toggle(true) },
    h('span', { 'aria-hidden': 'true' }, '▦'), ' Rooms & meals');
  shadow.append(panel, launcher);

  let statusTimer;
  const announce = (message) => {
    status.textContent = message;
    status.hidden = false;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { status.hidden = true; }, 5000);
  };

  let cleanup = null;
  let opening = false;
  const open = async () => {
    cleanup?.();
    cleanup = null;
    body.replaceChildren();
    try {
      const result = await feature.render(body, {
        source: K.sourceFor(feature.needs), prefs, send, announce,
      });
      cleanup = result ?? null;
    } catch (error) {
      body.replaceChildren(
        h('div', { class: 'state state-error' },
          h('strong', {}, 'Rooms could not be loaded'),
          h('p', {}, error.message),
          h('button', { class: 'button-secondary', onclick: open }, 'Try again')),
      );
    }
  };

  const toggle = async (show = panel.hidden) => {
    panel.hidden = !show;
    launcher.hidden = show;
    if (show && !opening) {
      opening = true;
      await open();
      opening = false;
      panel.querySelector('.close').focus();
    } else if (!show) {
      cleanup?.();
      cleanup = null;
      launcher.focus();
    }
  };

  host.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Escape') toggle(false);
  });
  for (const type of ['keyup', 'keypress']) host.addEventListener(type, (event) => event.stopPropagation());
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'widget:toggle') toggle();
  });
  document.documentElement.append(host);
})();
