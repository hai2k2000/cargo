function uniqueUsers(items = []) {
  const seen = new Set();
  return items.filter((item) => {
    if (!item?.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function presentUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email || null,
    role: user.role || null,
    title: user.title || null,
    status: user.status || null,
  };
}

function buildOwnershipPools({ clientAssignments = [], orgUsers = [] }) {
  const assignmentByRole = new Map();
  for (const row of clientAssignments) {
    if (!assignmentByRole.has(row.role)) assignmentByRole.set(row.role, []);
    assignmentByRole.get(row.role).push(presentUser(row.user));
  }

  const activeOrgUsers = orgUsers.filter((user) => user.status === 'ACTIVE');
  const byHint = (matcher) => uniqueUsers(activeOrgUsers.filter((user) => matcher(`${user.role || ''} ${user.title || ''} ${user.email || ''}`.toUpperCase())).map(presentUser));

  const coordinatorAssigned = uniqueUsers(assignmentByRole.get('COORDINATOR') || []);
  const raPtAssigned = uniqueUsers(assignmentByRole.get('ASSISTANT_MANAGER') || []);
  const ownerAssigned = uniqueUsers([...(assignmentByRole.get('ACCOUNT_MANAGER') || []), ...(assignmentByRole.get('COORDINATOR') || [])]);

  const coordinatorFallback = byHint((text) => text.includes('COORDINATOR'));
  const raPtFallback = byHint((text) => text.includes('ASSISTANT MANAGER') || text.includes('REPORTING ASSISTANT') || text.includes('RA/PT') || text.includes('RA PT') || text.includes('RAPT'));
  const ownerFallback = byHint((text) => text.includes('CURRENT OWNER') || text.includes('ACCOUNT MANAGER') || text.includes('MANAGER'));

  return {
    coordinators: {
      source: coordinatorAssigned.length ? 'client-assignment' : 'org-fallback',
      users: coordinatorAssigned.length ? coordinatorAssigned : coordinatorFallback,
    },
    raPtOwners: {
      source: raPtAssigned.length ? 'client-assignment' : 'org-fallback',
      users: raPtAssigned.length ? raPtAssigned : raPtFallback,
    },
    currentOwners: {
      source: ownerAssigned.length ? 'client-assignment' : 'org-fallback',
      users: ownerAssigned.length ? ownerAssigned : ownerFallback,
    },
  };
}

module.exports = { buildOwnershipPools };
