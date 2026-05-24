const { route } = require('./lib/router');
const { prisma } = require('./lib/prisma');
const { ok } = require('./lib/http');
const { handleClients, handleClientById, handleClientActivity, handleClientCustomerFieldDefinitions, handleClientCustomerFieldDefinitionById, handleClientBulk } = require('./modules/clients/controller');
const { handleClientPartners, handleClientPartnerById } = require('./modules/client-partners/controller');
const { handleClientLocations, handleClientLocationById } = require('./modules/client-locations/controller');
const { handleInspectors, handleInspectorById, handleInspectorBulk } = require('./modules/inspectors/controller');
const { handleInspectorRates, handleInspectorRateById } = require('./modules/inspector-rates/controller');
const { handleImportBatches, handleImportBatchById, handleImportBatchRows, handleImportBatchRowById, handleImportBatchValidate } = require('./modules/import-batches/controller');
const { handleBookingJobs, handleBookingJobById, handleBookingJobImportCommit, handleBookingJobAction } = require('./modules/booking-jobs/controller');
const { handleAssignments, handleAssignmentById, handleAssignmentsByBooking, handleAssignmentAction } = require('./modules/assignments/controller');
const { handleWorkLogs, handleWorkLogById, handleWorkLogsByAssignment } = require('./modules/work-logs/controller');
const { handleBookingActivityLogs, handleAssignmentActivityLogs, handlePaymentRequestActivityLogs } = require('./modules/activity-logs/controller');
const { handleActionCatalog, handlePermissionRolloutReport, handlePermissionSecurityReport } = require('./modules/meta/controller');
const { handlePaymentRequests, handlePaymentRequestById, handlePaymentRequestAction, handlePaymentRequestLines, handlePaymentRequestLineById, handlePaymentRequestInvoices, handlePaymentRequestInvoiceById, handlePaymentRequestAttachments, handlePaymentRequestAttachmentById, handlePaymentRequestAttachProofFromQueue, handlePaymentRequestProofAttachment, handlePaymentRequestDisbursements, handlePaymentDisbursementById } = require('./modules/payment-requests/controller');
const { handleCostRecords, handleCostRecordById, handleBookingCostSummary } = require('./modules/cost-records/controller');
const { handleApprovalInbox, handleQueueViews, handleQueueBulkActions } = require('./modules/approval-inbox/controller');
const { handleAlerts, handleAlertBulkActions, handleAlertById, handleAlertMonitoringSummary } = require('./modules/alerts/controller');
const { handleDashboardOverview } = require('./modules/dashboard/controller');
const { handleUsers, handleUserById, handleUserPermissionDetail, handleUserPermissionRole, handleUserPermissionGrant } = require('./modules/users/controller');
const { handleBoardColumns, handleBoardColumnByKey, handleBoardRecordCustomValue } = require('./modules/board-columns/controller');
const { handleBoardViews, handleBoardViewById } = require('./modules/board-views/controller');
const { handleCaseParticipantsByBooking, handleCaseParticipantById } = require('./modules/case-participants/controller');
const { handleCaseWorkItemsByBooking, handleCaseWorkItemById } = require('./modules/case-work-items/controller');
const { handlePaymentItemsByBooking, handlePaymentItemById } = require('./modules/payment-items/controller');
const { handleWorkspaceMenu } = require('./modules/workspace-menu/controller');
const { handleWorkspaceFavorites } = require('./modules/workspace-favorites/controller');
const { handleBookingDocuments } = require('./modules/booking-documents/controller');
const { handleBookingReportAssets } = require('./modules/booking-report-assets/controller');
async function handleApiHealth(req, res) {
  let db = 'ok';
  try {
    await prisma.$queryRawUnsafe('SELECT 1');
  } catch (e) {
    db = 'error';
  }

  return ok(res, {
    ok: db === 'ok',
    service: 'cargo-backend',
    db,
    time: new Date().toISOString(),
  });
}

const routes = [
  route('GET', '/api/meta/action-catalog', handleActionCatalog),
  route('GET', '/api/meta/permission-rollout-report', handlePermissionRolloutReport),
  route('GET', '/api/meta/permission-security-report', handlePermissionSecurityReport),
  route('POST', '/api/meta/permission-security-report', handlePermissionSecurityReport),
  route('GET', '/api/health', handleApiHealth),
  route('GET', '/health', handleApiHealth),

  route('GET', '/api/clients', handleClients),
  route('POST', '/api/clients', handleClients),
  route('POST', '/api/clients/bulk', handleClientBulk),
  route('GET', '/api/client-partners', handleClientPartners),
  route('POST', '/api/client-partners', handleClientPartners),
  route('GET', '/api/client-locations', handleClientLocations),
  route('POST', '/api/client-locations', handleClientLocations),
  route('GET', '/api/workspace-menu', handleWorkspaceMenu),
  route('PUT', '/api/workspace-menu', handleWorkspaceMenu),
  route('GET', '/api/workspace-favorites', handleWorkspaceFavorites),
  route('PUT', '/api/workspace-favorites', handleWorkspaceFavorites),
  route('GET', /^\/api\/clients\/([^/]+)$/, handleClientById),
  route('PATCH', /^\/api\/clients\/([^/]+)$/, handleClientById),
  route('GET', /^\/api\/clients\/([^/]+)\/activity$/, handleClientActivity),
  route('GET', /^\/api\/clients\/([^/]+)\/customer-field-definitions$/, handleClientCustomerFieldDefinitions),
  route('POST', /^\/api\/clients\/([^/]+)\/customer-field-definitions$/, handleClientCustomerFieldDefinitions),
  route('PATCH', /^\/api\/clients\/([^/]+)\/customer-field-definitions\/([^/]+)$/, handleClientCustomerFieldDefinitionById),
  route('GET', /^\/api\/client-partners\/([^/]+)$/, handleClientPartnerById),
  route('PATCH', /^\/api\/client-partners\/([^/]+)$/, handleClientPartnerById),
  route('GET', /^\/api\/client-locations\/([^/]+)$/, handleClientLocationById),
  route('PATCH', /^\/api\/client-locations\/([^/]+)$/, handleClientLocationById),

  route('GET', '/api/inspectors', handleInspectors),
  route('POST', '/api/inspectors', handleInspectors),
  route('POST', '/api/inspectors/bulk', handleInspectorBulk),
  route('GET', /^\/api\/inspectors\/([^/]+)$/, handleInspectorById),
  route('PATCH', /^\/api\/inspectors\/([^/]+)$/, handleInspectorById),
  route('GET', /^\/api\/inspectors\/([^/]+)\/rates$/, handleInspectorRates),
  route('POST', /^\/api\/inspectors\/([^/]+)\/rates$/, handleInspectorRates),
  route('PATCH', /^\/api\/inspectors\/([^/]+)\/rates\/([^/]+)$/, handleInspectorRateById),

  route('POST', '/api/work-logs', handleWorkLogs),
  route('PATCH', /^\/api\/work-logs\/([^/]+)$/, handleWorkLogById),
  route('GET', /^\/api\/assignments\/([^/]+)\/work-logs$/, handleWorkLogsByAssignment),

  route('GET', '/api/booking-documents', handleBookingDocuments),
  route('POST', '/api/booking-documents', handleBookingDocuments),
  route('PATCH', /^\/api\/booking-documents\/([^/]+)$/, handleBookingDocuments),
  route('DELETE', /^\/api\/booking-documents\/([^/]+)$/, handleBookingDocuments),
  route('GET', '/api/booking-report-assets', handleBookingReportAssets),
  route('POST', '/api/booking-report-assets', handleBookingReportAssets),
  route('PATCH', /^\/api\/booking-report-assets\/([^/]+)$/, handleBookingReportAssets),
  route('DELETE', /^\/api\/booking-report-assets\/([^/]+)$/, handleBookingReportAssets),

  route('GET', '/api/payment-requests', handlePaymentRequests),
  route('GET', /^\/api\/payment-requests\/([^/]+)$/, handlePaymentRequestById),
  route('GET', /^\/api\/payment-requests\/([^/]+)\/activity-logs$/, handlePaymentRequestActivityLogs),
  route('GET', /^\/api\/payment-requests\/([^/]+)\/lines$/, handlePaymentRequestLines),
  route('GET', /^\/api\/payment-request-lines\/([^/]+)$/, handlePaymentRequestLineById),
  route('GET', /^\/api\/payment-requests\/([^/]+)\/invoices$/, handlePaymentRequestInvoices),
  route('GET', /^\/api\/payment-invoices\/([^/]+)$/, handlePaymentRequestInvoiceById),
  route('GET', /^\/api\/payment-requests\/([^/]+)\/attachments$/, handlePaymentRequestAttachments),
  route('GET', /^\/api\/payment-attachments\/([^/]+)$/, handlePaymentRequestAttachmentById),
  route('GET', /^\/api\/payment-requests\/([^/]+)\/disbursements$/, handlePaymentRequestDisbursements),
  route('GET', /^\/api\/payment-disbursements\/([^/]+)$/, handlePaymentDisbursementById),
  route('POST', /^\/api\/payment-requests\/([^/]+)\/actions\/(submit|coordinator-approve|coordinator-reject|finance-approve|finance-reject|mark-paid)$/, handlePaymentRequestAction),
  route('POST', /^\/api\/payment-requests\/([^/]+)\/queue-attach-proof$/, handlePaymentRequestAttachProofFromQueue),
  route('POST', /^\/api\/payment-requests\/([^/]+)\/proof-attachments$/, handlePaymentRequestProofAttachment),

  route('GET', '/api/approval-inbox', handleApprovalInbox),
  route('GET', '/api/queue-views', handleQueueViews),
  route('POST', '/api/queue-bulk-actions', handleQueueBulkActions),

  route('GET', '/api/alerts', handleAlerts),
  route('POST', '/api/alerts/bulk-actions', handleAlertBulkActions),
  route('GET', '/api/alerts/monitoring-summary', handleAlertMonitoringSummary),
  route('PATCH', /^\/api\/alerts\/([^/]+)$/, handleAlertById),

  route('GET', '/api/dashboard/overview', handleDashboardOverview),
  route('GET', '/api/users', (req, res) => handleUsers(req, res, { url: new URL(req.url, 'http://127.0.0.1') })),
  route('GET', /^\/api\/users\/([^/]+)$/, handleUserById),
  route('PATCH', /^\/api\/users\/([^/]+)$/, handleUserById),
  route('GET', /^\/api\/users\/([^/]+)\/permissions$/, handleUserPermissionDetail),
  route('PATCH', /^\/api\/users\/([^/]+)\/permission-role$/, handleUserPermissionRole),
  route('POST', /^\/api\/users\/([^/]+)\/permission-grants$/, handleUserPermissionGrant),
  route('DELETE', /^\/api\/users\/([^/]+)\/permission-grants$/, handleUserPermissionGrant),

  route('GET', '/api/board-columns', handleBoardColumns),
  route('PATCH', /^\/api\/board-columns\/([^/]+)$/, handleBoardColumnByKey),
  route('DELETE', /^\/api\/board-columns\/([^/]+)$/, handleBoardColumnByKey),
  route('PATCH', /^\/api\/booking-jobs\/([^/]+)\/custom-fields\/([^/]+)$/, handleBoardRecordCustomValue),

  route('GET', '/api/board-views', handleBoardViews),
  route('PATCH', /^\/api\/board-views\/([^/]+)$/, handleBoardViewById),
  route('DELETE', /^\/api\/board-views\/([^/]+)$/, handleBoardViewById),
  route('POST', /^\/api\/board-views\/([^/]+)$/, handleBoardViewById),

  route('GET', '/api/cost-records', handleCostRecords),
  route('PATCH', /^\/api\/cost-records\/([^/]+)$/, handleCostRecordById),
  route('DELETE', /^\/api\/cost-records\/([^/]+)$/, handleCostRecordById),
  route('GET', /^\/api\/booking-jobs\/([^/]+)\/cost-summary$/, handleBookingCostSummary),

  route('GET', /^\/api\/booking-jobs\/([^/]+)\/participants$/, handleCaseParticipantsByBooking),
  route('POST', /^\/api\/booking-jobs\/([^/]+)\/participants$/, handleCaseParticipantsByBooking),
  route('PATCH', /^\/api\/case-participants\/([^/]+)$/, handleCaseParticipantById),
  route('GET', /^\/api\/booking-jobs\/([^/]+)\/work-items$/, handleCaseWorkItemsByBooking),
  route('POST', /^\/api\/booking-jobs\/([^/]+)\/work-items$/, handleCaseWorkItemsByBooking),
  route('PATCH', /^\/api\/case-work-items\/([^/]+)$/, handleCaseWorkItemById),
  route('GET', /^\/api\/booking-jobs\/([^/]+)\/payment-items$/, handlePaymentItemsByBooking),
  route('PATCH', /^\/api\/payment-items\/([^/]+)$/, handlePaymentItemById),

  route('POST', '/api/assignments', handleAssignments),
  route('GET', /^\/api\/booking-jobs\/([^/]+)\/assignments$/, handleAssignmentsByBooking),
  route('GET', /^\/api\/assignments\/([^/]+)$/, handleAssignmentById),
  route('POST', /^\/api\/assignments\/([^/]+)\/actions\/(confirm|start|complete|cancel)$/, handleAssignmentAction),
  route('GET', /^\/api\/assignments\/([^/]+)\/activity-logs$/, handleAssignmentActivityLogs),

  route('GET', '/api/booking-jobs', handleBookingJobs),
  route('POST', '/api/booking-jobs', handleBookingJobs),
  route('GET', /^\/api\/booking-jobs\/([^/]+)$/, handleBookingJobById),
  route('PATCH', /^\/api\/booking-jobs\/([^/]+)$/, handleBookingJobById),
  route('POST', /^\/api\/import-batches\/([^/]+)\/actions\/commit$/, handleBookingJobImportCommit),
  route('POST', /^\/api\/booking-jobs\/([^/]+)\/actions\/(mark-ready-for-assignment|reopen|close|mark-cost-ready|start-cost-review|finalize-cost|move-to-waiting-info|mark-inspection-active|mark-evidence-processing|mark-final-review|mark-case-completed|request-certificate|mark-certificate-received|mark-certificate-verified)$/, handleBookingJobAction),
  route('GET', /^\/api\/booking-jobs\/([^/]+)\/activity-logs$/, handleBookingActivityLogs),

  route('GET', '/api/import-batches', handleImportBatches),
  route('POST', '/api/import-batches', handleImportBatches),
  route('GET', /^\/api\/import-batches\/([^/]+)$/, handleImportBatchById),
  route('POST', /^\/api\/import-batches\/([^/]+)\/actions\/validate$/, handleImportBatchValidate),
  route('GET', /^\/api\/import-batches\/([^/]+)\/rows$/, handleImportBatchRows),
  route('GET', /^\/api\/import-batches\/([^/]+)\/rows\/([^/]+)$/, handleImportBatchRowById),
];

module.exports = { routes };
