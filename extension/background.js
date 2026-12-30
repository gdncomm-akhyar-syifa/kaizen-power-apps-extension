importScripts('config.js');

// The page bridge reads only the room and booking lists. No recording or export pipeline.
const readLive = async (message, tabId) => {
  try {
    return (await chrome.tabs.sendMessage(tabId, message)) ?? { notReady: true };
  } catch {
    return { notReady: true };
  }
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (!sender.tab || message.type !== 'live:read') return false;
  readLive(message, sender.tab.id).then(respond);
  return true;
});

chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'widget:toggle' }, { frameId: 0 });
  } catch {
    await chrome.tabs.create({ url: Kaizen.config.appUrl });
  }
});
