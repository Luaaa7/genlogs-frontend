/**
 * Tiendas que el sistema ya no usa. Siguen en el backend, pero no se muestran en
 * Configuracion > Fuentes, en la prueba de 10 pedidos ni en otras pantallas.
 * GENLOGS busca solo en Mercado Libre, eBay y Amazon.
 */
export const FUENTES_OCULTAS: readonly string[] = ['ALIEXPRESS', 'ALIBABA']

export function esFuenteVisible(codigo: string | null | undefined): boolean {
  return !FUENTES_OCULTAS.includes((codigo ?? '').trim().toUpperCase())
}