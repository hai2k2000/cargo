const { ok, error } = require('../../lib/http');
const { parseRequestUrl, getPagination } = require('../../lib/request');
const { ACTION_CONTRACT_VERSION } = require('../../contracts/actions');
const { listActivityLogs } = require('./service');
const { requirePermission } = require('../../lib/permissions');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

async function handleBookingActivityLogs(req, res, bookingJobId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listActivityLogs({
      organizationId,
      entityType: 'BOOKING_JOB',
      entityId: bookingJobId,
      ...pagination,
    });
    return ok(res, result.items, { ...result.meta, contractVersion: ACTION_CONTRACT_VERSION });
  }

  return false;
}

async function handleAssignmentActivityLogs(req, res, assignmentId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listActivityLogs({
      organizationId,
      entityType: 'ASSIGNMENT',
      entityId: assignmentId,
      ...pagination,
    });
    return ok(res, result.items, { ...result.meta, contractVersion: ACTION_CONTRACT_VERSION });
  }

  return false;
}

async function handlePaymentRequestActivityLogs(req, res, paymentRequestId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listActivityLogs({
      organizationId,
      entityType: 'PAYMENT_REQUEST',
      entityId: paymentRequestId,
      ...pagination,
    });
    return ok(res, result.items, { ...result.meta, contractVersion: ACTION_CONTRACT_VERSION });
  }

  return false;
}

module.exports = { handleBookingActivityLogs, handleAssignmentActivityLogs, handlePaymentRequestActivityLogs };
