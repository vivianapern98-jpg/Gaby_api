const prisma = require('../config/prisma');

function detectarCodigoMoneda(nombre, id) {
  const texto = `${nombre || ''} ${id || ''}`.toUpperCase();
  if (texto.includes('USD') || texto.includes('DOLAR') || texto.includes('DÓLAR')) {
    return 'USD';
  }
  if (texto.includes('VES') || texto.includes('BOLIVAR') || texto.includes('BOLÍVAR') || texto.includes('BS')) {
    return 'VES';
  }
  if (texto.includes('COP') || texto.includes('PESO')) {
    return 'COP';
  }
  return id || 'DESC';
}

function armarMapaTasas(registros) {
  const mapa = {};

  for (const reg of registros) {
    const codigo = detectarCodigoMoneda(reg.monedas ? reg.monedas.Mnd_nombre : '', reg.Tasa_mndfk);
    if (!mapa[codigo]) {
      mapa[codigo] = {
        id: reg.Tasa_priky,
        moneda_id: reg.Tasa_mndfk,
        moneda: reg.monedas ? reg.monedas.Mnd_nombre : codigo,
        valor: Number(reg.Tasa_valor),
        fecha: reg.Tasa_fecha
      };
    }
  }

  return mapa;
}

function calcularPrecios(precioUsd, mapaTasas) {
  const base = Number(precioUsd);
  const tasaVes = mapaTasas.VES ? Number(mapaTasas.VES.valor) : null;
  const tasaCop = mapaTasas.COP ? Number(mapaTasas.COP.valor) : null;

  return {
    usd: Number(base.toFixed(2)),
    ves: tasaVes !== null ? Number((base * tasaVes).toFixed(2)) : null,
    cop: tasaCop !== null ? Math.round(base * tasaCop) : null
  };
}

async function obtenerMapaTasasActuales() {
  const registros = await prisma.tasas_cambio.findMany({
    include: {
      monedas: {
        select: { Mnd_nombre: true }
      }
    },
    orderBy: {
      Tasa_fecha: 'desc'
    }
  });

  return armarMapaTasas(registros);
}

async function getCategories() {
  const rows = await prisma.tipos_productos.findMany({
    select: {
      TProd_prik: true,
      TProd_name: true
    },
    orderBy: {
      TProd_name: 'asc'
    }
  });

  return rows.map((r) => ({
    id: r.TProd_prik,
    nombre: r.TProd_name
  }));
}

async function getLatestRates() {
  const mapa = await obtenerMapaTasasActuales();
  return Object.values(mapa);
}

async function getPublicProducts(filtros = {}) {
  const where = {
    Prod_estad: 'EST-ACT'
  };

  if (filtros.categoria) {
    where.Prod_fk_tp = filtros.categoria;
  }

  if (filtros.destacado === 'true') {
    where.Prod_desta = true;
  }

  if (filtros.buscar && filtros.buscar.trim() !== '') {
    const termino = filtros.buscar.trim();
    where.OR = [
      { Prod_names: { contains: termino, mode: 'insensitive' } },
      { Prod_descr: { contains: termino, mode: 'insensitive' } }
    ];
  }

  const [productos, mapaTasas] = await Promise.all([
    prisma.productos.findMany({
      where,
      include: {
        tipos_productos: {
          select: { TProd_name: true }
        }
      },
      orderBy: [
        { Prod_desta: 'desc' },
        { Prod_names: 'asc' }
      ]
    }),
    obtenerMapaTasasActuales()
  ]);

  const monedaActiva = (filtros.moneda || 'USD').toUpperCase();

  return productos.map((prod) => {
    const precios = calcularPrecios(prod.Prod_venta, mapaTasas);
    return {
      id: prod.Prod_priky,
      categoria_id: prod.Prod_fk_tp,
      categoria_nombre: prod.tipos_productos ? prod.tipos_productos.TProd_name : null,
      nombre: prod.Prod_names,
      descripcion: prod.Prod_descr,
      moneda_referencia: 'USD',
      moneda_activa: monedaActiva,
      precio_usd: precios.usd,
      precios,
      stock_disponible: prod.Prod_stcka,
      disponible: prod.Prod_stcka > 0,
      destacado: prod.Prod_desta,
      fotos: [],
      imagenPrincipal: null
    };
  });
}

async function getProductById(id, moneda = 'USD') {
  const [prod, mapaTasas] = await Promise.all([
    prisma.productos.findFirst({
      where: {
        Prod_priky: id,
        Prod_estad: 'EST-ACT'
      },
      include: {
        tipos_productos: {
          select: { TProd_name: true }
        }
      }
    }),
    obtenerMapaTasasActuales()
  ]);

  if (!prod) {
    return null;
  }

  const precios = calcularPrecios(prod.Prod_venta, mapaTasas);

  return {
    id: prod.Prod_priky,
    categoria_id: prod.Prod_fk_tp,
    categoria_nombre: prod.tipos_productos ? prod.tipos_productos.TProd_name : null,
    estado: prod.Prod_estad,
    nombre: prod.Prod_names,
    descripcion: prod.Prod_descr,
    moneda_referencia: 'USD',
    moneda_activa: String(moneda || 'USD').toUpperCase(),
    precio_usd: precios.usd,
    precios,
    stock_disponible: prod.Prod_stcka,
    disponible: prod.Prod_stcka > 0,
    destacado: prod.Prod_desta,
    fotos: [],
    imagenPrincipal: null
  };
}

module.exports = {
  getCategories,
  getLatestRates,
  getPublicProducts,
  getProductById,
  obtenerMapaTasasActuales,
  calcularPrecios
};
