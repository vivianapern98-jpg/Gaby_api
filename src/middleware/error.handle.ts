import type { ErrorRequestHandler } from 'express';

interface AppLikeError extends Error {
  code?: string;
  status?: number;
}

export const errorHandler: ErrorRequestHandler = (err: AppLikeError, _req, res, _next) => {
  console.error(err);

  if (err.code === 'P2002') {
    res.status(409).json({ error: 'Ya existe un registro con ese dato único' });
    return;
  }

  if (err.code === '23503') {
    res.status(400).json({ error: 'Referencia inválida en clave foránea' });
    return;
  }

  const status = typeof err.status === 'number' ? err.status : 500;
  res.status(status).json({
    error: err.message || 'Error interno del servidor'
  });
};
