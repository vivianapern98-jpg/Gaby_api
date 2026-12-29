import type { NextFunction, Request, Response } from 'express';
import * as paymentsService from '../services/pago.service.js';

export async function listAccounts(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const cuentas = await paymentsService.getActivePaymentAccounts();
    return res.status(200).json({ cuentas });
  } catch (err) {
    return next(err);
  }
}

export async function createPayment(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const body = req.body ?? {};
    const pago = await paymentsService.registerPayment({
      userId: req.user!.id,
      ventaId: body.ventaId || null,
      apartadoId: body.apartadoId || null,
      monedaPago: body.monedaPago,
      metodoPagoId: body.metodoPagoId,
      cuentaCobroId: body.cuentaCobroId || null,
      referenciaPago: body.referenciaPago,
      tipoPago: body.tipoPago || null
    });
    return res.status(201).json({
      mensaje: 'Pago registrado y enviado a verificación',
      pago
    });
  } catch (err) {
    return next(err);
  }
}
