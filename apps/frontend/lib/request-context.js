function parseCookies(req) {
  const raw = req.headers.cookie || '';
  return raw.split(';').map((part) => part.trim()).filter(Boolean).reduce((acc, part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return acc;
    const key = decodeURIComponent(part.slice(0, idx).trim());
    const value = decodeURIComponent(part.slice(idx + 1).trim());
    acc[key] = value;
    return acc;
  }, {});
}

function getCurrentUserId(req) {
  const cookies = parseCookies(req);
  return cookies.cargo_user_id || process.env.DEFAULT_USER_ID || '';
}

function hasCurrentUserId(req) {
  const cookies = parseCookies(req);
  return Boolean(cookies.cargo_user_id || process.env.DEFAULT_USER_ID);
}

function setCurrentUserCookie(res, userId) {
  const cookie = `cargo_user_id=${encodeURIComponent(userId || '')}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`;
  res.setHeader('Set-Cookie', cookie);
}

module.exports = {
  parseCookies,
  getCurrentUserId,
  hasCurrentUserId,
  setCurrentUserCookie,
};
