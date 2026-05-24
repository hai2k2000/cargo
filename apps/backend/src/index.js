const http = require('http');
const { ok, error } = require('./lib/http');
const { parseRequestUrl } = require('./lib/request');
const { dispatchRoutes } = require('./lib/router');
const { routes } = require('./routes');
const { recordPermissionDiagnostic } = require('./lib/permission-diagnostics');

const port = Number(process.env.PORT || 3200);

function makeRequestId() {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function handleRequest(req, res) {
  const url = parseRequestUrl(req);
  const pathname = url.pathname;
  req.requestId = makeRequestId();
  res.__requestId = req.requestId;
  const startedAt = Date.now();
  const handled = await dispatchRoutes(req, res, pathname, routes);
  const durationMs = Date.now() - startedAt;
  recordPermissionDiagnostic({ method: req.method, pathname, authMode: res.__authMode || null, requiredPermission: res.__requiredPermission || null, statusCode: res.statusCode || 200 });
  console.log(JSON.stringify({ level: 'info', kind: 'request', requestId: req.requestId, method: req.method, pathname, statusCode: res.statusCode || 200, authMode: res.__authMode || null, requiredPermission: res.__requiredPermission || null, durationMs }));
  if (handled) return;
  return error(res, 404, 'NOT_FOUND', 'Route not found.');
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((err) => {
    console.error(err);
    return error(res, 500, 'INTERNAL_SERVER_ERROR', 'Unexpected server error.');
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`cargo-backend listening on http://127.0.0.1:${port}`);
});
