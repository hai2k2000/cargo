function sendJson(res, statusCode, payload) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  if (res.__requestId) headers['x-request-id'] = res.__requestId;
  if (res.__authMode) headers['x-auth-mode'] = res.__authMode;
  if (res.__requiredPermission) headers['x-required-permission'] = res.__requiredPermission;
  res.writeHead(statusCode, headers);
  res.end(JSON.stringify(payload));
}

function ok(res, data, meta) {
  const body = meta ? { data, meta } : { data };
  sendJson(res, 200, body);
}

function created(res, data, meta) {
  const body = meta ? { data, meta } : { data };
  sendJson(res, 201, body);
}

function error(res, statusCode, code, message, details) {
  sendJson(res, statusCode, {
    error: {
      code,
      message,
      details: details || null,
    },
  });
}

module.exports = { sendJson, ok, created, error };
