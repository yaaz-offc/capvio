import mongoose, { Schema } from 'mongoose';

const opts = { timestamps: true };
const point = new Schema(
  { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: { type: [Number], default: [80.27, 13.08] } },
  { _id: false }
);

export const User = mongoose.model(
  'User',
  new Schema(
    {
      name: { type: String, required: true },
      email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
      phone: { type: String, unique: true, sparse: true, trim: true },
      passwordHash: { type: String, required: true },
      role: { type: String, enum: ['citizen', 'operator', 'verifier', 'admin'], default: 'citizen' },
      city: String,
      locality: String,
    },
    opts
  )
);

const issueSchema = new Schema(
  {
    category: { type: String, required: true },
    description: { type: String, required: true },
    city: { type: String, default: 'Chennai' },
    location: { type: point, required: false },
    locality: String,
    landmark: String,
    status: { type: String, default: 'Submitted' },
    priority: { score: Number, label: String, reason: String },
    department: { type: Schema.Types.ObjectId, ref: 'Department' },
    reportCount: { type: Number, default: 1 },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    resolutionEvidence: { type: Schema.Types.ObjectId, ref: 'Evidence' },
    escalated: { type: Boolean, default: false },
    sample: { type: Boolean, default: false },
  },
  { timestamps: true }
);
issueSchema.index({ location: '2dsphere' });
export const Issue = mongoose.model('Issue', issueSchema);

export const Report = mongoose.model(
  'Report',
  new Schema(
    {
      issue: { type: Schema.Types.ObjectId, ref: 'Issue', required: true },
      reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      residentName: String,
      phone: String,
      category: String,
      description: String,
      source: { type: String, enum: ['citizen', 'desk', 'phone', 'paper'], default: 'citizen' },
      location: point,
      city: { type: String, default: 'Chennai' },
      locality: String,
      landmark: String,
      evidence: { type: Schema.Types.ObjectId, ref: 'Evidence' },
      operator: { type: Schema.Types.ObjectId, ref: 'User' },
      reference: { type: String, unique: true, required: true },
    },
    opts
  )
);

export const Evidence = mongoose.model(
  'Evidence',
  new Schema(
    {
      issue: { type: Schema.Types.ObjectId, ref: 'Issue' },
      uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      url: String,
      kind: { type: String, enum: ['before', 'after'], default: 'before' },
      mime: String,
    },
    opts
  )
);

export const Department = mongoose.model(
  'Department',
  new Schema(
    {
      name: { type: String, required: true },
      city: { type: String, required: true },
      locality: String,
      categories: [String],
      contact: String,
      fictional: { type: Boolean, default: true },
    },
    opts
  )
);

export const Assignment = mongoose.model(
  'Assignment',
  new Schema(
    {
      issue: { type: Schema.Types.ObjectId, ref: 'Issue' },
      verifier: { type: Schema.Types.ObjectId, ref: 'User' },
      assignedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    opts
  )
);

export const Escalation = mongoose.model(
  'Escalation',
  new Schema(
    {
      issue: { type: Schema.Types.ObjectId, ref: 'Issue' },
      department: { type: Schema.Types.ObjectId, ref: 'Department' },
      gateway: { type: String, default: 'DEMO / SIMULATED GOVERNMENT GATEWAY' },
      acknowledgment: String,
      status: { type: String, default: 'Acknowledged (simulated)' },
      submittedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    opts
  )
);

export const StatusEvent = mongoose.model(
  'StatusEvent',
  new Schema(
    {
      issue: { type: Schema.Types.ObjectId, ref: 'Issue' },
      from: String,
      to: String,
      note: String,
      actor: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    opts
  )
);

export const Notification = mongoose.model(
  'Notification',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, ref: 'User' },
      message: String,
      issue: { type: Schema.Types.ObjectId, ref: 'Issue' },
      read: { type: Boolean, default: false },
    },
    opts
  )
);
