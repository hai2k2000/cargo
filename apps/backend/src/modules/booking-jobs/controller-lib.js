const { error } = require('../../lib/http');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;
const BOOKING_PATCH_BLOCKED_FIELDS = [
  'bookingStatus',
  'matchingStatus',
  'assignmentStatus',
  'approvalStatus',
  'costStatus',
  'riskLevel',
  'caseStage',
  'caseSubstatus',
  'evidenceStatus',
  'cloudUploadStatus',
  'verifycargoStatus',
  'finalizationStatus',
  'isBlocked',
  'blockedReason',
  'doneAt',
];

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

function requireOrganizationId(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
    return null;
  }
  return organizationId;
}

function getBlockedBookingPatchFields(payload) {
  return BOOKING_PATCH_BLOCKED_FIELDS.filter((field) => Object.prototype.hasOwnProperty.call(payload, field));
}

function getUserId(req) {
  return req.headers['x-user-id'] || null;
}

module.exports = {
  requireOrganizationId,
  getBlockedBookingPatchFields,
  getUserId,
};
