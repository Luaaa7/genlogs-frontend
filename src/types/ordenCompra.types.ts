import type { PageResponse } from './common.types'
export const EstadoOrdenCompra = { RECIBIDA: 'RECIBIDA', EN_ATENCION: 'EN_ATENCION', ATENDIDA: 'ATENDIDA', ANULADA: 'ANULADA' } as const
export type EstadoOrdenCompra = (typeof EstadoOrdenCompra)[keyof typeof EstadoOrdenCompra]
export interface OrdenCompra {
  idOrdenCompra: number
  id?: number
  idCotizacion: number
  idEstadoOrdenCompra: number
  idCondicionPago: number
  numeroOrdenCompra: string
  numero?: string
  fechaEmisionCliente?: string | null
  /** N.º de OC de la minera. Vacío si la lectura del PDF falló. */
  numeroOcCliente?: string | null
  /** Monto leído del PDF. Vacío si la lectura falló. */
  montoOcCliente?: number | null
  /** True si el backend leyó el PDF. */
  ocLeidaAuto?: boolean | null
  /** Id de quien confirmó la OC, o null si todavía no. */
  ocConfirmadaPor?: number | null
  /** True si la OC del cliente ya está confirmada. */
  ocConfirmada?: boolean | null
  /** v3.4: confirmada sin OC del cliente (respaldo: la aceptación de la cotización). */
  sinOcCliente?: boolean | null
  fechaRecepcion: string
  fechaEmision?: string
  urlArchivo?: string | null
  observaciones?: string | null
  estadoCodigo?: EstadoOrdenCompra
  codigoCotizacion?: string
  cliente?: string
  clienteNombre?: string
  clienteId?: number
  moneda?: string
  total: number
  estado?: string
  /** Al pasar a ATENDIDA: comprobante que se emitió solo (F001-00000008). */
  comprobanteEmitido?: string | null
  /** Al pasar a ATENDIDA: por qué no se pudo emitir solo. */
  avisoComprobante?: string | null
}
export interface OrdenCompraInput { idCotizacion: number; idEstadoOrdenCompra?: number; idCondicionPago: number; numeroOrdenCompra: string; fechaEmisionCliente?: string; fechaRecepcion?: string; urlArchivo?: string; observaciones?: string }
export interface OrdenCompraFiltros { estadoCodigo?: EstadoOrdenCompra; idCotizacion?: number; page?: number; size?: number }
/**
 * Cuerpo de PATCH /ordenes-compra/{id}/confirmar-oc. v3.4: con sinOcCliente el cliente no emite OC
 * (con DNI viene marcado) y no se mandan número, fecha ni monto: el respaldo es la aceptación de la cotización.
 */
export type ConfirmarOcCliente =
  | { sinOcCliente?: false; numeroOcCliente: string; fechaEmisionCliente: string; montoOcCliente: number }
  | { sinOcCliente: true }
export interface SeguimientoOrdenCompra {
  idSeguimiento: number
  /** ORDEN_CREADA, CAMBIO_ESTADO, ARCHIVO_OC u OC_CLIENTE. */
  tipoEvento: string
  estadoAnterior?: string | null
  estadoNuevo: string
  usuario?: string | null
  fechaEvento: string
  comentario?: string | null
}
export type OrdenesCompraPage = PageResponse<OrdenCompra>