import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import connectDB from './config/db.js';
import { flagOldItems } from './utils/autoFlag.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is required. Add it to server/.env before starting the API.');
  process.exit(1);
}

const port = process.env.PORT || 5000;
await connectDB();
await flagOldItems();

const dailyCheck = setInterval(() => flagOldItems().catch((error) => console.error('Auto-flag failed:', error)), 24 * 60 * 60 * 1000);

const server = app.listen(port, () => console.log(`CampusFind API running at http://localhost:${port}`));

async function shutdown(signal) {
  console.log(`\n${signal} received. Closing CampusFind API…`);
  clearInterval(dailyCheck);
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
