const mongoose = require('mongoose');

const AUDIT_ACTIONS = [
  'USER_REGISTERED',
  'USER_LOGIN',
  'USER_UPDATED',
  'USER_ROLE_CHANGED',
  'USER_DELETED',
  'PROJECT_CREATED',
  'PROJECT_UPDATED',
  'PROJECT_DELETED',
  'RELEASE_CREATED',
  'RELEASE_UPDATED',
  'RELEASE_CHECKLIST_UPDATED',
  'RELEASE_SUBMITTED',
  'RELEASE_APPROVED',
  'RELEASE_REJECTED',
  'RELEASE_DELETED',
  'DEPLOYMENT_CREATED',
  'DEPLOYMENT_STATUS_CHANGED',
  'DEPLOYMENT_DELETED',
  'INCIDENT_CREATED',
  'INCIDENT_UPDATED',
  'INCIDENT_NOTE_ADDED',
  'INCIDENT_RESOLVED',
  'INCIDENT_DELETED',
];

const ENTITY_TYPES = ['User', 'Project', 'Release', 'Deployment', 'Incident'];

const auditLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userEmail: {
      type: String,
      default: 'system',
    },
    action: {
      type: String,
      required: true,
      enum: AUDIT_ACTIONS,
      index: true,
    },
    entityType: {
      type: String,
      required: true,
      enum: ENTITY_TYPES,
      index: true,
    },
    entityId: {
      type: String,
      required: true,
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

auditLogSchema.index({ timestamp: -1, entityType: 1 });
auditLogSchema.index({ project: 1, timestamp: -1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
AuditLog.ACTIONS = AUDIT_ACTIONS;
AuditLog.ENTITY_TYPES = ENTITY_TYPES;

module.exports = AuditLog;
