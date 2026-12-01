import type { CuentaPortalResponse } from "@/api/contratos/ingresoGoogle"
import type { CotizacionPortal } from "@/api/portalCotizacionesApi"
import { esClientePersonaNatural } from "@/features/cotizaciones/lib/documentoCliente"
import { estaAceptada } from "./cotizacionPortal"

/** Empresa con RUC: puede subir su OC. DNI y otros documentos de persona natural no. */
export function puedeSubirOcEnPortal(cuenta?: Pick<CuentaPortalResponse, "tipoDocumento"> | null): boolean {
  return !esClientePersonaNatural({ tipoDocumento: cuenta?.tipoDocumento })
}

/** Ya aceptó y todavía no registró su OC: el portal le deja adjuntarla. */
export function puedeAdjuntarOcTrasAceptar(
  cotizacion: Pick<CotizacionPortal, "codigoEstado" | "numeroOcCliente"> & Partial<Pick<CotizacionPortal, "estado">>,
  cuenta?: Pick<CuentaPortalResponse, "tipoDocumento"> | null,
): boolean {
  if (!puedeSubirOcEnPortal(cuenta)) return false
  if (cotizacion.numeroOcCliente?.trim()) return false
  return estaAceptada({ estado: cotizacion.estado ?? "", codigoEstado: cotizacion.codigoEstado })
}
