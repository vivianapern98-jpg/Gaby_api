const jwt = require('jsonwebtoken');

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'Formato de token inválido' });
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

function requireRole(rolesPermitidos) {
  return function (req, res, next) {
    if (!req.user || !req.user.role) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    const tienePermiso = rolesPermitidos.includes(req.user.role);
    if (!tienePermiso) {
      return res.status(403).json({ error: 'No tienes permisos para esta acción' });
    }

    return next();
  };
}

module.exports = {
  verifyToken,
  requireRole
};
