const { ok, error } = require('../../lib/http');
const { readJsonBody } = require('../../lib/request');
const { listPaymentItemsByBooking, updatePaymentItem } = require('./service');
const { requirePermission } = require('../../lib/permissions');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

async function handlePaymentItemsByBooking(req, res, bookingJobId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method !== 'GET') return false;
  if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;

  const items = await listPaymentItemsByBooking({ organizationId, bookingJobId });
  return ok(res, items, { bookingJobId });
}

async function handlePaymentItemById(req, res, paymentItemId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method !== 'PATCH') return false;
  if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
  const payload = await readJsonBody(req);
  const item = await updatePaymentItem({ organizationId, paymentItemId, payload });
  return ok(res, item);
}

module.exports = {
  handlePaymentItemsByBooking,
  handlePaymentItemById,
};
