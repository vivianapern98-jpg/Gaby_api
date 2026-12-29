const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_cambiar';

function firmarToken(usuario) {
  return jwt.sign(
    {
      id: usuario.Usu_prikey,
      role: usuario.Usu_rolefk,
      nombre: usuario.Usu_nombre
    },
    JWT_SECRET,
    { expiresIn: '8h' }
  );
}

async function registerUser(datos) {
  const { cedula, nombre, apellido, correo, password } = datos;

  const existente = await prisma.usuarios.findFirst({
    where: {
      OR: [
        { Usu_cedula: String(cedula).trim() },
        ...(correo ? [{ Usu_correo: String(correo).trim().toLowerCase() }] : [])
      ]
    }
  });

  if (existente) {
    const error = new Error('Ya existe un usuario con esa cédula o correo');
    error.status = 409;
    throw error;
  }

  const hash = await bcrypt.hash(String(password), 10);
  const nuevoId = `USU-${Date.now()}`;

  const creado = await prisma.usuarios.create({
    data: {
      Usu_prikey: nuevoId,
      Usu_cedula: String(cedula).trim(),
      Usu_nombre: String(nombre).trim(),
      Usu_apellido: String(apellido).trim(),
      Usu_correo: correo ? String(correo).trim().toLowerCase() : null,
      Usu_passwd: hash,
      Usu_rolefk: 'ROL-CLI',
      Usu_fkestd: 'EST-ACT'
    },
    select: {
      Usu_prikey: true,
      Usu_nombre: true,
      Usu_apellido: true,
      Usu_correo: true,
      Usu_rolefk: true,
      Usu_fkestd: true
    }
  });

  return {
    id: creado.Usu_prikey,
    nombre: creado.Usu_nombre,
    apellido: creado.Usu_apellido,
    correo: creado.Usu_correo,
    role: creado.Usu_rolefk,
    estado: creado.Usu_fkestd
  };
}

async function loginUser(identificador, password) {
  const limpio = String(identificador).trim();

  const usuario = await prisma.usuarios.findFirst({
    where: {
      OR: [
        { Usu_correo: limpio.toLowerCase() },
        { Usu_cedula: limpio }
      ]
    }
  });

  if (!usuario) {
    const error = new Error('Credenciales inválidas');
    error.status = 401;
    throw error;
  }

  if (usuario.Usu_fkestd !== 'EST-ACT') {
    const error = new Error('La cuenta está inactiva');
    error.status = 403;
    throw error;
  }

  const passwordValido = await bcrypt.compare(String(password), usuario.Usu_passwd);
  if (!passwordValido) {
    const error = new Error('Credenciales inválidas');
    error.status = 401;
    throw error;
  }

  const token = firmarToken(usuario);

  return {
    token,
    usuario: {
      id: usuario.Usu_prikey,
      nombre: usuario.Usu_nombre,
      apellido: usuario.Usu_apellido,
      correo: usuario.Usu_correo,
      role: usuario.Usu_rolefk,
      estado: usuario.Usu_fkestd
    }
  };
}

async function getProfile(userId) {
  const usuario = await prisma.usuarios.findUnique({
    where: { Usu_prikey: userId },
    select: {
      Usu_prikey: true,
      Usu_nombre: true,
      Usu_apellido: true,
      Usu_correo: true,
      Usu_rolefk: true,
      Usu_fkestd: true
    }
  });

  if (!usuario) {
    return null;
  }

  return {
    id: usuario.Usu_prikey,
    nombre: usuario.Usu_nombre,
    apellido: usuario.Usu_apellido,
    correo: usuario.Usu_correo,
    role: usuario.Usu_rolefk,
    estado: usuario.Usu_fkestd
  };
}

module.exports = {
  registerUser,
  loginUser,
  getProfile
};
