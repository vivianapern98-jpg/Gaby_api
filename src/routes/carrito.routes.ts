import { Router } from 'express';
import * as cartController from '../controllers/carrito.controller.js';
import { requireRole, verifyToken } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', verifyToken, requireRole(['ROL-CLI']), cartController.getCart);
router.post(
  '/items',
  verifyToken,
  requireRole(['ROL-CLI']),
  cartController.addItem
);
router.put(
  '/items/:productoId',
  verifyToken,
  requireRole(['ROL-CLI']),
  cartController.updateItem
);
router.delete(
  '/items/:productoId',
  verifyToken,
  requireRole(['ROL-CLI']),
  cartController.removeItem
);
router.delete(
  '/',
  verifyToken,
  requireRole(['ROL-CLI']),
  cartController.clearCart
);

export default router;
