const fs = require('node:fs');
const path = require('node:path');

const config = {
  cartoApiKey: process.env.CARTO_API_KEY || '',
};
const output = `window.__APP_CONFIG__ = ${JSON.stringify(config)};\n`;

fs.writeFileSync(path.join(__dirname, '..', 'public', 'runtime-config.js'), output);
