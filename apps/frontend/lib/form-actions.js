const { handleBoardActions } = require('./board-actions');
const { handlePaymentActions } = require('./payment-actions');
const { handleBookingCaseActions } = require('./booking-case-actions');
const { handleAlertActions } = require('./alert-actions');
const { handleImportActions } = require('./import-actions');
const { handlePermissionActions } = require('./permission-actions');

async function handleFormActions(req, res, pathname) {
  const boardHandled = await handleBoardActions(req, res, pathname);
  if (boardHandled) return true;

  const paymentHandled = await handlePaymentActions(req, res, pathname);
  if (paymentHandled) return true;

  const bookingCaseHandled = await handleBookingCaseActions(req, res, pathname);
  if (bookingCaseHandled) return true;

  const alertHandled = await handleAlertActions(req, res, pathname);
  if (alertHandled) return true;

  const importHandled = await handleImportActions(req, res, pathname);
  if (importHandled) return true;

  const permissionHandled = await handlePermissionActions(req, res, pathname);
  if (permissionHandled) return true;

  return false;
}

module.exports = {
  handleFormActions,
};
