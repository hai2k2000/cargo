const { prisma, paymentRequestSelect, serializePaymentAttachment, enrichPaymentRequest } = require('../lib');

async function listPaymentRequests({ organizationId, bookingJobId, inspectorId, requestStatus, page, pageSize, skip }) {
  const where = { organizationId, ...(bookingJobId ? { bookingJobId } : {}), ...(inspectorId ? { inspectorId } : {}), ...(requestStatus ? { requestStatus } : {}) };
  const [total, items] = await Promise.all([
    prisma.paymentRequest.count({ where }),
    prisma.paymentRequest.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize, select: paymentRequestSelect() }),
  ]);
  return { items: items.map(enrichPaymentRequest), meta: { page, pageSize, total, totalPages: Math.max(Math.ceil(total / pageSize), 1) } };
}

async function getPaymentRequestDetail({ organizationId, paymentRequestId }) {
  const item = await prisma.paymentRequest.findFirst({ where: { id: paymentRequestId, organizationId }, select: paymentRequestSelect() });
  if (!item) { const err = new Error('Payment request not found'); err.code = 'PAYMENT_REQUEST_NOT_FOUND'; throw err; }
  const [latestActivity, activityRows] = await Promise.all([
    prisma.activityLog.findFirst({ where: { organizationId, entityType: 'PAYMENT_REQUEST', entityId: paymentRequestId }, orderBy: { createdAt: 'desc' }, select: { id: true, action: true, actorUserId: true, metadataJson: true, createdAt: true, actorUser: { select: { id: true, fullName: true, email: true } } } }),
    prisma.activityLog.findMany({ where: { organizationId, entityType: 'PAYMENT_REQUEST', entityId: paymentRequestId }, orderBy: { createdAt: 'desc' }, select: { action: true, createdAt: true }, take: 50 }),
  ]);
  return { ...enrichPaymentRequest({ ...item, attachments: item.attachments.map(serializePaymentAttachment) }), latestActivity, activitySummary: { total: activityRows.length, latestAt: activityRows[0]?.createdAt || null, actions: activityRows.reduce((acc, row) => { acc[row.action] = (acc[row.action] || 0) + 1; return acc; }, {}) } };
}

module.exports = { listPaymentRequests, getPaymentRequestDetail };
