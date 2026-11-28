import multer from 'multer';
import path from 'path';
import fs from 'fs';
const dir = path.resolve('uploads'); fs.mkdirSync(dir, { recursive: true });
const storage = multer.diskStorage({ destination: dir, filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname).toLowerCase()}`) });
export const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024, files: 3 }, fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) });
export const imageUrls = (files = []) => files.map(file => `/uploads/${file.filename}`);
