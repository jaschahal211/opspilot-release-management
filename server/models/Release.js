const mongoose = require('mongoose');

const RELEASE_STATUSES = [
  'Draft',
  'Planned',
  'Ready for Approval',
  'Approved',
  'Deployed',
  'Failed',
  'Rolled Back',
];

const DEFAULT_CHECKLIST_ITEMS = [
  { key: 'codeReview', label: 'Code review completed' },
  { key: 'automatedTests', label: 'Automated tests passed' },
  { key: 'securityReview', label: 'Security review completed' },
  { key: 'databaseMigration', label: 'Database migration verified' },
  { key: 'rollbackPlan', label: 'Rollback plan documented' },
  { key: 'deploymentConfig', label: 'Deployment configuration verified' },
];

const buildDefaultChecklist = () =>
  DEFAULT_CHECKLIST_ITEMS.map((item) => ({
    key: item.key,
    label: item.label,
    completed: false,
    notes: '',
    verifiedBy: null,
    verifiedAt: null,
  }));

const checklistItemSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      enum: DEFAULT_CHECKLIST_ITEMS.map((i) => i.key),
    },
    label: {
      type: String,
      required: true,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Checklist notes cannot exceed 500 characters'],
      default: '',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const approvalHistorySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['Submitted', 'Approved', 'Rejected', 'Returned to Draft'],
      required: true,
    },
    by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [500, 'Approval comment cannot exceed 500 characters'],
      default: '',
    },
    readinessPercentageAtAction: {
      type: Number,
      default: 0,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const computeReadiness = (checklist = []) => {
  const items = checklist.length > 0 ? checklist : buildDefaultChecklist();
  const totalCount = DEFAULT_CHECKLIST_ITEMS.length;
  const completedCount = items.filter((item) => item.completed).length;
  const pendingCount = totalCount - completedCount;
  const readinessPercentage = Number(((completedCount / totalCount) * 100).toFixed(2));
  const missingRequirements = items.filter((item) => !item.completed).map((item) => item.label);

  let readinessStatus = 'Not Started';
  if (completedCount === totalCount) {
    readinessStatus = 'Ready';
  } else if (completedCount > 0) {
    readinessStatus = 'In Progress';
  }

  return {
    completedCount,
    pendingCount,
    totalCount,
    readinessPercentage,
    readinessStatus,
    missingRequirements,
    isReadyForApproval: completedCount === totalCount,
  };
};

const releaseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Release title is required'],
      trim: true,
      minlength: [2, 'Release title must be at least 2 characters'],
      maxlength: [120, 'Release title cannot exceed 120 characters'],
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
      index: true,
    },
    version: {
      type: String,
      required: [true, 'Version number is required'],
      trim: true,
      match: [/^v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, 'Version must follow semantic versioning (e.g., 1.2.0 or v1.2.0-rc.1)'],
    },
    targetEnvironment: {
      type: String,
      enum: ['Development', 'Staging', 'Production'],
      default: 'Production',
    },
    assignedEngineer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    releaseDate: {
      type: Date,
      required: [true, 'Planned release date is required'],
      index: true,
    },
    releaseNotes: {
      type: String,
      trim: true,
      maxlength: [3000, 'Release notes cannot exceed 3000 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: RELEASE_STATUSES,
      default: 'Draft',
      index: true,
    },
    checklist: {
      type: [checklistItemSchema],
      default: buildDefaultChecklist,
    },
    approvalHistory: {
      type: [approvalHistorySchema],
      default: [],
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        ret.readiness = computeReadiness(ret.checklist);
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        ret.readiness = computeReadiness(ret.checklist);
        return ret;
      },
    },
  }
);

releaseSchema.index({ project: 1, version: 1 }, { unique: true });
releaseSchema.index({ status: 1, releaseDate: 1 });
releaseSchema.index({ title: 'text', version: 'text', releaseNotes: 'text' });

const Release = mongoose.model('Release', releaseSchema);
Release.STATUSES = RELEASE_STATUSES;
Release.DEFAULT_CHECKLIST_ITEMS = DEFAULT_CHECKLIST_ITEMS;
Release.buildDefaultChecklist = buildDefaultChecklist;
Release.computeReadiness = computeReadiness;

module.exports = Release;
