import { prisma } from '../config/prisma.js';
import type { PreciosConvertidos } from '../utils/currency.js';
import { HttpError } from '../utils/errors.js';
import { calcularPrecios, obtenerMapaTasasActuales } from './catalogo.service.js';

export interface CartItemSummary {
  producto_id: string;
  nombre: string;
  cantidad: number;
  stock_disponible: number;
  precio_unitario: PreciosConvertidos;
  subtotal: PreciosConvertidos;
}

export interface CartSummary {
  items: CartItemSummary[];
  cantidad_total: number;
  totales: PreciosConvertidos;
}

// Almacenamiento en memoria por usuario (no existe tabla de carrito en el schema actual)
const carts = new Map<string, Map<string, number>>();

function getOrCreateUserCart(userId: string): Map<string, number> {
  let cart = carts.get(userId);
  if (!cart) {
    cart = new Map<string, number>();
    carts.set(userId, cart);
  }
  return cart;
}

function validarCantidadEnteraPositiva(cantidad: number): number {
  const num = Number(cantidad);
  if (!Number.isInteger(num) || num <= 0) {
    throw new HttpError('La cantidad debe ser un número entero mayor a 0', 400);
  }
  return num;
}

export async function getCartSummary(userId: string): Promise<CartSummary> {
  const cart = carts.get(userId);
  const mapaTasas = await obtenerMapaTasasActuales();

  if (!cart || cart.size === 0) {
    return {
      items: [],
      cantidad_total: 0,
      totales: calcularPrecios(0, mapaTasas)
    };
  }

  const productIds = Array.from(cart.keys());
  const productos = await prisma.productos.findMany({
    where: {
      Prod_priky: { in: productIds },
      Prod_estad: 'EST-ACT'
    }
  });

  const productosMap = new Map(productos.map((p) => [p.Prod_priky, p]));
  const items: CartItemSummary[] = [];
  let totalUsd = 0;
  let cantidadTotal = 0;

  for (const [productoId, cantidad] of cart.entries()) {
    const prod = productosMap.get(productoId);
    if (!prod) {
      cart.delete(productoId);
      continue;
    }

    const precioUnitario = calcularPrecios(prod.Prod_venta, mapaTasas);
    const subtotalUsd = Number((precioUnitario.usd * cantidad).toFixed(2));
    const subtotal = calcularPrecios(subtotalUsd, mapaTasas);

    totalUsd += subtotalUsd;
    cantidadTotal += cantidad;

    items.push({
      producto_id: prod.Prod_priky,
      nombre: prod.Prod_names,
      cantidad,
      stock_disponible: prod.Prod_stcka,
      precio_unitario: precioUnitario,
      subtotal
    });
  }

  return {
    items,
    cantidad_total: cantidadTotal,
    totales: calcularPrecios(totalUsd, mapaTasas)
  };
}

export async function addItem(
  userId: string,
  productoId: string,
  cantidad: number
): Promise<CartSummary> {
  const prodId = String(productoId || '').trim();
  if (!prodId) {
    throw new HttpError('productoId es obligatorio', 400);
  }

  const cantAgregar = validarCantidadEnteraPositiva(cantidad);

  const prod = await prisma.productos.findFirst({
    where: {
      Prod_priky: prodId,
      Prod_estad: 'EST-ACT'
    }
  });

  if (!prod) {
    throw new HttpError('Producto no encontrado o no disponible', 404);
  }

  const cart = getOrCreateUserCart(userId);
  const cantidadActual = cart.get(prodId) ?? 0;
  const nuevaCantidad = cantidadActual + cantAgregar;

  if (nuevaCantidad > prod.Prod_stcka) {
    throw new HttpError(`Stock insuficiente para: ${prod.Prod_names}`, 409);
  }

  cart.set(prodId, nuevaCantidad);
  return getCartSummary(userId);
}

export async function updateItemQuantity(
  userId: string,
  productoId: string,
  cantidad: number
): Promise<CartSummary> {
  const prodId = String(productoId || '').trim();
  const num = Number(cantidad);

  if (!prodId) {
    throw new HttpError('productoId es obligatorio', 400);
  }

  if (!Number.isInteger(num)) {
    throw new HttpError('La cantidad debe ser un número entero', 400);
  }

  const cart = getOrCreateUserCart(userId);

  if (num <= 0) {
    cart.delete(prodId);
    return getCartSummary(userId);
  }

  const prod = await prisma.productos.findFirst({
    where: {
      Prod_priky: prodId,
      Prod_estad: 'EST-ACT'
    }
  });

  if (!prod) {
    throw new HttpError('Producto no encontrado o no disponible', 404);
  }

  if (num > prod.Prod_stcka) {
    throw new HttpError(`Stock insuficiente para: ${prod.Prod_names}`, 409);
  }

  cart.set(prodId, num);
  return getCartSummary(userId);
}

export async function removeItem(
  userId: string,
  productoId: string
): Promise<CartSummary> {
  const cart = carts.get(userId);
  if (cart) {
    cart.delete(String(productoId || '').trim());
  }
  return getCartSummary(userId);
}

export function clearCart(userId: string): void {
  carts.delete(userId);
}
