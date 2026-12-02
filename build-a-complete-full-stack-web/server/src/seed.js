import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import connectDB from './config/db.js';
import User from './models/User.js';
import Item from './models/Item.js';
import Claim from './models/Claim.js';
import Notification from './models/Notification.js';
import AuditLog from './models/AuditLog.js';

const adminPassword = process.env.CAMPUSFIND_ADMIN_PASSWORD;
if (!adminPassword || adminPassword.length < 8) {
  throw new Error('Set CAMPUSFIND_ADMIN_PASSWORD (at least 8 characters) before seeding demo data.');
}

await connectDB();
await Promise.all([
  Claim.deleteMany({}),
  Item.deleteMany({}),
  User.deleteMany({}),
  Notification.deleteMany({}),
  AuditLog.deleteMany({}),
]);

const password = await bcrypt.hash('Campus123!', 12);
const adminHash = await bcrypt.hash(adminPassword, 12);
const domain = (process.env.COLLEGE_EMAIL_DOMAIN || 'cmrit.ac.in').toLowerCase().replace(/^@/, '');
const day = 24 * 60 * 60 * 1000;
const daysAgo = (count) => new Date(Date.now() - count * day);

const [admin, maya, arjun, priya] = await User.create([
  { name: 'Campus Security', email: `admin@${domain}`, usn: 'ADMIN001', password: adminHash, role: 'admin' },
  { name: 'Maya Sharma', email: `maya@${domain}`, usn: '1MV23CS001', password },
  { name: 'Arjun Rao', email: `arjun@${domain}`, usn: '1MV23CS002', password },
  { name: 'Priya Nair', email: `priya@${domain}`, usn: '1MV23CS003', password },
]);

// A deliberately overlapping set of listings so the AI matcher has strong
// matches to demonstrate: bottle, umbrella, ID card, notebook and earbuds.
const items = await Item.create([
  {
    owner: maya._id,
    type: 'FOUND',
    title: 'Black wireless earbuds case',
    category: 'Electronics',
    description: 'Found near the library entrance after afternoon classes. Small black case with a blue sticker on the lid.',
    location: 'Central Library',
    date: daysAgo(1),
    highValue: true,
    status: 'CLAIM_PENDING',
    verificationQuestion: 'What small mark is on the case?',
    verificationAnswer: 'blue sticker',
  },
  {
    owner: arjun._id,
    type: 'LOST',
    title: 'Blue engineering notebook',
    category: 'Books',
    description: 'Blue ruled notebook with circuit diagrams inside. Name written on the first page.',
    location: 'ECE Block, Lab 2',
    date: daysAgo(2),
  },
  {
    owner: arjun._id,
    type: 'LOST',
    title: 'Blue Milton steel water bottle',
    category: 'Others',
    description: 'Blue steel water bottle with a black lid and a small dent near the base. Last used during afternoon classes.',
    location: 'Central Library',
    date: daysAgo(0),
  },
  {
    owner: priya._id,
    type: 'FOUND',
    title: 'Blue steel water bottle with black lid',
    category: 'Others',
    description: 'Found a blue steel water bottle with a black lid on the library steps this morning. Small dent near the bottom.',
    location: 'Central Library',
    date: daysAgo(0),
  },
  {
    owner: maya._id,
    type: 'LOST',
    title: 'Black folding umbrella with wooden handle',
    category: 'Accessories',
    description: 'Black folding umbrella with a curved wooden handle and a small tear on one panel.',
    location: 'Main Gate',
    date: daysAgo(3),
  },
  {
    owner: priya._id,
    type: 'FOUND',
    title: 'Black umbrella near main gate security',
    category: 'Accessories',
    description: 'Found a black umbrella with a wooden handle near the main gate security desk.',
    location: 'Main Gate Security',
    date: daysAgo(1),
  },
  {
    owner: priya._id,
    type: 'FOUND',
    title: 'Student ID card',
    category: 'ID/Cards',
    description: 'Found a student ID card near the canteen. Kept safely at the department office.',
    location: 'Canteen',
    date: daysAgo(0),
    highValue: true,
    verificationQuestion: 'What name and USN are printed on the card?',
    verificationAnswer: 'arjun rao 1mv23cs002',
  },
  {
    owner: arjun._id,
    type: 'LOST',
    title: 'College ID card',
    category: 'ID/Cards',
    description: 'Lost my college ID card somewhere near the canteen during lunch break.',
    location: 'Canteen',
    date: daysAgo(0),
  },
  {
    owner: maya._id,
    type: 'FOUND',
    title: 'Dell laptop charger',
    category: 'Electronics',
    description: 'Found a Dell 65W laptop charger in the computer lab and returned it after verifying the serial number.',
    location: 'Computer Lab 3',
    date: daysAgo(8),
    status: 'RETURNED',
    returnedAt: daysAgo(6),
  },
  {
    owner: arjun._id,
    type: 'LOST',
    title: 'Black Dell laptop charger',
    category: 'Electronics',
    description: 'Lost my black Dell 65W laptop charger with a small white sticker on the plug. Last seen in Computer Lab 3.',
    location: 'Computer Lab 3',
    date: daysAgo(1),
  },
]);

const pendingClaim = await Claim.create({
  item: items[0]._id,
  claimer: arjun._id,
  description: 'Black earbud case with a blue sticker. I lost it outside the library on Tuesday.',
  answer: 'blue sticker',
  answerMatch: true,
  status: 'PENDING',
});

const returnedClaim = await Claim.create({
  item: items[8]._id,
  claimer: arjun._id,
  description: 'Dell 65W charger with my hostel room number written on the plug.',
  answer: 'dell 65w charger',
  answerMatch: true,
  status: 'RETURNED',
  decisionNote: 'Serial number and hostel label verified.',
  decidedBy: admin._id,
  decidedAt: daysAgo(6),
  handoverAt: daysAgo(6),
});

await Notification.create([
  {
    user: arjun._id,
    title: 'AI found a possible match',
    message: 'Your lost blue water bottle has a strong AI match with “Blue steel water bottle with black lid”.',
    link: `/items/${items[3]._id}`,
  },
  {
    user: maya._id,
    title: 'New item claim',
    message: 'Arjun Rao submitted a claim for “Black wireless earbuds case”.',
    link: '/dashboard',
  },
]);

await AuditLog.create([
  { actor: maya._id, action: 'ITEM_CREATED', entityType: 'Item', entityId: items[0]._id, details: { title: items[0].title } },
  { actor: arjun._id, action: 'CLAIM_CREATED', entityType: 'Claim', entityId: pendingClaim._id, details: { item: items[0]._id } },
  { actor: admin._id, action: 'HANDOVER_CONFIRMED', entityType: 'Claim', entityId: returnedClaim._id, details: { item: items[8]._id } },
]);

console.log('Seeded CampusFind demo data.');
console.log(`Student demo password: Campus123!  |  Admin: admin@${domain}`);
console.log(`Created ${items.length} listings, ${await Claim.countDocuments()} claims, and AI-ready matches.`);
await mongoose.disconnect();
