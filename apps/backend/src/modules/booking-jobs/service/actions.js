const { prisma, bookingTransitionError, bookingJobDetailSelect, BOOKING_ACTION_RULES } = require('../lib');

async function transitionBookingJob({ organizationId, bookingJobId, action, reason, actorUserId }) {
  const booking = await prisma.bookingJob.findFirst({ where: { id: bookingJobId, organizationId }, select: { id: true, bookingStatus: true, matchingStatus: true, assignmentStatus: true, approvalStatus: true, costStatus: true, remarks: true, requestCertificates: true, certificateRequested: true, certificateReceived: true, certificateVerified: true } });
  if (!booking) throw bookingTransitionError('BOOKING_JOB_NOT_FOUND', 'Booking job not found');

  const rule = BOOKING_ACTION_RULES[action];
  if (!rule) throw bookingTransitionError('BOOKING_INVALID_ACTION', 'Invalid booking action');
  if (!rule.from.includes(booking.bookingStatus)) throw bookingTransitionError('BOOKING_INVALID_STATE', `Action ${action} is not allowed when bookingStatus=${booking.bookingStatus}.`);
  if (rule.validate) await rule.validate(booking, { reason, organizationId, actorUserId });

  const nextStatus = rule.resolveNextStatus(booking, { reason });
  const extraPatch = rule.buildPatch ? rule.buildPatch({ booking, reason }) : {};

  return prisma.$transaction(async (tx) => {
    const updated = await tx.bookingJob.update({ where: { id: bookingJobId }, data: { bookingStatus: nextStatus, ...extraPatch }, select: bookingJobDetailSelect() });
    await tx.activityLog.create({ data: { organizationId, entityType: 'BOOKING_JOB', entityId: booking.id, action: `BOOKING_ACTION_${action.replace(/-/g, '_').toUpperCase()}`, actorUserId: actorUserId || null, oldDataJson: { bookingStatus: booking.bookingStatus, matchingStatus: booking.matchingStatus, assignmentStatus: booking.assignmentStatus, approvalStatus: booking.approvalStatus, costStatus: booking.costStatus, remarks: booking.remarks, requestCertificates: booking.requestCertificates, certificateRequested: booking.certificateRequested, certificateReceived: booking.certificateReceived, certificateVerified: booking.certificateVerified }, newDataJson: { bookingStatus: updated.bookingStatus, matchingStatus: updated.matchingStatus, assignmentStatus: updated.assignmentStatus, approvalStatus: updated.approvalStatus, costStatus: updated.costStatus, remarks: updated.remarks, requestCertificates: updated.requestCertificates, certificateRequested: updated.certificateRequested, certificateReceived: updated.certificateReceived, certificateVerified: updated.certificateVerified }, metadataJson: { action, reason: reason || null, actorUserId: actorUserId || null } } });
    return updated;
  });
}

module.exports = { transitionBookingJob };
