const { ok, created } = require('../../lib/http');
const { readJsonBody } = require('../../lib/body');
const { listBookingReportAssets, createBookingReportAsset, updateBookingReportAsset, deleteBookingReportAsset } = require('./service');
const { requirePermission } = require('../../lib/permissions');

async function handleBookingReportAssets(req, res, id) {
  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    const bookingJobId = req.url ? new URL(req.url, 'http://localhost').searchParams.get('bookingJobId') : null;
    const data = await listBookingReportAssets(bookingJobId);
    return ok(res, data);
  }
  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const body = await readJsonBody(req);
    const data = await createBookingReportAsset(body);
    return created(res, data);
  }
  if (id && req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const body = await readJsonBody(req);
    const data = await updateBookingReportAsset(id, body);
    return ok(res, data);
  }
  if (id && req.method === 'DELETE') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    await deleteBookingReportAsset(id);
    res.writeHead(204);
    res.end();
    return true;
  }
  return false;
}

module.exports = { handleBookingReportAssets };
