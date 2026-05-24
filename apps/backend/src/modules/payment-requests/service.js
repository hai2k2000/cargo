const { getPaymentRequestNextAvailableActions } = require('./lib');
const queries = require('./service/queries');
const drafts = require('./service/drafts');
const lines = require('./service/lines');
const invoices = require('./service/invoices');
const attachments = require('./service/attachments');
const disbursements = require('./service/disbursements');
const actions = require('./service/actions');

module.exports = {
  ...queries,
  ...drafts,
  ...lines,
  ...invoices,
  ...attachments,
  ...disbursements,
  ...actions,
  getPaymentRequestNextAvailableActions,
};
