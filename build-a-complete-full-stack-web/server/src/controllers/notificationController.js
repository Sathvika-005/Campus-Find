import Notification from '../models/Notification.js';
import asyncHandler from '../utils/asyncHandler.js';
export const listNotifications = asyncHandler(async (req, res) => res.json({ notifications: await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50) }));
export const readNotification = asyncHandler(async (req, res) => { const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true }, { new: true }); if (!n) return res.status(404).json({ message: 'Notification not found' }); res.json({ notification: n }); });
export const readAll = asyncHandler(async (req, res) => { await Notification.updateMany({ user: req.user._id }, { read: true }); res.json({ message: 'Notifications marked read' }); });
