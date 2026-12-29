const express = require('express');
const router = express.Router();
const ordersController = require('../controllers/orden.controller');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');

router.post('/checkout', verifyToken, requireRole(['ROL-CLI']), ordersController.checkout);
router.get('/my', verifyToken, requireRole(['ROL-CLI']), ordersController.myOrders);
router.get('/:id', verifyToken, requireRole(['ROL-CLI']), ordersController.getOrderById);

module.exports = router;
