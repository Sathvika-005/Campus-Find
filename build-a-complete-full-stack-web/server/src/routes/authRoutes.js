import { Router } from 'express'; import { body } from 'express-validator'; import { register, login, me } from '../controllers/authController.js'; import { protect } from '../middleware/auth.js';
const router = Router();
router.post('/register', [body('name').trim().isLength({ min: 2, max: 80 }), body('email').isEmail(), body('usn').trim().isLength({ min: 5, max: 20 }), body('password').isLength({ min: 8 })], register);
router.post('/login', [body('email').isEmail(), body('password').notEmpty(), body('role').isIn(['student', 'admin']), body('name').optional().trim().isLength({ min: 2, max: 80 }), body('usn').optional().trim().isLength({ min: 5, max: 20 })], login); router.get('/me', protect, me); export default router;
