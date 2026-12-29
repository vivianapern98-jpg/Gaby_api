import { Router } from 'express';
import * as paymentsController from '../controllers/pagos.controller.js';
import { requireRole, verifyToken } from '../middleware/auth.middleware.js';

const router = Router();

router.get(
  '/accounts',
  verifyToken,
  requireRole(['ROL-CLI', 'ROL-ADM']),
  paymentsController.listAccounts
);
router.post(
  '/',
  verifyToken,
  requireRole(['ROL-CLI']),
  paymentsController.createPayment
);

export default router;
