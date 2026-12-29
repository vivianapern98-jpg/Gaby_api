const layawaysService = require('../services/apartado.service');

async function checkout(req, res, next) {
  try {
    const apartado = await layawaysService.createLayawayFromCart(req.user.id, req.body);
    return res.status(201).json({
      mensaje: 'Apartado (40%) creado. Reporta el abono inicial en /api/payments',
      apartado
    });
  } catch (err) {
    return next(err);
  }
}

async function myLayaways(req, res, next) {
  try {
    const apartados = await layawaysService.getMyLayaways(req.user.id);
    return res.status(200).json({ apartados });
  } catch (err) {
    return next(err);
  }
}

async function getLayawayById(req, res, next) {
  try {
    const apartado = await layawaysService.getMyLayawayById(req.user.id, req.params.id);
    if (!apartado) {
      return res.status(404).json({ error: 'Apartado no encontrado' });
    }
    return res.status(200).json({ apartado });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  checkout,
  myLayaways,
  getLayawayById
};
