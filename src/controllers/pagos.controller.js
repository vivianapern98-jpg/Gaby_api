const paymentsService = require('../services/pago.service');

async function listAccounts(req, res, next) {
  try {
    const cuentas = await paymentsService.getActivePaymentAccounts();
    return res.status(200).json({ cuentas });
  } catch (err) {
    return next(err);
  }
}

async function createPayment(req, res, next) {
  try {
    const pago = await paymentsService.registerPayment({
      userId: req.user.id,
      ventaId: req.body.ventaId || null,
      apartadoId: req.body.apartadoId || null,
      monedaPago: req.body.monedaPago,
      metodoPagoId: req.body.metodoPagoId,
      cuentaCobroId: req.body.cuentaCobroId || null,
      referenciaPago: req.body.referenciaPago,
      tipoPago: req.body.tipoPago || null,
      estadoInicial: req.body.estadoInicial || 'EST-ACT'
    });
    return res.status(201).json({
      mensaje: 'Pago registrado y enviado a verificación',
      pago
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAccounts,
  createPayment
};
