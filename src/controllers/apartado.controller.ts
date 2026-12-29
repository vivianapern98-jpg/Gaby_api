import type { NextFunction, Request, Response } from 'express';
import * as layawaysService from '../services/apartado.service.js';

export async function checkout(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const apartado = await layawaysService.createLayawayFromCart(
      req.user!.id,
      req.body ?? {}
    );
    return res.status(201).json({
      mensaje: 'Apartado (40%) registrado y enviado a verificación de pago',
      apartado
    });
  } catch (err) {
    return next(err);
  }
}

export async function myLayaways(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const apartados = await layawaysService.getMyLayaways(req.user!.id);
    return res.status(200).json({ apartados });
  } catch (err) {
    return next(err);
  }
}

export async function getLayawayById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const apartado = await layawaysService.getMyLayawayById(
      req.user!.id,
      String(req.params.id)
    );
    if (!apartado) {
      return res.status(404).json({ error: 'Apartado no encontrado' });
    }
    return res.status(200).json({ apartado });
  } catch (err) {
    return next(err);
  }
}
