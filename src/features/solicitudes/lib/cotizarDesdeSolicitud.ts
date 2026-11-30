import type { Rol } from '@/api/contratos'
import type { ItemIdentificacion, SolicitudInternaResponse } from '@/api/contratos/solicitudes'
import { calcularSubtotal } from '@/lib/formatters/codigoCotizacion'
import { convertirMoneda } from '@/lib/convertirMoneda'
import { precioDesdeCosto, reglaProducto, type EscalaMargenes } from '@/lib/margenes'
import type { CotizacionDetalleFormData, CrearCotizacionFormData } from '@/lib/validators/cotizacion.schema'
import type { Moneda } from '@/types/cotizacion.types'
import { ESTADOS_ABIERTOS, puedeActuar } from './reglasSolicitud'

/** Quien trabaja la solicitud (Asistente Logístico o Jefe) puede cotizarla si sigue abierta y aún no tiene cotización. */
export function puedeCotizar(rol: Rol | null, solicitud: SolicitudInternaResponse): boolean {
  const abierta = (ESTADOS_ABIERTOS as readonly string[]).includes(solicitud.estado)
  return puedeActuar(rol) && abierta && solicitud.idCotizacion == null
}

export function rutaCotizarDesde(idSolicitud: number): string {
  return `/cotizaciones/nueva?solicitud=${idSolicitud}`
}

function nombreDe(item: ItemIdentificacion): string {
  if (item.idProducto != null || item.idServicio != null) return item.descripcion
  return [item.descripcion, item.marcaTexto, item.numeroParte].filter((p) => p && String(p).trim()).join(' · ')
}

/** costoPuestoLima llega en soles. Si la cotización es USD, se convierte. */
function costoEnMoneda(item: ItemIdentificacion, moneda: string, tipoCambio: number | null): number | null {
  const puesto = Number(item.costoPuestoLima)
  if (!(puesto > 0)) return null
  return convertirMoneda(puesto, 'PEN', moneda, tipoCambio)
}

export function lineaDesdeItemSolicitud(
  item: ItemIdentificacion,
  escala: EscalaMargenes | undefined,
  moneda: string,
  tipoCambio: number | null,
): CotizacionDetalleFormData {
  const costoUnitario = costoEnMoneda(item, moneda, tipoCambio) ?? undefined
  const regla = costoUnitario != null ? reglaProducto(escala, costoUnitario) : null
  const margenPorcentaje = regla?.sugerido
  const precioUnitario = costoUnitario != null && margenPorcentaje != null
    ? precioDesdeCosto(costoUnitario, margenPorcentaje)
    : undefined
  const cantidad = Number(item.cantidad) > 0 ? Number(item.cantidad) : 1
  const enCatalogo = item.idProducto != null || item.idServicio != null
  return {
    producto: nombreDe(item),
    idProducto: item.idProducto ?? undefined,
    idServicio: item.idServicio ?? undefined,
    idUnidadMedida: item.idUnidadMedida ?? undefined,
    tipoItem: item.idServicio != null ? 'servicio' : 'producto',
    cantidad,
    costoUnitario,
    ...(margenPorcentaje != null ? { margenPorcentaje, margenMinimo: regla?.minimo } : {}),
    precioUnitario: precioUnitario ?? (undefined as unknown as number),
    subtotal: calcularSubtotal(cantidad, precioUnitario ?? 0),
    origen: item.origen ?? undefined,
    idSourcing: item.idSourcing ?? undefined,
    ...(!enCatalogo ? { descripcion: nombreDe(item) } : {}),
  }
}

/**
 * Valores con los que arranca «Nueva cotización». Entran todos los ítems:
 * los del catálogo con idProducto y los demás como línea descriptiva.
 * Si hay costo puesto en Lima, se precarga costo, margen y precio.
 */
export function valoresDesdeSolicitud(
  solicitud: SolicitudInternaResponse,
  items: ItemIdentificacion[],
  opts?: { escala?: EscalaMargenes; moneda?: Moneda; tipoCambio?: number | null },
): { valores: CrearCotizacionFormData; pendientes: ItemIdentificacion[]; sinCosto: string[] } {
  const moneda = opts?.moneda ?? 'PEN'
  const tipoCambio = opts?.tipoCambio ?? null
  const detalles = items.map((item) => lineaDesdeItemSolicitud(item, opts?.escala, moneda, tipoCambio))
  const pendientes = items.filter((i) => i.idProducto == null && i.idServicio == null)
  const sinCosto = items.filter((item) => !(Number(item.costoPuestoLima) > 0)).map((item) => nombreDe(item))
  return {
    valores: {
      clienteId: solicitud.idCliente ?? (undefined as unknown as number),
      condicionPago: undefined as unknown as CrearCotizacionFormData['condicionPago'],
      moneda: opts?.moneda,
      observaciones: `Solicitud ${solicitud.codigoSolicitud}`,
      idSolicitud: solicitud.idSolicitud,
      detalles,
    } as CrearCotizacionFormData,
    pendientes,
    sinCosto,
  }
}
