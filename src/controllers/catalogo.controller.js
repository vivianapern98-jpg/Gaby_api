const catalogService = require('../services/catalogo.service');

async function listCategories(req, res, next) {
  try {
    const categorias = await catalogService.getCategories();
    return res.status(200).json({ categorias });
  } catch (err) {
    return next(err);
  }
}

async function listRates(req, res, next) {
  try {
    const tasas = await catalogService.getLatestRates();
    return res.status(200).json({ tasas });
  } catch (err) {
    return next(err);
  }
}

async function listProducts(req, res, next) {
  try {
    const productos = await catalogService.getPublicProducts({
      categoria: req.query.categoria,
      buscar: req.query.buscar,
      destacado: req.query.destacado,
      moneda: req.query.moneda
    });
    return res.status(200).json({ productos });
  } catch (err) {
    return next(err);
  }
}

async function getProduct(req, res, next) {
  try {
    const producto = await catalogService.getProductById(req.params.id, req.query.moneda);
    if (!producto) {
      return res.status(404).json({ error: 'Producto no disponible o no encontrado' });
    }
    return res.status(200).json({ producto });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCategories,
  listRates,
  listProducts,
  getProduct
};
