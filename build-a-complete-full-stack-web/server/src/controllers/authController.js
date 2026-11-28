import bcrypt from 'bcryptjs';
import { validationResult } from 'express-validator';
import User from '../models/User.js';
import { signToken } from '../utils/token.js';
import asyncHandler from '../utils/asyncHandler.js';
export const register = asyncHandler(async (req, res) => {
  const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });
  const email = req.body.email.toLowerCase().trim(); const domain = (process.env.COLLEGE_EMAIL_DOMAIN || 'college.edu').toLowerCase().replace(/^@/, '');
  if (!email.endsWith(`@${domain}`)) return res.status(400).json({ message: `Use your college email (@${domain})` });
  const user = await User.create({ name: req.body.name, email, usn: req.body.usn, password: await bcrypt.hash(req.body.password, 12) });
  res.status(201).json({ token: signToken(user), user: { id: user._id, name: user.name, email: user.email, usn: user.usn, role: user.role } });
});
export const login = asyncHandler(async (req, res) => { const user = await User.findOne({ email: req.body.email?.toLowerCase() }).select('+password'); if (!user || !user.active || !(await bcrypt.compare(req.body.password || '', user.password))) return res.status(401).json({ message: 'Email or password is incorrect' }); res.json({ token: signToken(user), user: { id: user._id, name: user.name, email: user.email, usn: user.usn, role: user.role } }); });
export const me = asyncHandler(async (req, res) => res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email, usn: req.user.usn, role: req.user.role } }));
