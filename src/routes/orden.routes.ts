import { Router } from 'express';
import * as ordersController from '../controllers/orden.controller.js';
import { requireRole, verifyToken } from '../middleware/auth.middleware.js';

const router = Router();

router.post(
  '/checkout',
  verifyToken,
  requireRole(['ROL-CLI']),
  ordersController.checkout
);
router.get(
  '/my',
  verifyToken,
  requireRole(['ROL-CLI']),
  ordersController.myOrders
);
router.get(
  '/:id',
  verifyToken,
  requireRole(['ROL-CLI']),
  ordersController.getOrderById
);

export default router;
