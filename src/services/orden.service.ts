import { prisma } from '../config/prisma.js';
import {
  esMonedaValida,
  formatearMonto,
  generarSufijo,
  obtenerTasaObjeto
} from '../utils/currency.js';
import { HttpError } from '../utils/errors.js';
import * as cartService from './carrito.service.js';
import { calcularPrecios, obtenerMapaTasasActuales } from './catalogo.service.js';

export interface CreateOrderPayload {
  monedaPago?: string;
  metodoPagoId?: string;
  cuentaCobroId?: string | null;
  referenciaPago?: string;
}

const ESTADO_INICIAL = 'EST-ACT';

export async function createOrderFromCart(
  userId: string,
  payload: CreateOrderPayload
) {
  const monedaPago = String(payload.monedaPago || 'USD').toUpperCase();
  const metodoPagoId = String(payload.metodoPagoId || '').trim();
  const cuentaCobroId = payload.cuentaCobroId
    ? String(payload.cuentaCobroId).trim()
    : null;
  const referenciaPago = String(payload.referenciaPago || '').trim();

  if (!esMonedaValida(monedaPago)) {
    throw new HttpError('Moneda inválida. Usa USD, VES o COP', 400);
  }

  if (!metodoPagoId || !referenciaPago) {
    throw new HttpError('metodoPagoId y referenciaPago son obligatorios', 400);
  }

  const carrito = await cartService.getCartSummary(userId);
  if (carrito.items.length === 0) {
    throw new HttpError('El carrito está vacío', 400);
  }

  const mapaTasas = await obtenerMapaTasasActuales();
  const tasaObj = obtenerTasaObjeto(monedaPago, mapaTasas);
  if (!tasaObj || !tasaObj.id) {
    throw new HttpError(
      `No hay tasa registrada en tasas_cambio para ${monedaPago}`,
      409
    );
  }

  const tasaId = tasaObj.id;
  const totalUsd = Number(carrito.totales.usd);
  const montoEnMonedaPago = formatearMonto(totalUsd, monedaPago, tasaObj.valor);
  const sufijo = generarSufijo();

  const resultado = await prisma.$transaction(async (tx) => {
    for (const item of carrito.items) {
      const actualizado = await tx.productos.updateMany({
        where: {
          Prod_priky: item.producto_id,
          Prod_estad: 'EST-ACT',
          Prod_stcka: { gte: item.cantidad }
        },
        data: {
          Prod_stcka: { decrement: item.cantidad }
        }
      });

      if (actualizado.count === 0) {
        throw new HttpError(
          `Stock insuficiente o producto no disponible: ${item.nombre}`,
          409
        );
      }
    }

    const ventaId = `VNT-${sufijo}`;
    await tx.ventas.create({
      data: {
        Vnt_prikey: ventaId,
        Vnt_fk_usu: userId,
        Vnt_estado: ESTADO_INICIAL,
        Vnt_TipoCn: 'WEB',
        Vnt_montot: totalUsd
      }
    });

    for (let i = 0; i < carrito.items.length; i++) {
      const item = carrito.items[i]!;
      await tx.detalle_venta.create({
        data: {
          Dv_prikey: `DV-${sufijo}-${i + 1}`,
          Dv_fk_vnta: ventaId,
          Dv_fk_prod: item.producto_id,
          Dv_cantida: item.cantidad,
          Dv_precioU: item.precio_unitario.usd,
          Dv_sbtotal: item.subtotal.usd
        }
      });
    }

    const pagoId = `PAG-${sufijo}`;
    await tx.pagos.create({
      data: {
        Pag_prikey: pagoId,
        Pag_fk_vnt: ventaId,
        Pag_fkaptd: null,
        Pag_fk_mtd: metodoPagoId,
        PagfkCntCo: cuentaCobroId,
        Pg_fk_tasa: tasaId,
        Pag_estado: ESTADO_INICIAL,
        Pag_Tpopag: 'TOTAL',
        Pag_RefPgo: referenciaPago,
        Pg_ttlmond: montoEnMonedaPago,
        Pag_VerifA: false
      }
    });

    return {
      tipo: 'VENTA',
      codigo: ventaId,
      pago_id: pagoId,
      moneda_pago: monedaPago,
      tasa_id: tasaId,
      tasa_valor: Number(tasaObj.valor),
      totales: calcularPrecios(totalUsd, mapaTasas),
      monto_reportado: montoEnMonedaPago,
      saldo_restante_usd: 0,
      verificado_admin: false
    };
  });

  cartService.clearCart(userId);
  return resultado;
}

export async function getMyOrders(userId: string) {
  return prisma.ventas.findMany({
    where: { Vnt_fk_usu: userId },
    include: {
      detalle_venta: {
        include: {
          productos: { select: { Prod_names: true } }
        }
      },
      pagos: true
    },
    orderBy: { Vnt_fechas: 'desc' }
  });
}

export async function getMyOrderById(userId: string, ventaId: string) {
  return prisma.ventas.findFirst({
    where: {
      Vnt_prikey: ventaId,
      Vnt_fk_usu: userId
    },
    include: {
      detalle_venta: {
        include: {
          productos: { select: { Prod_names: true } }
        }
      },
      pagos: true
    }
  });
}
