import { prisma } from '../config/prisma.js';
import {
  esMonedaValida,
  formatearMonto,
  generarSufijo,
  obtenerTasaObjeto
} from '../utils/currency.js';
import { HttpError } from '../utils/errors.js';
import { obtenerMapaTasasActuales } from './catalogo.service.js';

const TIPOS_PAGO_APARTADO = ['ABONO_40', 'SALDO_60'] as const;
const ESTADO_INICIAL = 'EST-ACT';

export interface RegisterPaymentInput {
  userId: string;
  ventaId: string | null;
  apartadoId: string | null;
  monedaPago?: string;
  metodoPagoId?: string;
  cuentaCobroId: string | null;
  referenciaPago?: string;
  tipoPago: string | null;
}

export async function getActivePaymentAccounts() {
  return prisma.cuentas_cobro.findMany({
    where: { CntCo_acti: true },
    include: {
      metodos_pago: {
        select: {
          Mpa_prikey: true,
          Mpa_nombre: true
        }
      }
    },
    orderBy: { CntCo_titl: 'asc' }
  });
}

export async function registerPayment({
  userId,
  ventaId,
  apartadoId,
  monedaPago,
  metodoPagoId,
  cuentaCobroId,
  referenciaPago,
  tipoPago
}: RegisterPaymentInput) {
  const moneda = String(monedaPago || 'USD').toUpperCase();
  const metodo = String(metodoPagoId || '').trim();
  const cuenta = cuentaCobroId ? String(cuentaCobroId).trim() : null;
  const referencia = String(referenciaPago || '').trim();

  if (!esMonedaValida(moneda)) {
    throw new HttpError('Moneda inválida. Usa USD, VES o COP', 400);
  }

  if (!metodo || !referencia) {
    throw new HttpError('metodoPagoId y referenciaPago son obligatorios', 400);
  }

  if ((!ventaId && !apartadoId) || (ventaId && apartadoId)) {
    throw new HttpError('Debes indicar únicamente ventaId o apartadoId', 400);
  }

  const mapaTasas = await obtenerMapaTasasActuales();
  const tasaObj = obtenerTasaObjeto(moneda, mapaTasas);
  if (!tasaObj || !tasaObj.id) {
    throw new HttpError(
      `No hay tasa registrada en tasas_cambio para ${moneda}`,
      409
    );
  }

  let montoBaseUsd = 0;
  let tipoFinal: string;

  if (ventaId) {
    const venta = await prisma.ventas.findFirst({
      where: { Vnt_prikey: ventaId, Vnt_fk_usu: userId }
    });
    if (!venta) {
      throw new HttpError('Venta no encontrada para este usuario', 404);
    }
    if (tipoPago && tipoPago !== 'TOTAL') {
      throw new HttpError('Para ventas, tipoPago debe ser TOTAL', 400);
    }
    montoBaseUsd = Number(venta.Vnt_montot);
    tipoFinal = 'TOTAL';
  } else {
    const apartado = await prisma.apartados.findFirst({
      where: { Aptd_priky: apartadoId!, Aptd_fkusu: userId }
    });
    if (!apartado) {
      throw new HttpError('Apartado no encontrado para este usuario', 404);
    }
    tipoFinal = tipoPago ? String(tipoPago).toUpperCase() : 'ABONO_40';
    if (!(TIPOS_PAGO_APARTADO as readonly string[]).includes(tipoFinal)) {
      throw new HttpError(
        'Para apartados, tipoPago debe ser ABONO_40 o SALDO_60',
        400
      );
    }
    montoBaseUsd =
      tipoFinal === 'SALDO_60'
        ? Number(apartado.Aptd_SalPn)
        : Number(apartado.Aptd_AbnIn);
  }

  const montoEnMonedaPago = formatearMonto(montoBaseUsd, moneda, tasaObj.valor);
  const pagoId = `PAG-${generarSufijo()}`;

  const pago = await prisma.pagos.create({
    data: {
      Pag_prikey: pagoId,
      Pag_fk_vnt: ventaId || null,
      Pag_fkaptd: apartadoId || null,
      Pag_fk_mtd: metodo,
      PagfkCntCo: cuenta,
      Pg_fk_tasa: tasaObj.id,
      Pag_estado: ESTADO_INICIAL,
      Pag_Tpopag: tipoFinal,
      Pag_RefPgo: referencia,
      Pg_ttlmond: montoEnMonedaPago,
      Pag_VerifA: false
    }
  });

  return {
    pago_id: pago.Pag_prikey,
    venta_id: pago.Pag_fk_vnt,
    apartado_id: pago.Pag_fkaptd,
    tipo_pago: pago.Pag_Tpopag,
    moneda_pago: moneda,
    tasa_id: tasaObj.id,
    tasa_valor: Number(tasaObj.valor),
    monto_usd: montoBaseUsd,
    monto_reportado: Number(pago.Pg_ttlmond),
    referencia: pago.Pag_RefPgo,
    verificado_admin: pago.Pag_VerifA
  };
}
