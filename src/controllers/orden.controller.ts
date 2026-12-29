import type { NextFunction, Request, Response } from 'express';
import * as ordersService from '../services/orden.service.js';

export async function checkout(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const orden = await ordersService.createOrderFromCart(
      req.user!.id,
      req.body ?? {}
    );
    return res.status(201).json({
      mensaje: 'Venta registrada y enviada a verificación de pago',
      orden
    });
  } catch (err) {
    return next(err);
  }
}

export async function myOrders(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const ventas = await ordersService.getMyOrders(req.user!.id);
    return res.status(200).json({ ventas });
  } catch (err) {
    return next(err);
  }
}

export async function getOrderById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const venta = await ordersService.getMyOrderById(
      req.user!.id,
      String(req.params.id)
    );
    if (!venta) {
      return res.status(404).json({ error: 'Orden no encontrada' });
    }
    return res.status(200).json({ venta });
  } catch (err) {
    return next(err);
  }
}
