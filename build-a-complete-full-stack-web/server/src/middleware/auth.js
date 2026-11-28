import jwt from 'jsonwebtoken';
import User from '../models/User.js';
export async function protect(req, res, next) {
  try { const token = req.headers.authorization?.startsWith('Bearer ') && req.headers.authorization.slice(7); if (!token) return res.status(401).json({ message: 'Authentication required' }); const decoded = jwt.verify(token, process.env.JWT_SECRET); req.user = await User.findById(decoded.id); if (!req.user?.active) return res.status(401).json({ message: 'Account unavailable' }); next(); }
  catch { res.status(401).json({ message: 'Invalid or expired token' }); }
}
export const adminOnly = (req, res, next) => req.user?.role === 'admin' ? next() : res.status(403).json({ message: 'Admin access required' });
