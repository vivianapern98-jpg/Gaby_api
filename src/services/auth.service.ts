import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { generarSufijo } from '../utils/currency.js';
import { HttpError } from '../utils/errors.js';

export interface RegisterUserInput {
  cedula: string;
  nombre: string;
  apellido: string;
  correo?: string | null;
  password: string;
}

export interface UsuarioPublico {
  id: string;
  nombre: string;
  apellido: string;
  correo: string | null;
  role: string;
  estado: string;
}

function firmarToken(usuario: {
  Usu_prikey: string;
  Usu_rolefk: string;
  Usu_nombre: string;
}): string {
  return jwt.sign(
    {
      id: usuario.Usu_prikey,
      role: usuario.Usu_rolefk,
      nombre: usuario.Usu_nombre
    },
    env.JWT_SECRET,
    { expiresIn: '8h' }
  );
}

export async function registerUser(datos: RegisterUserInput): Promise<UsuarioPublico> {
  const cedula = String(datos.cedula).trim();
  const nombre = String(datos.nombre).trim();
  const apellido = String(datos.apellido).trim();
  const correo = datos.correo ? String(datos.correo).trim().toLowerCase() : null;

  const existente = await prisma.usuarios.findFirst({
    where: {
      OR: [
        { Usu_cedula: cedula },
        ...(correo ? [{ Usu_correo: correo }] : [])
      ]
    }
  });

  if (existente) {
    throw new HttpError('Ya existe un usuario con esa cédula o correo', 409);
  }

  const hash = await bcrypt.hash(String(datos.password), 10);
  const nuevoId = `USU-${generarSufijo()}`;

  const creado = await prisma.usuarios.create({
    data: {
      Usu_prikey: nuevoId,
      Usu_cedula: cedula,
      Usu_nombre: nombre,
      Usu_apellid: apellido,
      Usu_correo: correo,
      Usu_passwd: hash,
      Usu_rolefk: 'ROL-CLI',
      Usu_fkestd: 'EST-ACT'
    },
    select: {
      Usu_prikey: true,
      Usu_nombre: true,
      Usu_apellid: true,
      Usu_correo: true,
      Usu_rolefk: true,
      Usu_fkestd: true
    }
  });

  return {
    id: creado.Usu_prikey,
    nombre: creado.Usu_nombre,
    apellido: creado.Usu_apellid,
    correo: creado.Usu_correo,
    role: creado.Usu_rolefk,
    estado: creado.Usu_fkestd
  };
}

export async function loginUser(
  identificador: string,
  password: string
): Promise<{ token: string; usuario: UsuarioPublico }> {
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
    throw new HttpError('Credenciales inválidas', 401);
  }

  if (usuario.Usu_fkestd !== 'EST-ACT') {
    throw new HttpError('La cuenta está inactiva', 403);
  }

  const passwordValido = await bcrypt.compare(String(password), usuario.Usu_passwd);
  if (!passwordValido) {
    throw new HttpError('Credenciales inválidas', 401);
  }

  await prisma.usuarios.update({
    where: { Usu_prikey: usuario.Usu_prikey },
    data: { Usu_logins: new Date() }
  });

  const token = firmarToken(usuario);

  return {
    token,
    usuario: {
      id: usuario.Usu_prikey,
      nombre: usuario.Usu_nombre,
      apellido: usuario.Usu_apellid,
      correo: usuario.Usu_correo,
      role: usuario.Usu_rolefk,
      estado: usuario.Usu_fkestd
    }
  };
}

export async function getProfile(userId: string): Promise<UsuarioPublico | null> {
  const usuario = await prisma.usuarios.findUnique({
    where: { Usu_prikey: userId },
    select: {
      Usu_prikey: true,
      Usu_nombre: true,
      Usu_apellid: true,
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
    apellido: usuario.Usu_apellid,
    correo: usuario.Usu_correo,
    role: usuario.Usu_rolefk,
    estado: usuario.Usu_fkestd
  };
}
