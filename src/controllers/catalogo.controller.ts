import type { NextFunction, Request, Response } from 'express';
import * as catalogService from '../services/catalogo.service.js';

function queryString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export async function listCategories(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const categorias = await catalogService.getCategories();
    return res.status(200).json({ categorias });
  } catch (err) {
    return next(err);
  }
}

export async function listRates(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const tasas = await catalogService.getLatestRates();
    return res.status(200).json({ tasas });
  } catch (err) {
    return next(err);
  }
}

export async function listProducts(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const productos = await catalogService.getPublicProducts({
      categoria: queryString(req.query.categoria),
      buscar: queryString(req.query.buscar),
      destacado: queryString(req.query.destacado),
      moneda: queryString(req.query.moneda)
    });
    return res.status(200).json({ productos });
  } catch (err) {
    return next(err);
  }
}

export async function getProduct(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const id = String(req.params.id);
    const moneda = queryString(req.query.moneda) ?? 'USD';
    const producto = await catalogService.getProductById(id, moneda);
    if (!producto) {
      return res
        .status(404)
        .json({ error: 'Producto no disponible o no encontrado' });
    }
    return res.status(200).json({ producto });
  } catch (err) {
    return next(err);
  }
}
