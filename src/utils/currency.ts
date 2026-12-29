import { randomBytes } from 'node:crypto';

export const MONEDAS_VALIDAS = ['USD', 'VES', 'COP'] as const;
export type MonedaCodigo = (typeof MONEDAS_VALIDAS)[number];

export interface TasaInfo {
  id: string;
  moneda_id: string;
  moneda: string;
  valor: number;
  fecha: Date;
}

export type MapaTasas = Record<string, TasaInfo>;

export interface PreciosConvertidos {
  usd: number;
  ves: number | null;
  cop: number | null;
}

export function esMonedaValida(valor: string): valor is MonedaCodigo {
  return (MONEDAS_VALIDAS as readonly string[]).includes(valor);
}

export function obtenerTasaObjeto(
  moneda: MonedaCodigo,
  mapaTasas: MapaTasas
): { id: string | null; valor: number } | null {
  if (moneda === 'USD') {
    return mapaTasas.USD ?? { id: null, valor: 1 };
  }
  return mapaTasas[moneda] ?? null;
}

export function formatearMonto(
  montoUsd: number,
  moneda: MonedaCodigo,
  tasaValor: number
): number {
  const convertido = Number(montoUsd) * Number(tasaValor);
  if (moneda === 'COP') {
    return Math.round(convertido);
  }
  return Number(convertido.toFixed(2));
}

export function generarSufijo(): string {
  const ts = String(Date.now()).slice(-6);
  const rand = randomBytes(2).toString('hex').toUpperCase();
  return `${ts}${rand}`;
}
