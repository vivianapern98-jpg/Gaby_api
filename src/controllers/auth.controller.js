const authService = require('../services/auth.service');

async function register(req, res, next) {
  try {
    const { cedula, nombre, apellido, password } = req.body;

    if (!cedula || !nombre || !apellido || !password) {
      return res.status(400).json({
        error: 'Cédula, nombre, apellido y contraseña son obligatorios'
      });
    }

    const usuario = await authService.registerUser(req.body);
    return res.status(201).json({
      mensaje: 'Usuario registrado correctamente',
      usuario
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { identificador, correo, cedula, password } = req.body;
    const loginId = identificador || correo || cedula;

    if (!loginId || !password) {
      return res.status(400).json({
        error: 'Debes enviar correo o cédula y contraseña'
      });
    }

    const data = await authService.loginUser(loginId, password);
    return res.status(200).json(data);
  } catch (err) {
    return next(err);
  }
}

async function me(req, res) {
  return res.status(200).json({ usuario: req.user });
}

module.exports = {
  register,
  login,
  me
};
