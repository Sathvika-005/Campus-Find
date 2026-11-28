import Item from '../models/Item.js';
export async function flagOldItems() {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const result = await Item.updateMany({ status: 'OPEN', createdAt: { $lt: cutoff } }, { status: 'UNCLAIMED', flaggedAt: new Date() });
  if (result.modifiedCount) console.log(`Auto-flagged ${result.modifiedCount} unclaimed item(s)`);
}
