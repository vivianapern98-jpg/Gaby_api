import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { AuthUserPayload } from '../types/express.js';

export function verifyToken(
  req: Request,
  res: Response,
  next: NextFunction
): Response | void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return res.status(401).json({ error: 'Formato de token inválido' });
  }

  try {
    const decoded = jwt.verify(parts[1], env.JWT_SECRET) as AuthUserPayload;
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

export function requireRole(rolesPermitidos: string[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): Response | void => {
    if (!req.user || !req.user.role) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    if (!rolesPermitidos.includes(req.user.role)) {
      return res
        .status(403)
        .json({ error: 'No tienes permisos para esta acción' });
    }

    return next();
  };
}
