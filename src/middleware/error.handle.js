function errorHandler(err, req, res, next) {
  console.error(err);

  if (err.code === 'P2002') {
    return res.status(409).json({ error: 'Ya existe un registro con ese dato único' });
  }

  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referencia inválida en clave foránea' });
  }

  const status = err.status || 500;
  return res.status(status).json({
    error: err.message || 'Error interno del servidor'
  });
}

module.exports = errorHandler;
