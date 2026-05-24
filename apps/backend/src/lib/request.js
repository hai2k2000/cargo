const { URL } = require('url');

function parseRequestUrl(req) {
  return new URL(req.url, 'http://127.0.0.1');
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getPagination(searchParams) {
  const page = Math.max(Number(searchParams.get('page') || 1), 1);
  const pageSize = Math.min(Math.max(Number(searchParams.get('pageSize') || 20), 1), 100);
  return { page, pageSize, skip: (page - 1) * pageSize };
}

module.exports = { parseRequestUrl, readJsonBody, getPagination };
