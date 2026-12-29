import { Router } from 'express';
import * as catalogController from '../controllers/catalogo.controller.js';

const router = Router();

router.get('/categories', catalogController.listCategories);
router.get('/rates', catalogController.listRates);
router.get('/products', catalogController.listProducts);
router.get('/products/:id', catalogController.getProduct);

export default router;
