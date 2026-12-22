import dotenv from 'dotenv';
dotenv.config({ override: true });
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import path from 'path';
import { guard, sign, setCookie, type Authed, type Role } from './auth.js';
import { User, Issue, Report, Evidence, Department, Assignment, Escalation, StatusEvent, Notification } from './models.js';
import { priority, similarity, categories, cities, localities, statuses, normalizePhone, escapeRegex } from './logic.js';

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use('/api/auth', rateLimit({ windowMs: 60000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/track', rateLimit({ windowMs: 60000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));

const uploadDir = path.resolve('uploads');
mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_r, f, cb) => cb(null, randomUUID() + path.extname(f.originalname).toLowerCase()),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_r, f, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(f.mimetype)),
});

const run = (fn: (req: Authed, res: Response) => Promise<any>) => (req: Authed, res: Response, next: NextFunction) =>
  Promise.resolve(fn(req, res)).catch(next);
const id = (r: Authed) => r.user!.id;
const toPoint = (lat: number, lon: number) => ({ type: 'Point' as const, coordinates: [lon, lat] });
const profile = (u: any) => ({ id: u.id, name: u.name, email: u.email || '', phone: u.phone || '', role: u.role, city: u.city || '' });

async function notify(issue: any, message: string) {
  const reports = await Report.find({ issue: issue._id }).distinct('reporter');
  await Notification.insertMany(reports.map((user) => ({ user, issue: issue._id, message })));
}
async function transition(issue: any, to: string, actor: string, note = '') {
  const old = issue.status;
  issue.status = to;
  await issue.save();
  await StatusEvent.create({ issue: issue.id, from: old, to, note, actor });
  await notify(issue, `Issue ${issue.id}: ${to}`);
}
async function departmentFor(city: string, category: string) {
  return (
    (await Department.findOne({ city, categories: category })) || (await Department.findOne({ categories: category }))
  );
}

app.get('/api/health', (_r, res) =>
  res.json({ ok: true, service: 'Capvio', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' })
);

app.get('/api/meta', (_r, res) => res.json({ categories, statuses, cities, localities }));

// ---- Auth ----
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().optional().or(z.literal('')),
  password: z.string().min(8).max(100),
  city: z.string().trim().optional(),
});

app.post(
  '/api/auth/register',
  run(async (req, res) => {
    const p = registerSchema.parse(req.body);
    const email = p.email ? p.email.toLowerCase() : undefined;
    let phone: string | undefined;
    if (p.phone) {
      const normalized = normalizePhone(p.phone);
      if (!normalized) return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
      phone = normalized;
    }
    if (!email && !phone) return res.status(400).json({ error: 'Enter a mobile number or an email address.' });
    if (email && (await User.exists({ email }))) return res.status(409).json({ error: 'Email already registered' });
    if (phone && (await User.exists({ phone }))) return res.status(409).json({ error: 'Mobile number already registered' });
    const user = await User.create({
      name: p.name,
      email,
      phone,
      city: p.city || undefined,
      passwordHash: await bcrypt.hash(p.password, 12),
      role: 'citizen',
    });
    setCookie(res, sign(String(user.id), 'citizen'));
    res.status(201).json({ user: profile(user) });
  })
);

const loginSchema = z.object({ identifier: z.string().trim().min(3).optional(), email: z.string().trim().min(3).optional(), password: z.string().min(1) });

app.post(
  '/api/auth/login',
  run(async (req, res) => {
    const p = loginSchema.parse(req.body);
    const raw = (p.identifier || p.email || '').trim();
    const phone = normalizePhone(raw);
    const user = await User.findOne(phone ? { phone } : { email: raw.toLowerCase() });
    if (!user || !(await bcrypt.compare(p.password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    setCookie(res, sign(String(user.id), user.role as Role));
    res.json({ user: profile(user) });
  })
);

app.post('/api/auth/logout', (_r, res) => {
  res.clearCookie('capvio_token', { path: '/' });
  res.json({ ok: true });
});

app.get(
  '/api/auth/me',
  guard(),
  run(async (req, res) => {
    const u = await User.findById(id(req)).select('name email phone role city locality');
    res.json({ user: u ? profile(u) : null });
  })
);

const meUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120).optional().or(z.literal('')),
  city: z.string().trim().max(60).optional().or(z.literal('')),
  phone: z.string().trim().optional(),
});

app.patch(
  '/api/auth/me',
  guard(),
  run(async (req, res) => {
    const p = meUpdateSchema.parse(req.body);
    const user = await User.findById(id(req));
    if (!user) return res.status(404).json({ error: 'Account not found' });
    if (p.phone !== undefined) {
      const current = user.phone || '';
      const next = p.phone ? normalizePhone(p.phone) || p.phone : '';
      if (next !== current) return res.status(400).json({ error: 'Mobile number cannot be changed after account creation.' });
    }
    const email = p.email ? p.email.toLowerCase() : undefined;
    if (email && email !== (user.email || '')) {
      if (await User.exists({ email, _id: { $ne: user._id } })) return res.status(409).json({ error: 'Email already registered' });
    }
    user.name = p.name;
    user.email = email;
    user.city = p.city || undefined;
    await user.save();
    res.json({ user: profile(user) });
  })
);

// ---- Public complaint tracking ----
app.get(
  '/api/track/:reference',
  run(async (req, res) => {
    const reference = String(req.params.reference || '').trim().toUpperCase();
    const report = await Report.findOne({ reference }).populate({ path: 'issue', populate: [{ path: 'department', select: 'name' }] });
    if (!report || !report.issue) return res.status(404).json({ error: 'Complaint not found. Check the reference number.' });
    const issue: any = report.issue;
    const [history, evidence, reports] = await Promise.all([
      StatusEvent.find({ issue: issue.id }).sort({ createdAt: 1 }).select('to note createdAt'),
      Evidence.find({ issue: issue.id }).select('url kind createdAt'),
      Report.countDocuments({ issue: issue.id }),
    ]);
    res.json({
      reference: report.reference,
      createdAt: (report as any).createdAt,
      category: issue.category,
      description: issue.description,
      city: issue.city || report.city || '',
      locality: issue.locality || report.locality || '',
      landmark: report.landmark || issue.landmark || '',
      status: issue.status,
      priority: issue.priority,
      reportCount: Math.max(issue.reportCount || 1, reports),
      department: issue.department?.name || '',
      escalated: !!issue.escalated,
      history,
      evidence,
    });
  })
);

// ---- Evidence & duplicates ----
app.get(
  '/api/departments',
  guard(),
  run(async (_r, res) => res.json(await Department.find().sort({ city: 1, name: 1 })))
);

app.post(
  '/api/evidence',
  guard(),
  upload.single('image'),
  run(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Image required (JPG/PNG/WebP max 5MB)' });
    const record = await Evidence.create({
      uploadedBy: id(req),
      url: '/uploads/' + req.file.filename,
      kind: req.body.kind === 'after' ? 'after' : 'before',
      mime: req.file.mimetype,
    });
    res.status(201).json(record);
  })
);

app.get(
  '/api/issues/duplicates',
  guard(),
  run(async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const category = String(req.query.category || '');
    const desc = String(req.query.description || '');
    const city = String(req.query.city || 'Chennai');
    const locality = String(req.query.locality || '').trim();
    if (!category || desc.trim().length < 8) return res.json([]);

    const base: any = { category, status: { $nin: ['Verified Resolved', 'Rejected'] } };
    let nearby: any[] = [];
    if (Number.isFinite(lat) && Number.isFinite(lon) && req.query.lat !== '' && req.query.lon !== '') {
      nearby = await Issue.find({
        ...base,
        location: { $near: { $geometry: toPoint(lat, lon), $maxDistance: 300 } },
      })
        .limit(25)
        .lean();
    }
    if (!nearby.length && locality) {
      nearby = await Issue.find({
        ...base,
        city,
        locality: new RegExp('^' + escapeRegex(locality) + '$', 'i'),
      })
        .limit(25)
        .lean();
    }
    const hasGeo = req.query.lat !== '' && req.query.lon !== '' && Number.isFinite(lat) && Number.isFinite(lon);
    const explanation = Number.isFinite(lat) && Number.isFinite(lon) && req.query.lat !== '' && req.query.lon !== ''
      ? 'Same category; within 300 metres; description similarity calculated'
      : 'Same category and locality; description similarity calculated';
    res.json(
      nearby
        .map((e) => ({ ...e, similarity: similarity(desc, e.description), explanation }))
        .filter((e) => e.similarity >= (hasGeo ? 0.15 : 0.08))
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 5)
    );
  })
);

// ---- Reports ----
const reportSchema = z.object({
  category: z.string().min(2),
  description: z.string().trim().min(8).max(2000),
  city: z.string().trim().min(2).max(60).default('Chennai'),
  locality: z.string().trim().min(2).max(120),
  landmark: z.string().trim().max(160).optional().or(z.literal('')),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  residentName: z.string().trim().max(100).optional().or(z.literal('')),
  phone: z.string().trim().optional().or(z.literal('')),
  source: z.enum(['citizen', 'desk', 'phone', 'paper']).default('citizen'),
  evidenceId: z.string().optional(),
  existingIssueId: z.string().optional(),
});

app.post(
  '/api/reports',
  guard('citizen', 'operator', 'admin'),
  run(async (req, res) => {
    const p = reportSchema.parse(req.body);
    if (!(categories as readonly string[]).includes(p.category)) {
      return res.status(400).json({ error: 'Choose a valid complaint category.' });
    }
    const isOperator = req.user!.role !== 'citizen';
    if (!isOperator && p.source !== 'citizen') return res.status(403).json({ error: 'Assisted reporting requires operator role' });

    let phone: string | undefined;
    if (p.phone) {
      const normalized = normalizePhone(p.phone);
      if (!normalized) return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
      phone = normalized;
    }
    if (p.evidenceId) {
      const ev = await Evidence.findById(p.evidenceId);
      if (!ev || String(ev.uploadedBy) !== id(req)) return res.status(400).json({ error: 'Invalid evidence' });
    }
    const hasGeo = Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && p.latitude !== undefined && p.longitude !== undefined;

    let issue: any;
    if (p.existingIssueId) {
      issue = await Issue.findById(p.existingIssueId);
      if (!issue || issue.category !== p.category) return res.status(400).json({ error: 'Invalid duplicate target' });
    } else {
      const department = await departmentFor(p.city, p.category);
      issue = await Issue.create({
        category: p.category,
        description: p.description,
        city: p.city,
        locality: p.locality,
        landmark: p.landmark || undefined,
        location: hasGeo ? toPoint(p.latitude!, p.longitude!) : undefined,
        priority: priority(p.category, p.description),
        department: department?._id,
      });
      await StatusEvent.create({ issue: issue.id, to: 'Submitted', actor: id(req), note: 'Complaint created' });
    }

    const reference = 'CAP-' + Date.now().toString(36).toUpperCase() + '-' + randomUUID().slice(0, 4).toUpperCase();
    const report = await Report.create({
      issue: issue._id,
      reporter: id(req),
      operator: isOperator ? id(req) : undefined,
      category: p.category,
      description: p.description,
      source: isOperator ? p.source : 'citizen',
      city: p.city,
      locality: p.locality,
      landmark: p.landmark || undefined,
      residentName: p.residentName || undefined,
      phone,
      evidence: p.evidenceId || undefined,
      location: hasGeo ? toPoint(p.latitude!, p.longitude!) : undefined,
      reference,
    });

    if (p.existingIssueId) {
      issue.reportCount = (issue.reportCount || 1) + 1;
      issue.priority = priority(issue.category, issue.description, 0, issue.reportCount);
      await issue.save();
    }
    if (p.evidenceId) await Evidence.findByIdAndUpdate(p.evidenceId, { issue: issue.id });
    await Notification.create({
      user: id(req),
      issue: issue._id,
      message: `Complaint ${reference} registered. Track it with this reference number.`,
    });
    res.status(201).json({ report, issue });
  })
);

app.get(
  '/api/reports/mine',
  guard(),
  run(async (req, res) =>
    res.json(
      await Report.find(req.user!.role === 'operator' ? { operator: id(req) } : { reporter: id(req) })
        .populate('issue')
        .sort({ createdAt: -1 })
        .limit(200)
    )
  )
);

app.get(
  '/api/reports',
  guard('admin', 'operator'),
  run(async (req, res) =>
    res.json(
      await Report.find(req.user!.role === 'operator' ? { operator: id(req) } : {})
        .populate('issue reporter', 'name email')
        .sort({ createdAt: -1 })
        .limit(300)
    )
  )
);

// ---- Issues ----
app.get(
  '/api/issues',
  guard(),
  run(async (req, res) => {
    const q: any = {};
    if (req.query.status) q.status = req.query.status;
    if (req.query.category) q.category = req.query.category;
    if (req.query.city) q.city = req.query.city;
    res.json(await Issue.find(q).populate('department', 'name city').sort({ createdAt: -1 }).limit(500));
  })
);

app.get(
  '/api/issues/:issueId',
  guard(),
  run(async (req, res) => {
    const issue = await Issue.findById(req.params.issueId).populate('department', 'name city').populate('assignedTo', 'name');
    if (!issue) return res.status(404).json({ error: 'Issue not found' });
    const [reports, history, evidence, escalations] = await Promise.all([
      Report.find({ issue: issue.id }).select('-residentName -phone').populate('evidence', 'url kind'),
      StatusEvent.find({ issue: issue.id }).sort({ createdAt: 1 }),
      Evidence.find({ issue: issue.id }).select('url kind createdAt'),
      Escalation.find({ issue: issue.id }),
    ]);
    res.json({ issue, reports, history, evidence, escalations });
  })
);

app.get(
  '/api/stats',
  guard(),
  run(async (req, res) => {
    const filter =
      req.user!.role === 'citizen'
        ? { reporter: new mongoose.Types.ObjectId(id(req)) }
        : req.user!.role === 'operator'
          ? { operator: new mongoose.Types.ObjectId(id(req)) }
          : {};
    const reports = await Report.find(filter).select('issue');
    const ids = [...new Set(reports.map((r) => String(r.issue)))];
    const list = await Issue.find(req.user!.role === 'admin' ? {} : { _id: { $in: ids } }).select('status priority');
    res.json({
      totalReports: reports.length,
      active: list.filter((i) => !['Verified Resolved', 'Rejected'].includes(i.status)).length,
      resolved: list.filter((i) => i.status === 'Verified Resolved').length,
      pending: list.filter((i) => ['Submitted', 'Resolution Submitted'].includes(i.status)).length,
      critical: list.filter((i) => ['Critical', 'High'].includes(i.priority?.label || '')).length,
    });
  })
);

app.get(
  '/api/analytics',
  guard('admin'),
  run(async (_req, res) => {
    const group = (field: string) => ({ $group: { _id: '$' + field, count: { $sum: 1 } } });
    const [byCategory, byStatus, bySource, byPriority, byCity, monthly] = await Promise.all([
      Issue.aggregate([group('category')]),
      Issue.aggregate([group('status')]),
      Report.aggregate([group('source')]),
      Issue.aggregate([group('priority.label')]),
      Issue.aggregate([group('city')]),
      Report.aggregate([
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);
    res.json({ byCategory, byStatus, bySource, byPriority, byCity, monthly });
  })
);

// ---- Notifications ----
app.get(
  '/api/notifications',
  guard(),
  run(async (req, res) => res.json(await Notification.find({ user: id(req) }).sort({ createdAt: -1 }).limit(100)))
);
app.post(
  '/api/notifications/:id/read',
  guard(),
  run(async (req, res) => res.json(await Notification.findOneAndUpdate({ _id: req.params.id, user: id(req) }, { read: true }, { new: true })))
);

// ---- Admin workflow ----
app.get(
  '/api/verifiers',
  guard('admin'),
  run(async (_req, res) => res.json(await User.find({ role: 'verifier' }).select('name email')))
);

app.post(
  '/api/issues/:issueId/verify',
  guard('admin'),
  run(async (req, res) => {
    const i = await Issue.findById(req.params.issueId);
    if (!i) return res.status(404).json({ error: 'Not found' });
    if (i.status !== 'Submitted') return res.status(409).json({ error: 'Invalid state' });
    await transition(i, req.body.approved === true ? 'Verified' : 'Rejected', id(req), String(req.body.note || ''));
    res.json(i);
  })
);

app.post(
  '/api/issues/:issueId/assign',
  guard('admin'),
  run(async (req, res) => {
    const i = await Issue.findById(req.params.issueId);
    const u = await User.findById(req.body.verifierId);
    if (!i || !u || u.role !== 'verifier') return res.status(400).json({ error: 'Invalid issue or verifier' });
    if (!['Verified', 'Assigned', 'In Progress'].includes(i.status)) return res.status(409).json({ error: 'Issue must be verified first' });
    i.assignedTo = u.id;
    await Assignment.create({ issue: i.id, verifier: u.id, assignedBy: id(req) });
    await transition(i, 'Assigned', id(req), 'Verifier assigned');
    res.json(i);
  })
);

app.post(
  '/api/issues/:issueId/route',
  guard('admin'),
  run(async (req, res) => {
    const i = await Issue.findById(req.params.issueId);
    const d = await Department.findById(req.body.departmentId);
    if (!i || !d) return res.status(400).json({ error: 'Invalid issue or department' });
    i.department = d.id;
    await i.save();
    res.json(i);
  })
);

app.post(
  '/api/issues/:issueId/escalate',
  guard('admin'),
  run(async (req, res) => {
    const i = await Issue.findById(req.params.issueId);
    if (!i || !i.department) return res.status(400).json({ error: 'Assign a department first' });
    const e = await Escalation.create({
      issue: i.id,
      department: i.department,
      acknowledgment: 'DEMO-' + randomUUID().slice(0, 12).toUpperCase(),
      submittedBy: id(req),
    });
    i.escalated = true;
    await i.save();
    await notify(i, 'Simulated government escalation acknowledged (DEMO only)');
    res.status(201).json(e);
  })
);

// ---- Verifier field work ----
app.get(
  '/api/tasks',
  guard('verifier'),
  run(async (req, res) => res.json(await Issue.find({ assignedTo: id(req) })))
);

app.post(
  '/api/issues/:issueId/progress',
  guard('verifier'),
  run(async (req, res) => {
    const i = await Issue.findOne({ _id: req.params.issueId, assignedTo: id(req) });
    if (!i || !['Assigned', 'In Progress'].includes(i.status)) return res.status(409).json({ error: 'Task not assigned or invalid state' });
    await transition(i, 'In Progress', id(req), String(req.body.note || ''));
    res.json(i);
  })
);

app.post(
  '/api/issues/:issueId/resolution',
  guard('verifier'),
  run(async (req, res) => {
    const i = await Issue.findOne({ _id: req.params.issueId, assignedTo: id(req) });
    const ev = await Evidence.findOne({ _id: req.body.evidenceId, uploadedBy: id(req), kind: 'after' });
    if (!i || !ev || !['Assigned', 'In Progress'].includes(i.status)) {
      return res.status(400).json({ error: 'Assigned issue and after-repair evidence required' });
    }
    ev.issue = i.id;
    await ev.save();
    i.resolutionEvidence = ev.id;
    await transition(i, 'Resolution Submitted', id(req), String(req.body.note || 'Repair evidence submitted'));
    res.json(i);
  })
);

app.post(
  '/api/issues/:issueId/confirm',
  guard('citizen', 'operator'),
  run(async (req, res) => {
    const i = await Issue.findById(req.params.issueId);
    if (!i || i.status !== 'Resolution Submitted' || !(await Report.exists({ issue: i.id, reporter: id(req) }))) {
      return res.status(403).json({ error: 'Only reporters may confirm pending resolution' });
    }
    await transition(i, req.body.confirmed === true ? 'Verified Resolved' : 'Disputed', id(req), String(req.body.note || ''));
    res.json(i);
  })
);

app.post(
  '/api/issues/:issueId/reopen',
  guard('admin'),
  run(async (req, res) => {
    const i = await Issue.findById(req.params.issueId);
    if (!i || i.status !== 'Disputed') return res.status(409).json({ error: 'Only disputed issues can be reopened' });
    await transition(i, 'Verified', id(req), 'Dispute reviewed and reopened');
    res.json(i);
  })
);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) return res.status(400).json({ error: 'Invalid input', details: err.flatten() });
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid identifier' });
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

const port = Number(process.env.PORT) || 4000;
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw Error('Set JWT_SECRET with 32+ characters');
mongoose
  .connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/capvio')
  .then(() => app.listen(port, '127.0.0.1', () => console.log(`Capvio API http://localhost:${port}`)))
  .catch((e) => {
    console.error('MongoDB connection failed:', e);
    process.exit(1);
  });
