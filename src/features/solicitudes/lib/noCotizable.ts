import { MOTIVOS_NO_COTIZABLE, type MotivoNoCotizable, type Rol } from '@/api/contratos'
import { ESTADOS_ABIERTOS, puedeActuar } from './reglasSolicitud'

export const MENSAJE_CLIENTE_MIN = 10
export const MENSAJE_CLIENTE_MAX = 500

export const ETIQUETA_MOTIVO_NO_COTIZABLE: Record<MotivoNoCotizable, string> = {
  PRODUCTO_NO_ENCONTRADO: 'Producto no encontrado',
  SIN_PROVEEDOR: 'Sin proveedor disponible',
  NO_IMPORTABLE: 'No se puede importar',
  DESCONTINUADO: 'Producto descontinuado',
  CLIENTE_NO_RESPONDE: 'Cliente no responde',
  OTRO: 'Otro',
}

/** Texto sugerido para el cliente. Se puede editar antes de confirmar. */
export const MENSAJE_SUGERIDO_NO_COTIZABLE: Record<MotivoNoCotizable, string> = {
  PRODUCTO_NO_ENCONTRADO: 'No encontramos este repuesto para cotizarlo en este momento.',
  SIN_PROVEEDOR: 'Por ahora no hay un proveedor disponible para este pedido.',
  NO_IMPORTABLE: 'Este producto no se puede importar, por eso no podemos cotizarlo.',
  DESCONTINUADO: 'El fabricante discontinuó este producto y no podemos cotizarlo.',
  CLIENTE_NO_RESPONDE: 'No pudimos completar la cotización porque faltó información de tu parte.',
  OTRO: 'No pudimos cotizar tu solicitud. Si tienes otra referencia, envíanos una nueva solicitud.',
}

export const OPCIONES_MOTIVO_NO_COTIZABLE = MOTIVOS_NO_COTIZABLE.map((codigo) => ({
  codigo,
  etiqueta: ETIQUETA_MOTIVO_NO_COTIZABLE[codigo],
}))

export function solicitudAbierta(estado: string): boolean {
  return (ESTADOS_ABIERTOS as readonly string[]).includes(estado)
}

/** Misma regla que el resto de acciones: quien puede actuar y la solicitud no está cerrada. */
export function puedeMarcarNoCotizable(rol: Rol | null, estado: string): boolean {
  return puedeActuar(rol) && solicitudAbierta(estado)
}

export function mensajeClienteValido(texto: string): boolean {
  const n = texto.trim().length
  return n >= MENSAJE_CLIENTE_MIN && n <= MENSAJE_CLIENTE_MAX
}

export function etiquetaMotivoNoCotizable(codigo: string | null | undefined): string {
  if (!codigo) return '—'
  return ETIQUETA_MOTIVO_NO_COTIZABLE[codigo as MotivoNoCotizable] ?? codigo
}

export function esMotivoNoCotizable(valor: string): valor is MotivoNoCotizable {
  return (MOTIVOS_NO_COTIZABLE as readonly string[]).includes(valor)
}
