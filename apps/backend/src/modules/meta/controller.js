const { ok } = require('../../lib/http');
const { ACTION_CONTRACT_VERSION, BOOKING_ACTION_METADATA, ASSIGNMENT_ACTION_METADATA, PAYMENT_REQUEST_ACTION_METADATA } = require('../../contracts/actions');
const { requirePermission } = require('../../lib/permissions');
const { listPermissionDiagnostics, clearPermissionDiagnostics } = require('../../lib/permission-diagnostics');

async function handleActionCatalog(req, res) {
  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    return ok(res, {
      version: ACTION_CONTRACT_VERSION,
      actionCatalog: {
        booking: BOOKING_ACTION_METADATA,
        assignment: ASSIGNMENT_ACTION_METADATA,
        paymentRequest: PAYMENT_REQUEST_ACTION_METADATA,
      },
    }, {
      contractVersion: ACTION_CONTRACT_VERSION,
    });
  }

  return false;
}

async function handlePermissionRolloutReport(req, res) {
  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'WORKSPACE_MANAGE'))) return true;
    const url = new URL(req.url, 'http://127.0.0.1');
    return ok(res, listPermissionDiagnostics({ minutes: url.searchParams.get('minutes') }));
  }
  return false;
}

async function handlePermissionSecurityReport(req, res) {
  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'WORKSPACE_MANAGE'))) return true;
    const url = new URL(req.url, 'http://127.0.0.1');
    return ok(res, listPermissionDiagnostics({ minutes: url.searchParams.get('minutes') }));
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'WORKSPACE_MANAGE'))) return true;
    return ok(res, clearPermissionDiagnostics());
  }

  return false;
}

module.exports = {
  handleActionCatalog,
  handlePermissionRolloutReport,
  handlePermissionSecurityReport,
  ACTION_CONTRACT_VERSION,
};
