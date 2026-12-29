const express = require('express');
const router = express.Router();
const catalogController = require('../controllers/catalogo.controller');

router.get('/categories', catalogController.listCategories);
router.get('/rates', catalogController.listRates);
router.get('/products', catalogController.listProducts);
router.get('/products/:id', catalogController.getProduct);

module.exports = router;
