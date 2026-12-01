export const MENSAJE_DECISION_MIN = 10
export const MENSAJE_DECISION_MAX = 300

export const MOTIVOS_CAMBIOS = ["PRECIO", "PLAZO", "CANTIDAD", "OTRO"] as const
export type MotivoCambios = (typeof MOTIVOS_CAMBIOS)[number]

export const MOTIVOS_RECHAZO = ["PRECIO", "OTRO_PROVEEDOR", "YA_NO_NECESITO", "OTRO"] as const
export type MotivoRechazo = (typeof MOTIVOS_RECHAZO)[number]

export const ETIQUETA_CAMBIOS: Record<MotivoCambios, string> = {
  PRECIO: "Mejorar el precio",
  PLAZO: "Otro plazo de entrega",
  CANTIDAD: "Cambiar cantidades",
  OTRO: "Otro",
}

export const ETIQUETA_RECHAZO: Record<MotivoRechazo, string> = {
  PRECIO: "El precio no nos alcanza",
  OTRO_PROVEEDOR: "Elegimos otro proveedor",
  YA_NO_NECESITO: "Ya no lo necesitamos",
  OTRO: "Otro",
}

/** Recomendación que el cliente puede editar antes de enviarla. */
export const RECOMENDACION_CAMBIOS: Record<MotivoCambios, string> = {
  PRECIO: "El precio no se ajusta a nuestro presupuesto. ¿Pueden mejorar la oferta?",
  PLAZO: "Necesitamos otro plazo de entrega. ¿Pueden cotizar con una fecha más cercana?",
  CANTIDAD: "Queremos ajustar las cantidades. ¿Pueden armar una nueva propuesta?",
  OTRO: "Necesitamos cambios en esta cotización. Les detallo lo que hace falta.",
}

export const RECOMENDACION_RECHAZO: Record<MotivoRechazo, string> = {
  PRECIO: "El precio supera nuestro presupuesto y no podemos aceptar esta cotización.",
  OTRO_PROVEEDOR: "Elegimos otra propuesta y no vamos a continuar con esta cotización.",
  YA_NO_NECESITO: "Por ahora ya no necesitamos estos repuestos y no aceptamos la cotización.",
  OTRO: "No podemos aceptar esta cotización. Les cuento el motivo.",
}

export const OPCIONES_CAMBIOS = MOTIVOS_CAMBIOS.map((codigo) => ({ codigo, etiqueta: ETIQUETA_CAMBIOS[codigo] }))
export const OPCIONES_RECHAZO = MOTIVOS_RECHAZO.map((codigo) => ({ codigo, etiqueta: ETIQUETA_RECHAZO[codigo] }))

export function mensajeDecisionValido(texto: string): boolean {
  const n = texto.trim().length
  return n >= MENSAJE_DECISION_MIN && n <= MENSAJE_DECISION_MAX
}

export function esMotivoCambios(valor: string): valor is MotivoCambios {
  return (MOTIVOS_CAMBIOS as readonly string[]).includes(valor)
}

export function esMotivoRechazo(valor: string): valor is MotivoRechazo {
  return (MOTIVOS_RECHAZO as readonly string[]).includes(valor)
}
