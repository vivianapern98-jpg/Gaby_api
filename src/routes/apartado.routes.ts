import { Router } from 'express';
import * as layawaysController from '../controllers/apartado.controller.js';
import { requireRole, verifyToken } from '../middleware/auth.middleware.js';

const router = Router();

router.post(
  '/checkout',
  verifyToken,
  requireRole(['ROL-CLI']),
  layawaysController.checkout
);
router.get(
  '/my',
  verifyToken,
  requireRole(['ROL-CLI']),
  layawaysController.myLayaways
);
router.get(
  '/:id',
  verifyToken,
  requireRole(['ROL-CLI']),
  layawaysController.getLayawayById
);

export default router;
