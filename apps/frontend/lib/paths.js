const path = require('path');

const APP_ROOT = path.resolve(__dirname, '..');
const PROJECT_ROOT = path.resolve(APP_ROOT, '..', '..');
const BACKEND_ROOT = path.resolve(PROJECT_ROOT, 'apps', 'backend');

module.exports = {
  APP_ROOT,
  PROJECT_ROOT,
  BACKEND_ROOT,
};
