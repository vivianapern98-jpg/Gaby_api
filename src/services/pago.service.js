const prisma = require('../config/prisma');
const { obtenerMapaTasasActuales } = require('../services/catalogo.service');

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

async function getActivePaymentAccounts() {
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

async function registerPayment({ userId, ventaId, apartadoId, monedaPago, metodoPagoId, cuentaCobroId, referenciaPago, tipoPago, estadoInicial }) {
  const moneda = String(monedaPago || 'USD').toUpperCase();
  const metodo = String(metodoPagoId || '').trim();
  const cuenta = cuentaCobroId ? String(cuentaCobroId).trim() : null;
  const referencia = String(referenciaPago || '').trim();
  const estado = estadoInicial || 'EST-ACT';

  if (!MONEDAS_VALIDAS.includes(moneda)) {
    const err = new Error('Moneda inválida. Usa USD, VES o COP');
    err.status = 400;
    throw err;
  }

  if (!metodo || !referencia) {
    const err = new Error('metodoPagoId y referenciaPago son obligatorios');
    err.status = 400;
    throw err;
  }

  // Exclusividad: o es ventaId o es apartadoId, nunca ambos ni ninguno
  if ((!ventaId && !apartadoId) || (ventaId && apartadoId)) {
    const err = new Error('Debes indicar únicamente ventaId o apartadoId');
    err.status = 400;
    throw err;
  }

  const mapaTasas = await obtenerMapaTasasActuales();
  const tasaObj = obtenerTasaObjeto(moneda, mapaTasas);
  if (!tasaObj || !tasaObj.id) {
    const err = new Error(`No hay tasa registrada en tasas_cambio para ${moneda}`);
    err.status = 409;
    throw err;
  }

  let montoBaseUsd = 0;
  let tipoFinal = tipoPago;

  if (ventaId) {
    const venta = await prisma.ventas.findFirst({
      where: { Vnt_prikey: ventaId, Vnt_fk_usu: userId }
    });
    if (!venta) {
      const err = new Error('Venta no encontrada para este usuario');
      err.status = 404;
      throw err;
    }
    montoBaseUsd = Number(venta.Vnt_montot);
    tipoFinal = tipoFinal || 'TOTAL';
  } else {
    const apartado = await prisma.apartados.findFirst({
      where: { Aptd_priky: apartadoId, Aptd_fkusu: userId }
    });
    if (!apartado) {
      const err = new Error('Apartado no encontrado para este usuario');
      err.status = 404;
      throw err;
    }
    // Si es el primer abono cobra el 40%; si ya está abonando el resto, el saldo pendiente
    tipoFinal = tipoFinal || 'ABONO_40';
    montoBaseUsd = tipoFinal === 'SALDO_60'
      ? Number(apartado.Aptd_SalPn)
      : Number(apartado.Aptd_AbnIn);
  }

  const montoEnMonedaPago = formatearMonto(montoBaseUsd, moneda, tasaObj.valor);
  const pagoId = `PAG-${String(Date.now()).slice(-8)}`;

  const pago = await prisma.pagos.create({
    data: {
      Pag_prikey: pagoId,
      Pag_fk_vnt: ventaId || null,
      Pag_fkaptd: apartadoId || null,
      Pag_fk_mtd: metodo,
      PagfkCntCo: cuenta,
      Pg_fk_tasa: tasaObj.id,
      Pag_estado: estado,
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

module.exports = {
  getActivePaymentAccounts,
  registerPayment
};
