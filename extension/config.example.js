// Copy this file to config.js and fill it in. config.js is ignored by git: keep it that way.
(globalThis.Kaizen ??= {}).config = {
  // Both come from the address of the Power App:
  // https://apps.powerapps.com/play/e/<environment>/a/<app id>?tenantId=<tenant id>
  appId: '<app id>',
  appUrl: 'https://apps.powerapps.com/play/e/<environment>/a/<app id>?tenantId=<tenant id>',
  // Rooms the app itself leaves out of its lists, for example:
  // { building: 'Main building', type: 'Internal', floor: 2 }
  hiddenRooms: [],
  // Set true only when helping develop or troubleshoot Kaizen.
  developerMode: false,
};
