import mongoose from 'mongoose';
const schema = new mongoose.Schema({ actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, action: { type: String, required: true }, entityType: String, entityId: mongoose.Schema.Types.ObjectId, details: mongoose.Schema.Types.Mixed, ip: String }, { timestamps: true });
export default mongoose.model('AuditLog', schema);
