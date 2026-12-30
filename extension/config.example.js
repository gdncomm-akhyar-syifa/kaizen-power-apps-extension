// Copy this file to config.js and fill it in. config.js is ignored by git: keep it that way.
(globalThis.Kaizen ??= {}).config = {
  // Both come from the address of the Power App:
  // https://apps.powerapps.com/play/e/<environment>/a/<app id>?tenantId=<tenant id>
  appId: '<app id>',
  appUrl: 'https://apps.powerapps.com/play/e/<environment>/a/<app id>?tenantId=<tenant id>',
  // Rooms missing from this app's own room lists (keeps External and other buildings visible).
  hiddenRooms: [{ building: 'Sarana Jaya', type: 'Internal', floor: 2 }],
};
