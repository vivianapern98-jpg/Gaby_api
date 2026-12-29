import { prisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import type {
  MapaTasas,
  PreciosConvertidos,
  TasaInfo
} from '../utils/currency.js';

export interface FiltrosProductos {
  categoria?: string;
  buscar?: string;
  destacado?: string;
  moneda?: string;
}

export interface ProductoPublico {
  id: string;
  categoria_id: string;
  categoria_nombre: string | null;
  estado?: string;
  nombre: string;
  descripcion: string | null;
  moneda_referencia: 'USD';
  moneda_activa: string;
  precio_usd: number;
  precios: PreciosConvertidos;
  stock_disponible: number;
  disponible: boolean;
  destacado: boolean;
  fotos: string[];
  imagenPrincipal: string | null;
}

function detectarCodigoMoneda(nombre: string, id: string): string {
  const texto = `${nombre || ''} ${id || ''}`.toUpperCase();
  if (texto.includes('USD') || texto.includes('DOLAR') || texto.includes('DÓLAR')) {
    return 'USD';
  }
  if (
    texto.includes('VES') ||
    texto.includes('BOLIVAR') ||
    texto.includes('BOLÍVAR') ||
    texto.includes('BS')
  ) {
    return 'VES';
  }
  if (texto.includes('COP') || texto.includes('PESO')) {
    return 'COP';
  }
  return id || 'DESC';
}

function armarMapaTasas(
  registros: Array<{
    Tasa_priky: string;
    Tasa_mndfk: string;
    Tasa_valor: Prisma.Decimal;
    Tasa_fecha: Date;
    monedas: { Mnd_nombre: string } | null;
  }>
): MapaTasas {
  const mapa: MapaTasas = {};

  for (const reg of registros) {
    const codigo = detectarCodigoMoneda(
      reg.monedas ? reg.monedas.Mnd_nombre : '',
      reg.Tasa_mndfk
    );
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

export function calcularPrecios(
  precioUsd: number | Prisma.Decimal,
  mapaTasas: MapaTasas
): PreciosConvertidos {
  const base = Number(precioUsd);
  const tasaVes = mapaTasas.VES ? Number(mapaTasas.VES.valor) : null;
  const tasaCop = mapaTasas.COP ? Number(mapaTasas.COP.valor) : null;

  return {
    usd: Number(base.toFixed(2)),
    ves: tasaVes !== null ? Number((base * tasaVes).toFixed(2)) : null,
    cop: tasaCop !== null ? Math.round(base * tasaCop) : null
  };
}

export async function obtenerMapaTasasActuales(): Promise<MapaTasas> {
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

export async function getCategories(): Promise<Array<{ id: string; nombre: string }>> {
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

export async function getLatestRates(): Promise<TasaInfo[]> {
  const mapa = await obtenerMapaTasasActuales();
  return Object.values(mapa);
}

export async function getPublicProducts(
  filtros: FiltrosProductos = {}
): Promise<ProductoPublico[]> {
  const where: Prisma.productosWhereInput = {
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
      orderBy: [{ Prod_desta: 'desc' }, { Prod_names: 'asc' }]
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

export async function getProductById(
  id: string,
  moneda = 'USD'
): Promise<ProductoPublico | null> {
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
