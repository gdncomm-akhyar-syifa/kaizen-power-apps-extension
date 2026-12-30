// The button in the corner, the panel, and one tab per registered feature.
(async () => {
  const K = globalThis.Kaizen;
  if (!location.pathname.includes(K.config.appId)) return;
  const { h } = K;
  const features = K.features().filter((feature) => feature.id !== 'connect' || K.config.developerMode === true);

  const send = async (type) => {
    const reply = await chrome.runtime.sendMessage({ type });
    if (reply?.error) throw new Error(reply.error);
    return reply;
  };
  const prefs = {
    get: async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback,
    set: (key, value) => chrome.storage.local.set({ [key]: value }),
  };

  const host = h('kaizen-widget');
  const shadow = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(K.styles);
  shadow.adoptedStyleSheets = [sheet];

  const notice = h('div', { class: 'notice' },
    'Meals currently uses sample menus. Nothing is ordered in the real app.');
  const body = h('div', { class: 'body', role: 'tabpanel' });
  const status = h('div', { class: 'status', role: 'status', hidden: true });
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const panel = h('section', { class: 'panel', 'aria-label': 'Kaizen', hidden: true },
    h('div', { class: 'top' }, tabs,
      h('button', { class: 'close', 'aria-label': 'Close', onclick: () => toggle(false) }, '×')),
    notice, body, status);
  const launcher = h('button', { class: 'launcher', onclick: () => toggle(true) }, 'Rooms & meals');
  shadow.append(panel, launcher);

  let statusTimer;
  const announce = (text) => {
    status.textContent = text;
    status.hidden = false;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => (status.hidden = true), 6000);
  };

  let current = null;
  let leave = null;
  const openFeature = async (feature) => {
    current = feature;
    leave?.();
    leave = null;
    for (const tab of tabs.children) {
      tab.setAttribute('aria-selected', String(tab.dataset.id === feature.id));
    }
    const source = feature.needs ? K.sourceFor(feature.needs) : null;
    notice.hidden = !source?.isDemo;
    // Each opening gets its own root, so a slow feature cannot draw into the next one.
    const root = h('div');
    body.replaceChildren(root);
    try {
      const cleanup = await feature.render(root, { source, prefs, send, announce });
      if (body.contains(root)) leave = cleanup ?? null;
      else cleanup?.();
    } catch (error) {
      root.replaceChildren(h('p', { class: 'text bad' }, `This did not load: ${error.message}`));
    }
  };

  const toggle = (open = panel.hidden) => {
    panel.hidden = !open;
    launcher.hidden = open;
    if (open) {
      // Reopen from scratch so "free now" really means now.
      openFeature(current ?? features[0]);
      panel.querySelector('[aria-selected="true"]').focus();
    } else {
      leave?.();
      leave = null;
      launcher.focus();
    }
  };

  for (const feature of features) {
    tabs.append(h('button', {
      class: 'tab', role: 'tab', 'data-id': feature.id, onclick: () => openFeature(feature),
    }, feature.title));
  }

  // Keep typing in the widget from triggering the app's own keyboard handling.
  for (const type of ['keydown', 'keyup', 'keypress']) {
    host.addEventListener(type, (event) => {
      event.stopPropagation();
      if (type === 'keydown' && event.key === 'Escape') toggle(false);
    });
  }
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'widget:toggle') toggle();
  });

  document.documentElement.append(host);

  if ((await send('recording:status')).on) {
    current = features.find((f) => f.id === 'connect') ?? null;
    toggle(true);
  }
})();
