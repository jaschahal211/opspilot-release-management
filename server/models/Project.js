const mongoose = require('mongoose');

const ENVIRONMENTS = ['Development', 'Staging', 'Production'];
const PROJECT_STATUSES = ['Active', 'Maintenance', 'On Hold', 'Archived'];

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [2, 'Project name must be at least 2 characters'],
      maxlength: [100, 'Project name cannot exceed 100 characters'],
    },
    key: {
      type: String,
      required: [true, 'Project key is required'],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z][A-Z0-9-]{1,14}$/, 'Project key must be 2-15 uppercase alphanumeric characters (hyphens allowed)'],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      default: 'Staging',
      index: true,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'Active',
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    repositoryUrl: {
      type: String,
      trim: true,
      maxlength: [300, 'Repository URL cannot exceed 300 characters'],
      default: '',
    },
    serviceTier: {
      type: String,
      enum: ['Tier 1 - Critical', 'Tier 2 - High', 'Tier 3 - Standard'],
      default: 'Tier 2 - High',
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

projectSchema.index({ name: 'text', key: 'text', description: 'text' });
projectSchema.index({ owner: 1, status: 1 });
projectSchema.index({ members: 1 });

const Project = mongoose.model('Project', projectSchema);
Project.ENVIRONMENTS = ENVIRONMENTS;
Project.STATUSES = PROJECT_STATUSES;

module.exports = Project;
