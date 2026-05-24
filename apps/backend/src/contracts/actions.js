const ACTION_CONTRACT_VERSION = '2026-04-06.b18';

const BOOKING_ACTION_METADATA = {
  'mark-ready-for-assignment': {
    label: 'Mark ready for assignment',
    icon: 'clipboard-check',
    intent: 'primary',
    kind: 'workflow',
  },
  reopen: {
    label: 'Reopen booking',
    icon: 'rotate-ccw',
    intent: 'warning',
    kind: 'workflow',
  },
  close: {
    label: 'Close booking',
    icon: 'archive',
    intent: 'success',
    kind: 'workflow',
  },
  'mark-cost-ready': {
    label: 'Mark cost ready',
    icon: 'receipt-text',
    intent: 'primary',
    kind: 'workflow',
  },
  'start-cost-review': {
    label: 'Start cost review',
    icon: 'search-check',
    intent: 'warning',
    kind: 'workflow',
  },
  'finalize-cost': {
    label: 'Finalize cost',
    icon: 'badge-dollar-sign',
    intent: 'success',
    kind: 'workflow',
  },
  'move-to-waiting-info': {
    label: 'Move to waiting info',
    icon: 'list-todo',
    intent: 'primary',
    kind: 'case-workflow',
  },
  'mark-inspection-active': {
    label: 'Mark inspection active',
    icon: 'truck',
    intent: 'primary',
    kind: 'case-workflow',
  },
  'mark-evidence-processing': {
    label: 'Mark evidence processing',
    icon: 'image',
    intent: 'primary',
    kind: 'case-workflow',
  },
  'mark-final-review': {
    label: 'Mark final review',
    icon: 'clipboard-check',
    intent: 'warning',
    kind: 'case-workflow',
  },
  'mark-case-completed': {
    label: 'Mark case completed',
    icon: 'check-circle-2',
    intent: 'success',
    kind: 'case-workflow',
  },
  'request-certificate': {
    label: 'Request certificate',
    icon: 'file-text',
    intent: 'primary',
    kind: 'certificate-workflow',
  },
  'mark-certificate-received': {
    label: 'Mark certificate received',
    icon: 'inbox',
    intent: 'warning',
    kind: 'certificate-workflow',
  },
  'mark-certificate-verified': {
    label: 'Mark certificate verified',
    icon: 'badge-check',
    intent: 'success',
    kind: 'certificate-workflow',
  },
};

const ASSIGNMENT_ACTION_METADATA = {
  confirm: {
    label: 'Confirm assignment',
    icon: 'badge-check',
    intent: 'primary',
    kind: 'workflow',
  },
  start: {
    label: 'Start assignment',
    icon: 'play',
    intent: 'primary',
    kind: 'workflow',
  },
  complete: {
    label: 'Complete assignment',
    icon: 'check-circle-2',
    intent: 'success',
    kind: 'workflow',
  },
  cancel: {
    label: 'Cancel assignment',
    icon: 'x-circle',
    intent: 'danger',
    kind: 'workflow',
  },
};

const PAYMENT_REQUEST_ACTION_METADATA = {
  submit: {
    label: 'Submit request',
    icon: 'send',
    intent: 'primary',
    kind: 'workflow',
  },
  'coordinator-approve': {
    label: 'Coordinator approve',
    icon: 'badge-check',
    intent: 'primary',
    kind: 'workflow',
  },
  'coordinator-reject': {
    label: 'Coordinator reject',
    icon: 'x-circle',
    intent: 'danger',
    kind: 'workflow',
  },
  'finance-approve': {
    label: 'Finance approve',
    icon: 'shield-check',
    intent: 'success',
    kind: 'workflow',
  },
  'finance-reject': {
    label: 'Finance reject',
    icon: 'shield-x',
    intent: 'danger',
    kind: 'workflow',
  },
  'mark-paid': {
    label: 'Mark paid',
    icon: 'wallet',
    intent: 'success',
    kind: 'workflow',
  },
};

module.exports = {
  ACTION_CONTRACT_VERSION,
  BOOKING_ACTION_METADATA,
  ASSIGNMENT_ACTION_METADATA,
  PAYMENT_REQUEST_ACTION_METADATA,
};
