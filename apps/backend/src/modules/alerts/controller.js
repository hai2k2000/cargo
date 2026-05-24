const { ok, error } = require('../../lib/http');
const { parseRequestUrl, readJsonBody, getPagination } = require('../../lib/request');
const { ACTION_CONTRACT_VERSION } = require('../../contracts/actions');
const { requireOrganizationId, getUserId, handleKnownError } = require('../../lib/controller-helpers');
const { listAlerts, updateAlertStatus, bulkUpdateAlertStatus, getAlertMonitoringSummary } = require('./service');
const { requirePermission } = require('../../lib/permissions');

async function handleAlerts(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listAlerts({ organizationId, status: url.searchParams.get('status') || undefined, severity: url.searchParams.get('severity') || undefined, alertType: url.searchParams.get('alertType') || undefined, detectedBy: url.searchParams.get('detectedBy') || undefined, entityType: url.searchParams.get('entityType') || undefined, entityId: url.searchParams.get('entityId') || undefined, ...pagination });
    return ok(res, result.items, { ...result.meta, contractVersion: ACTION_CONTRACT_VERSION });
  }

  return false;
}

async function handleAlertBulkActions(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOOKING_WORKFLOW_TRANSITION'))) return true;
    try {
      const payload = await readJsonBody(req);
      return ok(res, await bulkUpdateAlertStatus({ organizationId, alertIds: payload.alertIds, status: payload.status, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'VALIDATION_ERROR', status: 400, responseCode: 'VALIDATION_ERROR', message: (e) => e.message || 'Invalid bulk alert action payload.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleAlertById(req, res, alertId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'BOOKING_WORKFLOW_TRANSITION'))) return true;
    try {
      const payload = await readJsonBody(req);
      return ok(res, await updateAlertStatus({ organizationId, alertId, status: payload.status, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [
        { code: 'ALERT_NOT_FOUND', status: 404, responseCode: 'ALERT_NOT_FOUND', message: (e) => e.message || 'Alert not found.' },
        { code: 'ALERT_INVALID_STATUS', status: 400, responseCode: 'ALERT_INVALID_STATUS', message: (e) => e.message || 'Invalid alert status.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleAlertMonitoringSummary(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    return ok(res, await getAlertMonitoringSummary({ organizationId }), { contractVersion: ACTION_CONTRACT_VERSION });
  }

  return false;
}

module.exports = { handleAlerts, handleAlertBulkActions, handleAlertById, handleAlertMonitoringSummary };
