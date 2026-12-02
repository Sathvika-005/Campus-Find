import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { listItems, getItem, createItem, myItems, returnItem, suggestions } from '../controllers/itemController.js';
import { matchesForItem } from '../controllers/aiController.js';

const router = Router();
router.get('/', listItems);
router.post('/', protect, upload.array('images', 3), createItem);
router.get('/mine', protect, myItems);
router.get('/:id/suggestions', suggestions);
router.get('/:id/ai-matches', protect, matchesForItem);
router.get('/:id', getItem);
router.patch('/:id/return', protect, returnItem);

export default router;
