const queries = require('./service/queries');
const mutations = require('./service/mutations');
const imports = require('./service/imports');
const actions = require('./service/actions');
const { getBookingNextAvailableActions } = require('./lib');

module.exports = {
  ...queries,
  ...mutations,
  ...imports,
  ...actions,
  getBookingNextAvailableActions,
};
