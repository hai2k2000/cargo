const { prisma } = require('../../lib/prisma');

async function listBookingDocuments(bookingJobId) {
  return prisma.bookingDocument.findMany({
    where: { bookingJobId },
    orderBy: [{ createdAt: 'asc' }],
  });
}

async function createBookingDocument(payload) {
  return prisma.bookingDocument.create({
    data: {
      bookingJobId: payload.bookingJobId,
      category: payload.category || null,
      label: payload.label,
      status: payload.status || null,
      notes: payload.notes || null,
      fileUrl: payload.fileUrl || null,
      isCertificate: Boolean(payload.isCertificate),
    },
  });
}

async function updateBookingDocument(id, payload) {
  return prisma.bookingDocument.update({
    where: { id },
    data: {
      category: payload.category !== undefined ? (payload.category || null) : undefined,
      label: payload.label !== undefined ? payload.label : undefined,
      status: payload.status !== undefined ? (payload.status || null) : undefined,
      notes: payload.notes !== undefined ? (payload.notes || null) : undefined,
      fileUrl: payload.fileUrl !== undefined ? (payload.fileUrl || null) : undefined,
      isCertificate: payload.isCertificate !== undefined ? Boolean(payload.isCertificate) : undefined,
    },
  });
}

async function deleteBookingDocument(id) {
  return prisma.bookingDocument.delete({ where: { id } });
}

module.exports = { listBookingDocuments, createBookingDocument, updateBookingDocument, deleteBookingDocument };
