const DEPLOYMENT_TRANSITIONS = {
  Pending: ['In Progress', 'Failed'],
  'In Progress': ['Successful', 'Failed', 'Rolled Back'],
  Successful: ['Rolled Back'],
  Failed: ['Pending', 'In Progress', 'Rolled Back'],
  'Rolled Back': [],
};

const INCIDENT_TRANSITIONS = {
  Open: ['Investigating', 'Identified', 'Monitoring', 'Resolved', 'Closed'],
  Investigating: ['Identified', 'Monitoring', 'Resolved', 'Closed'],
  Identified: ['Monitoring', 'Investigating', 'Resolved', 'Closed'],
  Monitoring: ['Investigating', 'Identified', 'Resolved', 'Closed'],
  Resolved: ['Closed', 'Investigating'],
  Closed: ['Investigating'],
};

const RELEASE_TRANSITIONS = {
  Draft: ['Planned', 'Ready for Approval'],
  Planned: ['Draft', 'Ready for Approval'],
  'Ready for Approval': ['Approved', 'Draft', 'Planned'],
  Approved: ['Deployed', 'Failed', 'Rolled Back', 'Planned'],
  Deployed: ['Rolled Back'],
  Failed: ['Planned', 'Ready for Approval', 'Rolled Back'],
  'Rolled Back': ['Planned'],
};

const canTransition = (map, fromStatus, toStatus) => {
  if (fromStatus === toStatus) return true;
  const allowed = map[fromStatus] || [];
  return allowed.includes(toStatus);
};

module.exports = {
  DEPLOYMENT_TRANSITIONS,
  INCIDENT_TRANSITIONS,
  RELEASE_TRANSITIONS,
  canTransition,
};
