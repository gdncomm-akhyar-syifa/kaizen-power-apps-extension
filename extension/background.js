importScripts('config.js');

const MAX_CALLS = 300;

// storage.session lives in memory and is wiped when the browser closes.
const load = async () => ({
  recordingTabId: null,
  calls: [],
  ...(await chrome.storage.session.get(['recordingTabId', 'calls'])),
});

const handlers = {
  async 'recording:status'(message, tabId) {
    const { recordingTabId, calls } = await load();
    return { on: recordingTabId === tabId, count: calls.length };
  },
  async 'recording:start'(message, tabId) {
    await chrome.storage.session.set({ recordingTabId: tabId, calls: [] });
    // Reload so the calls the app makes while starting up are caught too.
    await chrome.tabs.reload(tabId);
    return {};
  },
  async 'recording:stop'(message, tabId) {
    await chrome.storage.session.set({ recordingTabId: null });
    await chrome.tabs.sendMessage(tabId, { type: 'recording:changed', on: false });
    return {};
  },
  async 'recording:call'({ call }, tabId) {
    const { recordingTabId, calls } = await load();
    if (recordingTabId === tabId && calls.length < MAX_CALLS) {
      await chrome.storage.session.set({ calls: [...calls, call] });
    }
    return {};
  },
  async 'recording:get'() {
    return { calls: (await load()).calls };
  },
  async 'recording:clear'() {
    await chrome.storage.session.set({ calls: [] });
    return {};
  },
};

// Sent to every frame in the tab. No answer means the app has not loaded that list yet.
const readLive = async (message, tabId) => {
  try {
    return (await chrome.tabs.sendMessage(tabId, message)) ?? { notReady: true };
  } catch {
    return { notReady: true };
  }
};

// Recording steps run one at a time, so two calls arriving together cannot overwrite each other.
let queue = Promise.resolve();

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (!sender.tab) return false;
  if (message.type === 'live:read') {
    readLive(message, sender.tab.id).then(respond);
    return true;
  }
  const handler = handlers[message.type];
  if (!handler) return false;
  queue = queue
    .then(() => handler(message, sender.tab.id))
    .then(respond, (error) => respond({ error: error.message }));
  return true;
});

// The toolbar button toggles the widget, or opens the app when the tab does not have it.
chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'widget:toggle' }, { frameId: 0 });
  } catch {
    await chrome.tabs.create({ url: Kaizen.config.appUrl });
  }
});
