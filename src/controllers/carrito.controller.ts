import type { NextFunction, Request, Response } from 'express';
import * as cartService from '../services/carrito.service.js';

export async function getCart(req: Request, res: Response, next: NextFunction) {
  try {
    const carrito = await cartService.getCartSummary(req.user!.id);
    return res.status(200).json({ carrito });
  } catch (err) {
    return next(err);
  }
}

export async function addItem(req: Request, res: Response, next: NextFunction) {
  try {
    const { productoId, cantidad } = req.body ?? {};
    const carrito = await cartService.addItem(
      req.user!.id,
      productoId,
      cantidad
    );
    return res.status(200).json({
      mensaje: 'Producto agregado al carrito',
      carrito
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateItem(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const productoId = String(req.params.productoId);
    const { cantidad } = req.body ?? {};
    const carrito = await cartService.updateItemQuantity(
      req.user!.id,
      productoId,
      cantidad
    );
    return res.status(200).json({
      mensaje: 'Carrito actualizado',
      carrito
    });
  } catch (err) {
    return next(err);
  }
}

export async function removeItem(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const productoId = String(req.params.productoId);
    const carrito = await cartService.removeItem(req.user!.id, productoId);
    return res.status(200).json({
      mensaje: 'Producto eliminado del carrito',
      carrito
    });
  } catch (err) {
    return next(err);
  }
}

export async function clearCart(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    cartService.clearCart(req.user!.id);
    return res.status(200).json({ mensaje: 'Carrito vaciado' });
  } catch (err) {
    return next(err);
  }
}
