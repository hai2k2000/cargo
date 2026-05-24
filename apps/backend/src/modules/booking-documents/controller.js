const { ok, created } = require('../../lib/http');
const { readJsonBody } = require('../../lib/body');
const { listBookingDocuments, createBookingDocument, updateBookingDocument, deleteBookingDocument } = require('./service');
const { requirePermission } = require('../../lib/permissions');

async function handleBookingDocuments(req, res, id) {
  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    const bookingJobId = req.url ? new URL(req.url, 'http://localhost').searchParams.get('bookingJobId') : null;
    const data = await listBookingDocuments(bookingJobId);
    return ok(res, data);
  }
  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const body = await readJsonBody(req);
    const data = await createBookingDocument(body);
    return created(res, data);
  }
  if (id && req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const body = await readJsonBody(req);
    const data = await updateBookingDocument(id, body);
    return ok(res, data);
  }
  if (id && req.method === 'DELETE') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    await deleteBookingDocument(id);
    res.writeHead(204);
    res.end();
    return true;
  }
  return false;
}

module.exports = { handleBookingDocuments };
