const PREFIJO = 'DESPACHO_BLOQUEADO_SST:'

/** El backend manda el bloqueo con un código al inicio; aquí se muestra en palabras claras. */
export function textoSst(mensaje: string): string {
  if (!mensaje.startsWith(PREFIJO)) return mensaje
  const resto = mensaje.slice(PREFIJO.length).trim()
  if (!resto) return 'Falta el pase o el SCTR vigente. Lo registra el Supervisor SST.'
  return `${resto.charAt(0).toUpperCase()}${resto.slice(1)}. Lo registra el Supervisor SST.`
}
