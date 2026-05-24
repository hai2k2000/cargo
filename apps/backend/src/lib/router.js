function normalizeMethod(value) {
  return String(value || '').toUpperCase();
}

function route(method, pattern, handler) {
  return {
    method: normalizeMethod(method),
    pattern,
    handler,
  };
}

function matchPattern(pattern, pathname) {
  if (typeof pattern === 'string') {
    return pattern === pathname ? [] : null;
  }
  if (pattern instanceof RegExp) {
    const match = pathname.match(pattern);
    return match ? match.slice(1) : null;
  }
  return null;
}

async function dispatchRoutes(req, res, pathname, routes) {
  const method = normalizeMethod(req.method);
  for (const entry of routes) {
    if (entry.method !== method) continue;
    const params = matchPattern(entry.pattern, pathname);
    if (!params) continue;
    const handled = await entry.handler(req, res, ...params);
    if (handled !== false) return true;
  }
  return false;
}

module.exports = {
  route,
  dispatchRoutes,
};
