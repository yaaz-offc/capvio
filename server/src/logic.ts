export const categories = [
  'Roads & Potholes',
  'Street Lights',
  'Garbage & Waste',
  'Drainage & Sewage',
  'Drinking Water',
  'Stray Animals',
  'Public Toilets & Sanitation',
  'Parks & Public Spaces',
  'Electricity & Wires',
  'Encroachment',
  'Others',
] as const;

export type Category = (typeof categories)[number];

export const statuses = [
  'Submitted',
  'Verified',
  'Rejected',
  'Assigned',
  'In Progress',
  'Resolution Submitted',
  'Verified Resolved',
  'Disputed',
] as const;

export const cities = [
  'Chennai',
  'Coimbatore',
  'Madurai',
  'Tiruchirappalli',
  'Salem',
  'Tirunelveli',
  'Other',
] as const;

export const localities: Record<string, string[]> = {
  Chennai: ['Adyar', 'Ambattur', 'Anna Nagar', 'Guindy', 'Kodambakkam', 'Mylapore', 'OMR', 'Perambur', 'Porur', 'Sholinganallur', 'T. Nagar', 'Tambaram', 'Velachery'],
  Coimbatore: ['Gandhipuram', 'Peelamedu', 'RS Puram', 'Saibaba Colony', 'Saravanampatti', 'Singanallur'],
  Madurai: ['Anna Nagar', 'KK Nagar', 'Mattuthavani', 'Simmakkal', 'Thirunagar', 'Villapuram'],
  Tiruchirappalli: ['Cantonment', 'K.K. Nagar', 'Srirangam', 'Thillai Nagar', 'Woraiyur'],
  Salem: ['Ammapet', 'Fairlands', 'Hasthampatti', 'Kondalampatti', 'Suramangalam'],
  Tirunelveli: ['Palayamkottai', 'Pettai', 'Thachanallur', 'Tirunelveli Town'],
  Other: [],
};

/** Demo routing map: Indian municipal wing for each complaint category. */
export const departmentWings: Record<string, string> = {
  'Roads & Potholes': 'Municipal Corporation – Roads & Bridges Wing',
  'Street Lights': 'Electricity Board – Street Lighting Section',
  'Garbage & Waste': 'Municipal Corporation – Solid Waste Management Wing',
  'Drainage & Sewage': 'Water Supply & Sewerage Board – Drainage Wing',
  'Drinking Water': 'Water Supply & Sewerage Board – Drinking Water Wing',
  'Stray Animals': 'Municipal Corporation – Public Health (Veterinary) Wing',
  'Public Toilets & Sanitation': 'Municipal Corporation – Sanitation Wing',
  'Parks & Public Spaces': 'Municipal Corporation – Parks & Horticulture Wing',
  'Electricity & Wires': 'Electricity Board – Distribution (Electrical Safety) Wing',
  Encroachment: 'Municipal Corporation – Town Planning & Enforcement Wing',
  Others: 'Municipal Corporation – Citizen Grievance Cell',
};

export function priority(category: string, description: string, ageDays = 0, supporters = 1) {
  const s = (description || '').toLowerCase();
  const danger = /electric|live wire|injur|accident|danger|exposed|open manhole|sewage|flood|stray|bite|fire|collapse|shock/.test(s);
  const risk = danger
    ? 35
    : category === 'Roads & Potholes'
      ? 20
      : category === 'Street Lights' || category === 'Electricity & Wires'
        ? 18
        : category === 'Drinking Water'
          ? 17
          : 12;
  const urgency = /urgent|immediate|emergency|blocked|children|school|hospital|elderly/.test(s) ? 25 : 12;
  const impact = Math.min(25, 5 + Math.max(0, supporters - 1) * 5);
  const age = Math.min(15, Math.floor(ageDays / 2));
  const score = Math.min(100, risk + urgency + impact + age);
  const label = score >= 75 ? 'Critical' : score >= 55 ? 'High' : score >= 30 ? 'Medium' : 'Low';
  return { score, label, reason: `Safety ${risk}, urgency ${urgency}, community impact ${impact}, age ${age}` };
}

export function similarity(a: string, b: string) {
  const tok = (v: string) => new Set((v || '').toLowerCase().match(/[a-z0-9]+/g) || []);
  const x = tok(a);
  const y = tok(b);
  const n = [...x].filter((t) => y.has(t)).length;
  return x.size + y.size - n ? n / (x.size + y.size - n) : 0;
}

export function meters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180;
  const dlat = (lat2 - lat1) * rad;
  const dlon = (lon2 - lon1) * rad;
  const a = Math.sin(dlat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dlon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(a));
}

/** Accept Indian mobile numbers with optional +91 / 0 prefix and spaces. */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const digits = input.replace(/[\s-]/g, '').replace(/^(\+91|91|0)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
