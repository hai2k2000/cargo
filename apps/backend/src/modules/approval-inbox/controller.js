const { ok, error } = require('../../lib/http');
const { parseRequestUrl, getPagination } = require('../../lib/request');
const { ACTION_CONTRACT_VERSION } = require('../../contracts/actions');
const { getApprovalInbox, getQueueViews, bulkRunQueueAction } = require('./service');
const { requirePermission } = require('../../lib/permissions');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

function getActorUserId(req) {
  return req.headers['x-user-id'] || null;
}

async function handleApprovalInbox(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await getApprovalInbox({
      organizationId,
      queue: url.searchParams.get('queue') || undefined,
      bookingStatus: url.searchParams.get('bookingStatus') || undefined,
      paymentStatus: url.searchParams.get('paymentStatus') || undefined,
      ...pagination,
    });
    return ok(res, result.items, { ...result.meta, contractVersion: ACTION_CONTRACT_VERSION });
  }

  return false;
}

async function handleQueueViews(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    const result = await getQueueViews({ organizationId });
    return ok(res, result, { contractVersion: ACTION_CONTRACT_VERSION });
  }

  return false;
}

async function handleQueueBulkActions(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    try {
      const payload = await require('../../lib/request').readJsonBody(req);
      const result = await bulkRunQueueAction({
        organizationId,
        queue: payload.queue,
        action: payload.action,
        itemIds: payload.itemIds,
        payload,
        actorUserId: getActorUserId(req),
      });
      return ok(res, result, { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (err.code === 'VALIDATION_ERROR') return error(res, 400, 'VALIDATION_ERROR', err.message || 'Invalid queue bulk action payload.');
      throw err;
    }
  }

  return false;
}

module.exports = { handleApprovalInbox, handleQueueViews, handleQueueBulkActions };
