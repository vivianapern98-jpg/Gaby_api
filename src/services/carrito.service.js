const prisma = require('../config/prisma');
const { obtenerMapaTasasActuales, calcularPrecios } = require('../services/catalogo.service');
const cartService = require('../services/carrito.service');

const PORCENTAJE_INICIAL = 40;

async function createLayawayFromCart(userId, payload = {}) {
  const estadoInicial = payload.estadoInicial || 'EST-ACT';

  const carrito = await cartService.getCartSummary(userId);
  if (!carrito.items || carrito.items.length === 0) {
    const err = new Error('El carrito está vacío');
    err.status = 400;
    throw err;
  }

  const mapaTasas = await obtenerMapaTasasActuales();
  const totalUsd = Number(carrito.totales.usd);
  const abonoInicialUsd = Number(((totalUsd * PORCENTAJE_INICIAL) / 100).toFixed(2));
  const saldoPendienteUsd = Number((totalUsd - abonoInicialUsd).toFixed(2));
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

    return {
      tipo: 'APARTADO',
      codigo: apartadoId,
      estado: estadoInicial,
      totales: calcularPrecios(totalUsd, mapaTasas),
      porcentaje_inicial: PORCENTAJE_INICIAL,
      abono_inicial_usd: abonoInicialUsd,
      saldo_restante_usd: saldoPendienteUsd,
      siguiente_paso: 'POST /api/payments con { apartadoId, tipoPago: "ABONO_40", monedaPago, metodoPagoId, cuentaCobroId, referenciaPago }'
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
        include: { productos: { select: { Prod_names: true } } }
      },
      pagos: true
    },
    orderBy: { Aptd_fchap: 'desc' }
  });
}

async function getMyLayawayById(userId, apartadoId) {
  return prisma.apartados.findFirst({
    where: { Aptd_priky: apartadoId, Aptd_fkusu: userId },
    include: {
      detalle_apartado: {
        include: { productos: { select: { Prod_names: true } } }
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
