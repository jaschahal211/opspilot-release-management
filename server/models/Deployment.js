const mongoose = require('mongoose');

const DEPLOYMENT_ENVIRONMENTS = ['Development', 'Staging', 'Production'];
const DEPLOYMENT_STATUSES = ['Pending', 'In Progress', 'Successful', 'Failed', 'Rolled Back'];

const deploymentSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
      index: true,
    },
    release: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Release',
      required: [true, 'Release is required'],
      index: true,
    },
    version: {
      type: String,
      required: [true, 'Version is required'],
      trim: true,
    },
    environment: {
      type: String,
      enum: DEPLOYMENT_ENVIRONMENTS,
      required: [true, 'Target environment is required'],
      index: true,
    },
    status: {
      type: String,
      enum: DEPLOYMENT_STATUSES,
      default: 'Pending',
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Deployment notes cannot exceed 2000 characters'],
      default: '',
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    commitRef: {
      type: String,
      trim: true,
      maxlength: [64, 'Commit reference cannot exceed 64 characters'],
      default: '',
    },
    startedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    durationSeconds: {
      type: Number,
      default: null,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

deploymentSchema.pre('save', function calculateDuration(next) {
  if (this.startedAt && this.completedAt) {
    const diffMs = new Date(this.completedAt).getTime() - new Date(this.startedAt).getTime();
    this.durationSeconds = Math.max(0, Math.round(diffMs / 1000));
  }
  next();
});

deploymentSchema.index({ project: 1, environment: 1, createdAt: -1 });
deploymentSchema.index({ status: 1, startedAt: -1 });

const Deployment = mongoose.model('Deployment', deploymentSchema);
Deployment.ENVIRONMENTS = DEPLOYMENT_ENVIRONMENTS;
Deployment.STATUSES = DEPLOYMENT_STATUSES;

module.exports = Deployment;
