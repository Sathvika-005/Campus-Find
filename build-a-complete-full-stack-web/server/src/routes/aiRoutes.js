import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { smartMatch, draftListing, aiStatus } from '../controllers/aiController.js';

const router = Router();
router.use(protect);
router.get('/status', aiStatus);
router.post('/match', smartMatch);
router.post('/draft', draftListing);

export default router;
