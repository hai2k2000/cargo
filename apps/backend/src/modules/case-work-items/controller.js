const { ok, created, error } = require('../../lib/http');
const { readJsonBody } = require('../../lib/request');
const { listCaseWorkItemsByBooking, createCaseWorkItem, updateCaseWorkItem } = require('./service');
const { requirePermission } = require('../../lib/permissions');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

async function handleCaseWorkItemsByBooking(req, res, bookingJobId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    const items = await listCaseWorkItemsByBooking({ organizationId, bookingJobId });
    return ok(res, items, { bookingJobId });
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const payload = await readJsonBody(req);
    const item = await createCaseWorkItem({ organizationId, bookingJobId, payload });
    return created(res, item);
  }

  return false;
}

async function handleCaseWorkItemById(req, res, workItemId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method !== 'PATCH') return false;
  if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
  const payload = await readJsonBody(req);
  const item = await updateCaseWorkItem({ organizationId, workItemId, payload });
  return ok(res, item);
}

module.exports = {
  handleCaseWorkItemsByBooking,
  handleCaseWorkItemById,
};
