import type { NextFunction, Request, Response } from 'express';
import * as authService from '../services/auth.service.js';

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { cedula, nombre, apellido, correo, password } = req.body ?? {};

    if (!cedula || !nombre || !apellido || !password) {
      return res.status(400).json({
        error: 'Cédula, nombre, apellido y contraseña son obligatorios'
      });
    }

    const usuario = await authService.registerUser({
      cedula,
      nombre,
      apellido,
      correo,
      password
    });

    return res.status(201).json({
      mensaje: 'Usuario registrado correctamente',
      usuario
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { identificador, correo, cedula, password } = req.body ?? {};
    const loginId = identificador || correo || cedula;

    if (!loginId || !password) {
      return res.status(400).json({
        error: 'Debes enviar correo o cédula y contraseña'
      });
    }

    const data = await authService.loginUser(String(loginId), String(password));
    return res.status(200).json(data);
  } catch (err) {
    return next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ error: 'Token inválido' });
    }

    const usuario = await authService.getProfile(req.user.id);
    if (!usuario) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    return res.status(200).json({ usuario });
  } catch (err) {
    return next(err);
  }
}
