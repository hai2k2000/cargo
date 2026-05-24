const { execFile } = require('child_process');
const path = require('path');
const { PROJECT_ROOT, BACKEND_ROOT } = require('./paths');

function execBundlePaymentItems() {
  const scriptPath = path.resolve(BACKEND_ROOT, 'scripts', 'bundle_payment_items_into_requests.js');
  return new Promise((resolve, reject) => {
    execFile('node', [scriptPath], {
      cwd: PROJECT_ROOT,
      env: {
        ...process.env,
        DEFAULT_ORGANIZATION_ID: process.env.DEFAULT_ORGANIZATION_ID || '1be23524-a64b-4aee-a46a-fd93b0dd77c1',
        DATABASE_URL: process.env.DATABASE_URL || 'postgresql://cargo_app_user:CHANGE_ME@127.0.0.1:5432/cargo_app?schema=public',
      },
    }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || err.message).trim()));
      resolve(stdout);
    });
  });
}

module.exports = {
  execBundlePaymentItems,
};
