import { normalizarMoneda } from '@/lib/formatters/currency'

function redondear2(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Convierte un monto entre PEN y USD. Misma regla que AgregarItemModal:
 * sin tipo de cambio y monedas distintas, no convierte y no inventa 1.
 */
export function convertirMoneda(monto: number, desde: string, hacia: string, tc: number | null): number | null {
  if (!(monto > 0)) return null
  const origen = normalizarMoneda(desde)
  const destino = normalizarMoneda(hacia)
  if (origen === destino) return redondear2(monto)
  if (tc == null || !(tc > 0)) return null
  if (origen === 'USD' && destino === 'PEN') return redondear2(monto * tc)
  if (origen === 'PEN' && destino === 'USD') return redondear2(monto / tc)
  return null
}
