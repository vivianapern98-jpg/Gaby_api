const express = require('express');
const router = express.Router();
const layawaysController = require('../controllers/apartado.controller');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');

router.post('/checkout', verifyToken, requireRole(['ROL-CLI']), layawaysController.checkout);
router.get('/my', verifyToken, requireRole(['ROL-CLI']), layawaysController.myLayaways);
router.get('/:id', verifyToken, requireRole(['ROL-CLI']), layawaysController.getLayawayById);

module.exports = router;
