// The extension files are plain scripts that add themselves to globalThis.Kaizen.
const path = require('node:path');

module.exports = (...files) => {
  for (const file of files) require(path.join(__dirname, '..', 'extension', file));
  return globalThis.Kaizen;
};
