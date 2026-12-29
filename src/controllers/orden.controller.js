const ordersService = require('../services/orden.service');

async function checkout(req, res, next) {
  try {
    const orden = await ordersService.createOrderFromCart(req.user.id, req.body);
    return res.status(201).json({
      mensaje: 'Venta creada. Reporta el comprobante en /api/payments',
      orden
    });
  } catch (err) {
    return next(err);
  }
}

async function myOrders(req, res, next) {
  try {
    const ventas = await ordersService.getMyOrders(req.user.id);
    return res.status(200).json({ ventas });
  } catch (err) {
    return next(err);
  }
}

async function getOrderById(req, res, next) {
  try {
    const venta = await ordersService.getMyOrderById(req.user.id, req.params.id);
    if (!venta) {
      return res.status(404).json({ error: 'Orden no encontrada' });
    }
    return res.status(200).json({ venta });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  checkout,
  myOrders,
  getOrderById
};
