const mongoose = require('mongoose');

const INCIDENT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
const INCIDENT_STATUSES = ['Open', 'Investigating', 'Identified', 'Monitoring', 'Resolved', 'Closed'];

const investigationNoteSchema = new mongoose.Schema(
  {
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: [1500, 'Investigation note cannot exceed 1500 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [3, 'Incident title must be at least 3 characters'],
      maxlength: [150, 'Incident title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      default: 'Medium',
      index: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'Open',
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
      index: true,
    },
    relatedDeployment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deployment',
      default: null,
      index: true,
    },
    assignedEngineer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reportedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    investigationNotes: {
      type: [investigationNoteSchema],
      default: [],
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Resolution notes cannot exceed 2000 characters'],
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionTimeMinutes: {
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

incidentSchema.pre('save', function calculateResolutionTime(next) {
  if (this.reportedAt && this.resolvedAt) {
    const diffMs = new Date(this.resolvedAt).getTime() - new Date(this.reportedAt).getTime();
    this.resolutionTimeMinutes = Math.max(0, Math.round(diffMs / 60000));
  } else if (!this.resolvedAt) {
    this.resolutionTimeMinutes = null;
  }
  next();
});

incidentSchema.index({ title: 'text', description: 'text', resolutionNotes: 'text' });
incidentSchema.index({ severity: 1, status: 1, reportedAt: -1 });

const Incident = mongoose.model('Incident', incidentSchema);
Incident.SEVERITIES = INCIDENT_SEVERITIES;
Incident.STATUSES = INCIDENT_STATUSES;

module.exports = Incident;
