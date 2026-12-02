import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import User from './models/User.js';

const domain = (process.env.COLLEGE_EMAIL_DOMAIN || 'cmrit.ac.in').toLowerCase().replace(/^@/, '');
const email = `admin@${domain}`;
const password = process.env.CAMPUSFIND_ADMIN_PASSWORD;
if (!password || password.length < 8) throw new Error('Set CAMPUSFIND_ADMIN_PASSWORD (at least 8 characters) before running admin setup.');

try {
  await connectDB();
  let admin = await User.findOne({ email }) || await User.findOne({ role: 'admin' });
  if (!admin) admin = new User({ name: 'Campus Security', email, usn: 'CFADMIN001' });
  admin.name ||= 'Campus Security';
  admin.email = email;
  admin.role = 'admin';
  admin.active = true;
  admin.password = await bcrypt.hash(password, 12);
  await admin.save();
  const demoPassword = 'Campus123!';
  const demoStudents = [
    { name: 'Maya Sharma', email: `maya@${domain}`, usn: '1MV23CS001' },
    { name: 'Arjun Rao', email: `arjun@${domain}`, usn: '1MV23CS002' },
    { name: 'Priya Nair', email: `priya@${domain}`, usn: '1MV23CS003' },
  ];
  for (const student of demoStudents) {
    const emailExists = await User.exists({ email: student.email });
    const usnExists = await User.exists({ usn: student.usn });
    if (!emailExists && !usnExists) {
      await User.create({ ...student, password: await bcrypt.hash(demoPassword, 12), role: 'student' });
    }
  }
  console.log(`Admin access is ready for ${email}.`);
  console.log('Demo student accounts are ready (maya, arjun and priya) when their email and USN are unused.');
} finally {
  await mongoose.disconnect();
}
