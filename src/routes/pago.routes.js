const express = require('express');
const router = express.Router();
const paymentsController = require('../controllers/pagos.controller');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');

router.get('/accounts', verifyToken, requireRole(['ROL-CLI', 'ROL-ADM']), paymentsController.listAccounts);
router.post('/', verifyToken, requireRole(['ROL-CLI']), paymentsController.createPayment);

module.exports = router;
