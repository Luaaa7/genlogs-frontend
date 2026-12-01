/** Valores de solicitud_cotizacion.estado_solicitud (v3.2 agrega EN_ESPERA_TERCERO). */
export type EstadoPedido = "PENDIENTE" | "EN_REVISION" | "EN_ESPERA_TERCERO" | "COTIZADA" | "RECHAZADA" | "CANCELADA"

export interface ProductoPublico {
  id: number | string
  nombre: string
  descripcion?: string | null
  categoria?: string | null
  unidad?: string | null
  imagenUrl?: string | null
}

export interface CoberturaMinera {
  id: number | string
  nombre: string
  region?: string | null
  descripcion?: string | null
}

export interface Pedido {
  id: number | string
  codigo?: string | null
  fecha: string
  estado: EstadoPedido | string
  asunto?: string | null
  descripcion?: string | null
  total?: number | null
  /** Cotización ya enviada al cliente para este pedido. Mientras la preparamos, no viene. */
  idCotizacion?: number | null
  /** Cuando el pedido está RECHAZADA: texto que escribió el equipo interno. El motivo interno no viaja. */
  mensajeNoCotizable?: string | null
  items?: PedidoItem[]
}

export interface PedidoItem {
  id?: number | string
  descripcion: string
  cantidad: number
  unidad?: string | null
}

export interface RegistroClienteRequest {
  razonSocial: string
  documento: string
  nombreContacto: string
  correo: string
  telefono?: string
  password: string
}

export interface RegistroClienteResponse {
  mensaje?: string
  token?: string
  nombre?: string
  nombreUsuario?: string
}

/** El pedido nuevo usa el contrato del Paso 0: SolicitudRequest en @/api/contratos/solicitudes. */

export interface ListaPedidosResponse {
  content?: Pedido[]
  pedidos?: Pedido[]
  total?: number
}
