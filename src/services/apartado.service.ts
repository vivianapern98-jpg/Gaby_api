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

export interface CreateLayawayPayload {
  monedaPago?: string;
  metodoPagoId?: string;
  cuentaCobroId?: string | null;
  referenciaPago?: string;
}

const PORCENTAJE_INICIAL = 40;
const ESTADO_INICIAL = 'EST-ACT';

export async function createLayawayFromCart(
  userId: string,
  payload: CreateLayawayPayload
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
  const abonoInicialUsd = Number(
    ((totalUsd * PORCENTAJE_INICIAL) / 100).toFixed(2)
  );
  const saldoPendienteUsd = Number((totalUsd - abonoInicialUsd).toFixed(2));
  const montoEnMonedaPago = formatearMonto(
    abonoInicialUsd,
    monedaPago,
    tasaObj.valor
  );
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

    const apartadoId = `APT-${sufijo}`;
    await tx.apartados.create({
      data: {
        Aptd_priky: apartadoId,
        Aptd_fkusu: userId,
        Aptd_fkstt: ESTADO_INICIAL,
        Aptd_Mttal: totalUsd,
        Aptd_PorIn: PORCENTAJE_INICIAL,
        Aptd_AbnIn: abonoInicialUsd,
        Aptd_SalPn: saldoPendienteUsd
      }
    });

    for (let i = 0; i < carrito.items.length; i++) {
      const item = carrito.items[i]!;
      await tx.detalle_apartado.create({
        data: {
          Daptd_prik: `DA-${sufijo}-${i + 1}`,
          Daptd_fkap: apartadoId,
          Daptd_fkpd: item.producto_id,
          Daptd_cntd: item.cantidad,
          DaptdPreca: item.precio_unitario.usd,
          Daptd_Subt: item.subtotal.usd
        }
      });
    }

    const pagoId = `PAG-${sufijo}`;
    await tx.pagos.create({
      data: {
        Pag_prikey: pagoId,
        Pag_fk_vnt: null,
        Pag_fkaptd: apartadoId,
        Pag_fk_mtd: metodoPagoId,
        PagfkCntCo: cuentaCobroId,
        Pg_fk_tasa: tasaId,
        Pag_estado: ESTADO_INICIAL,
        Pag_Tpopag: 'ABONO_40',
        Pag_RefPgo: referenciaPago,
        Pg_ttlmond: montoEnMonedaPago,
        Pag_VerifA: false
      }
    });

    return {
      tipo: 'APARTADO',
      codigo: apartadoId,
      pago_id: pagoId,
      moneda_pago: monedaPago,
      tasa_id: tasaId,
      tasa_valor: Number(tasaObj.valor),
      totales: calcularPrecios(totalUsd, mapaTasas),
      porcentaje_inicial: PORCENTAJE_INICIAL,
      abono_inicial_usd: abonoInicialUsd,
      monto_reportado: montoEnMonedaPago,
      saldo_restante_usd: saldoPendienteUsd,
      verificado_admin: false
    };
  });

  cartService.clearCart(userId);
  return resultado;
}

export async function getMyLayaways(userId: string) {
  return prisma.apartados.findMany({
    where: { Aptd_fkusu: userId },
    include: {
      detalle_apartado: {
        include: {
          productos: { select: { Prod_names: true } }
        }
      },
      pagos: true
    },
    orderBy: { Aptd_fchap: 'desc' }
  });
}

export async function getMyLayawayById(userId: string, apartadoId: string) {
  return prisma.apartados.findFirst({
    where: {
      Aptd_priky: apartadoId,
      Aptd_fkusu: userId
    },
    include: {
      detalle_apartado: {
        include: {
          productos: { select: { Prod_names: true } }
        }
      },
      pagos: true
    }
  });
}
