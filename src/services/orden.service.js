const prisma = require('../config/prisma');
const { obtenerMapaTasasActuales, calcularPrecios } = require('../services/catalogo.service');
const cartService = require('../services/carrito.service');

const MONEDAS_VALIDAS = ['USD', 'VES', 'COP'];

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

async function createOrderFromCart(userId, payload) {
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
  const montoEnMonedaPago = formatearMonto(totalUsd, monedaPago, tasaObj.valor);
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

    const ventaId = `VNT-${sufijo}`;
    await tx.ventas.create({
      data: {
        Vnt_prikey: ventaId,
        Vnt_fk_usu: userId,
        Vnt_estado: estadoInicial,
        Vnt_TipoCn: 'WEB',
        Vnt_montot: totalUsd
      }
    });

    for (let i = 0; i < carrito.items.length; i++) {
      const item = carrito.items[i];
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
        Pg_fk_tasa: tasaObj.id,
        Pag_estado: estadoInicial,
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
      tasa_id: tasaObj.id,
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

async function getMyOrders(userId) {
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

async function getMyOrderById(userId, ventaId) {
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

module.exports = {
  createOrderFromCart,
  getMyOrders,
  getMyOrderById
};
