import mongoose from 'mongoose';
const claimSchema = new mongoose.Schema({ item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true }, claimer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, description: { type: String, required: true, maxlength: 1500 }, answer: { type: String, required: true, select: false }, proof: [String], answerMatch: { type: Boolean, default: false }, status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED', 'RETURNED'], default: 'PENDING' }, decisionNote: { type: String, maxlength: 500 }, decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, decidedAt: Date, handoverAt: Date }, { timestamps: true });
claimSchema.index({ item: 1, claimer: 1 });
export default mongoose.model('Claim', claimSchema);
