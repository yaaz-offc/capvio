import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Department, Issue, Report, StatusEvent } from './models.js';
import { categories, cities, departmentWings, priority, statuses } from './logic.js';

/** Old generic category names -> new Indian complaint categories. */
const legacyCategories: Record<string, string> = {
  'Road damage': 'Roads & Potholes',
  'Streetlight failure': 'Street Lights',
  'Drainage blockage': 'Drainage & Sewage',
  'Water supply': 'Drinking Water',
  'Waste management': 'Garbage & Waste',
  Sanitation: 'Public Toilets & Sanitation',
};

const accounts = [
  ['Citizen Demo', 'citizen@capvio.test', '9000000001', 'citizen'],
  ['Operator Demo', 'operator@capvio.test', '9000000002', 'operator'],
  ['Verifier Demo', 'verifier@capvio.test', '9000000003', 'verifier'],
  ['Admin Demo', 'admin@capvio.test', '9000000004', 'admin'],
] as const;

const sampleIssues = [
  ['Deep pothole near bus stop', 'A deep pothole near the bus stop is causing two-wheeler skids every evening. It fills with water at night.', 'Roads & Potholes', 'Chennai', 'Adyar', 'Lattice Bridge Road bus stop', 13.0065, 80.2565, 'Submitted', 'Arjun', 3],
  ['Open manhole near school gate', 'The manhole cover is missing directly outside the school gate. Children walk past it. Urgent danger.', 'Drainage & Sewage', 'Chennai', 'Guindy', 'Government school gate', 13.0105, 80.2157, 'In Progress', 'Divya', 5],
  ['Street lights off for one week', 'All street lights on our street are off after sunset. The road is dark and unsafe.', 'Street Lights', 'Coimbatore', 'Gandhipuram', 'Cross Cut Road', 11.0183, 76.9725, 'Verified', 'Karthik', 2],
  ['Garbage not cleared for four days', 'Waste is piling up at the corner and stray dogs are scattering it.', 'Garbage & Waste', 'Madurai', 'Simmakkal', 'Near vegetable market', 9.9195, 78.1193, 'Assigned', 'Meena', 4],
  ['No drinking water in morning', 'The drinking water pipe in our lane gives no water from 6 am to 9 am. Elders and children wait daily.', 'Drinking Water', 'Tiruchirappalli', 'Thillai Nagar', '6th Cross Street', 10.8269, 78.6865, 'Resolution Submitted', 'Suresh', 3],
  ['Stray dog menace near park', 'A group of stray dogs chases children near the park entrance in the morning. One child was bitten last week.', 'Stray Animals', 'Salem', 'Fairlands', 'Park entrance', 11.6808, 78.1425, 'Verified Resolved', 'Lakshmi', 2],
  ['Drain blocked and water on road', 'Sewage water is overflowing on the main road after rain. It smells very bad and blocks pedestrians.', 'Drainage & Sewage', 'Chennai', 'Velachery', 'Main road near signal', 12.9755, 80.2180, 'Verified Resolved', 'Praveen', 6],
] as const;

async function main() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/capvio');
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 10) throw Error('Specify SEED_PASSWORD (10+ characters) when running seed');

  // Demo accounts. Sign in with email or the 10-digit mobile number.
  for (const [name, email, phone, role] of accounts) {
    const passwordHash = await bcrypt.hash(password, 12);
    const existing = await User.findOne({ email });
    if (existing) await User.updateOne({ _id: existing._id }, { $set: { name, role, phone, passwordHash } });
    else await User.create({ name, email, phone, role, passwordHash });
  }

  // Replace old generic demo departments with Indian city/category department mappings.
  await Department.deleteMany({ name: /^Demo (City|Village) / });
  for (const city of cities.filter((c) => c !== 'Other')) {
    for (const category of categories) {
      const name = `${city} – ${departmentWings[category]}`;
      await Department.updateOne(
        { name, city },
        { $set: { city, categories: [category], contact: 'Demo routing only – not an official contact', fictional: true } },
        { upsert: true }
      );
    }
  }

  // Move old generic category names to the new Indian categories.
  for (const [oldName, newName] of Object.entries(legacyCategories)) {
    const oldIssues = await Issue.find({ category: oldName });
    for (const issue of oldIssues) {
      const dept = await Department.findOne({ city: issue.city || 'Chennai', categories: newName });
      await Issue.updateOne(
        { _id: issue._id },
        { $set: { category: newName, city: issue.city || 'Chennai', ...(dept && !issue.department ? { department: dept._id } : {}) } }
      );
    }
    await Report.updateMany({ category: oldName }, { $set: { category: newName, city: 'Chennai' } });
  }
  await Issue.updateMany({ city: { $exists: false } }, { $set: { city: 'Chennai' } });

  // Add a few clearly marked sample complaints once, so the demo is not empty.
  if ((await Issue.countDocuments({ sample: true })) === 0) {
    for (const [title, description, category, city, locality, landmark, lat, lng, status, reporter, supporters] of sampleIssues) {
      const dept = await Department.findOne({ city, categories: category });
      const citizen = await User.findOne({ role: 'citizen' });
      const issue = await Issue.create({
        category,
        description: `${title}. ${description}`,
        city,
        locality,
        landmark,
        location: { type: 'Point', coordinates: [lng, lat] },
        status,
        priority: priority(category, description, 0, supporters),
        reportCount: supporters,
        department: dept?._id,
        sample: true,
      });
      const reference = 'CAP-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
      await Report.create({
        issue: issue._id,
        reporter: citizen?._id,
        category,
        description: `${title}. ${description}`,
        city,
        locality,
        landmark,
        source: 'citizen',
        reference,
      });
      await StatusEvent.create({ issue: issue._id, to: 'Submitted', note: 'Sample complaint created by seed' });
      if (status !== 'Submitted') {
        for (const s of statuses.slice(1)) {
          if (statuses.indexOf(s) > statuses.indexOf(status)) break;
          await StatusEvent.create({ issue: issue._id, from: statuses[statuses.indexOf(s) - 1], to: s, note: 'Sample workflow step' });
        }
      }
    }
  }

  console.log(`Seeded ${accounts.length} demo accounts, ${cities.length - 1} cities x ${categories.length} department mappings, and sample complaints.`);
  console.log('Demo password is SEED_PASSWORD. Login works with email or demo mobile 9000000001..9000000004.');
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
