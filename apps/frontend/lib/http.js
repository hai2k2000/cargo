const apiBase = process.env.API_BASE_URL || 'http://127.0.0.1:3200/api';
const organizationId = process.env.DEFAULT_ORGANIZATION_ID || '1be23524-a64b-4aee-a46a-fd93b0dd77c1';
const defaultUserId = process.env.DEFAULT_USER_ID || '';

async function fetchJson(path, options = {}) {
  const headers = {
    'x-organization-id': organizationId,
    ...(defaultUserId ? { 'x-user-id': defaultUserId } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${apiBase}${path}`, {
    ...options,
    headers,
  });
  const text = await res.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const apiMessage = payload?.error?.message || payload?.message || text || `API ${path} failed: ${res.status}`;
    const err = new Error(apiMessage);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

function parseForm(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error('Form payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      const params = new URLSearchParams(body);
      const data = {};
      for (const [key, value] of params.entries()) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          data[key] = Array.isArray(data[key]) ? [...data[key], value] : [data[key], value];
        } else {
          data[key] = value;
        }
      }
      resolve(data);
    });
    req.on('error', reject);
  });
}

function redirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

async function fetchJsonWithUser(path, userId, options = {}) {
  return fetchJson(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(userId ? { 'x-user-id': userId } : {}),
    },
  });
}

module.exports = {
  fetchJson,
  fetchJsonWithUser,
  parseForm,
  redirect,
  organizationId,
  apiBase,
  defaultUserId,
};
