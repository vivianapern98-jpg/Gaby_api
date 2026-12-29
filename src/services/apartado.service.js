const prisma = require('../config/prisma');
const { obtenerMapaTasasActuales, calcularPrecios } = require('../services/catalogo.service');
const cartService = require('../services/carrito.service');

const MONEDAS_VALIDAS = ['USD', 'VES', 'COP'];
const PORCENTAJE_INICIAL = 40;

function obtenerTasaObjeto(moneda, mapaTasas) {
  if (moneda === 'USD') {
    return mapaTasas.USD || { id: null, valor: 1 };
  }
  return mapaTasas[moneda] || null;
}

function formatearMonto(montoUsd, moneda, tasaValor) {
  const convertido = Number(montoUsd) * Number(tasaValor);
  if (moneda === 'COP') return Math.round(convertido);
  return Number(convertido.toFixed(2));
}

async function createLayawayFromCart(userId, payload) {
  const monedaPago = String(payload.monedaPago || 'USD').toUpperCase();
  const metodoPagoId = String(payload.metodoPagoId || '').trim();
  const cuentaCobroId = payload.cuentaCobroId ? String(payload.cuentaCobroId).trim() : null;
  const referenciaPago = String(payload.referenciaPago || '').trim();
  const estadoInicial = payload.estadoInicial || 'EST-ACT';

  if (!MONEDAS_VALIDAS.includes(monedaPago)) {
    const err = new Error('Moneda inválida. Usa USD, VES o COP');
    err.status = 400;
    throw err;
  }

  if (!metodoPagoId || !referenciaPago) {
    const err = new Error('metodoPagoId y referenciaPago son obligatorios');
    err.status = 400;
    throw err;
  }

  const carrito = await cartService.getCartSummary(userId);
  if (!carrito.items || carrito.items.length === 0) {
    const err = new Error('El carrito está vacío');
    err.status = 400;
    throw err;
  }

  const mapaTasas = await obtenerMapaTasasActuales();
  const tasaObj = obtenerTasaObjeto(monedaPago, mapaTasas);
  if (!tasaObj || !tasaObj.id) {
    const err = new Error(`No hay tasa registrada en tasas_cambio para ${monedaPago}`);
    err.status = 409;
    throw err;
  }

  const totalUsd = Number(carrito.totales.usd);
  const abonoInicialUsd = Number(((totalUsd * PORCENTAJE_INICIAL) / 100).toFixed(2));
  const saldoPendienteUsd = Number((totalUsd - abonoInicialUsd).toFixed(2));
  const montoEnMonedaPago = formatearMonto(abonoInicialUsd, monedaPago, tasaObj.valor);
  const sufijo = String(Date.now()).slice(-8);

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
        const err = new Error(`Stock insuficiente o producto no disponible: ${item.nombre}`);
        err.status = 409;
        throw err;
      }
    }

    const apartadoId = `APT-${sufijo}`;
    await tx.apartados.create({
      data: {
        Aptd_priky: apartadoId,
        Aptd_fkusu: userId,
        Aptd_fkstt: estadoInicial,
        Aptd_Mttal: totalUsd,
        Aptd_PorIn: PORCENTAJE_INICIAL,
        Aptd_AbnIn: abonoInicialUsd,
        Aptd_SalPn: saldoPendienteUsd
      }
    });

    for (let i = 0; i < carrito.items.length; i++) {
      const item = carrito.items[i];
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
        Pg_fk_tasa: tasaObj.id,
        Pag_estado: estadoInicial,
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
      tasa_id: tasaObj.id,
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

async function getMyLayaways(userId) {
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

async function getMyLayawayById(userId, apartadoId) {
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

module.exports = {
  createLayawayFromCart,
  getMyLayaways,
  getMyLayawayById
};
