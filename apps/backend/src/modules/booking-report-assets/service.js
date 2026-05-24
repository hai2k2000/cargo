const { prisma } = require('../../lib/prisma');

async function listBookingReportAssets(bookingJobId) {
  return prisma.bookingReportAsset.findMany({
    where: { bookingJobId },
    orderBy: [{ createdAt: 'asc' }],
  });
}

async function createBookingReportAsset(payload) {
  return prisma.bookingReportAsset.create({
    data: {
      bookingJobId: payload.bookingJobId,
      label: payload.label,
      fileUrl: payload.fileUrl || null,
      notes: payload.notes || null,
      lotRef: payload.lotRef || null,
      containerRef: payload.containerRef || null,
    },
  });
}

async function updateBookingReportAsset(id, payload) {
  return prisma.bookingReportAsset.update({
    where: { id },
    data: {
      label: payload.label !== undefined ? payload.label : undefined,
      fileUrl: payload.fileUrl !== undefined ? (payload.fileUrl || null) : undefined,
      notes: payload.notes !== undefined ? (payload.notes || null) : undefined,
      lotRef: payload.lotRef !== undefined ? (payload.lotRef || null) : undefined,
      containerRef: payload.containerRef !== undefined ? (payload.containerRef || null) : undefined,
    },
  });
}

async function deleteBookingReportAsset(id) {
  return prisma.bookingReportAsset.delete({ where: { id } });
}

module.exports = { listBookingReportAssets, createBookingReportAsset, updateBookingReportAsset, deleteBookingReportAsset };
