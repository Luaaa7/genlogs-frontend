import { axiosClient } from "./axiosClient"

/**
 * Contrato de BE-C (Alelhy, feat/be-c-cotizacion-oc-despacho), solo con sesión de cliente:
 * GET  /portal/cotizaciones            → CotizacionPortal[] (sin líneas)
 * GET  /portal/cotizaciones/:id        → CotizacionPortal (con líneas)
 * POST /portal/cotizaciones/:id/aprobar  { motivo?, numeroOcCliente? } → CotizacionPortal
 * POST /portal/cotizaciones/:id/rechazar { motivo? } → CotizacionPortal
 * POST /portal/cotizaciones/:id/cambios  { motivo } → CotizacionPortal (EN_NEGOCIACION)
 * POST /portal/cotizaciones/:id/oc-cliente  multipart { numeroOcCliente?, archivo? } → CotizacionPortal
 * Nunca trae margen, costo ni proveedor (RNF-34). Si ya no se puede decidir responde 400 con message.
 */
export interface LineaCotizacionPortal {
  descripcion: string
  cantidad: number
  unidad?: string
  precioUnitario: number
  importe: number
}

export interface CotizacionPortal {
  id: number
  codigo: string
  fechaCotizacion?: string
  fechaValidez?: string | null
  /** Nombre del estado para mostrar ("Enviada", "Aprobada"…). */
  estado: string
  /** Opcional: código del estado (ENVIADA, APROBADA…), si el backend lo agrega. */
  codigoEstado?: string
  /** Opcional: el backend dice si todavía se puede aprobar o rechazar. */
  puedeDecidir?: boolean
  subtotal?: number
  igv?: number
  total: number
  moneda?: string
  /** N.º de la OC de la minera, si la cotización ya tiene una. */
  numeroOcCliente?: string
  /** Orden de compra de GENLOGS. Nula en el listado y si todavía no existe. */
  ordenCompra?: { numero: string; estado: string; fecha?: string } | null
  /** Motivo exigido al anular. Solo se muestra cuando el estado es ANULADA. */
  motivoAnulacion?: string | null
  lineas?: LineaCotizacionPortal[]
}

const base = "/portal/cotizaciones"

/** OC de la minera: número y/o PDF. Solo aplica a clientes con RUC. */
export interface OcClientePortal {
  numeroOcCliente?: string
  archivo?: File
}

function formOcCliente(oc: OcClientePortal): FormData {
  const form = new FormData()
  const numero = oc.numeroOcCliente?.trim()
  if (numero) form.append("numeroOcCliente", numero)
  if (oc.archivo) form.append("archivo", oc.archivo)
  return form
}

export const portalCotizacionesApi = {
  listar: () => axiosClient.get<CotizacionPortal[]>(base).then(({ data }) => data),
  detalle: (id: number) => axiosClient.get<CotizacionPortal>(`${base}/${id}`).then(({ data }) => data),
  aprobar: async (id: number, motivo?: string, oc?: OcClientePortal) => {
    const numero = oc?.numeroOcCliente?.trim() || undefined
    const data = await axiosClient
      .post<CotizacionPortal>(`${base}/${id}/aprobar`, { motivo: motivo ?? null, numeroOcCliente: numero ?? null })
      .then(({ data }) => data)
    if (!oc?.archivo && !numero) return data
    try {
      return await portalCotizacionesApi.registrarOcCliente(id, { numeroOcCliente: numero, archivo: oc?.archivo })
    } catch {
      return { ...data, numeroOcCliente: numero ?? data.numeroOcCliente }
    }
  },
  rechazar: (id: number, motivo?: string) =>
    axiosClient.post<CotizacionPortal>(`${base}/${id}/rechazar`, { motivo: motivo ?? null }).then(({ data }) => data),
  pedirCambios: (id: number, motivo: string) =>
    axiosClient.post<CotizacionPortal>(`${base}/${id}/cambios`, { motivo }).then(({ data }) => data),
  registrarOcCliente: (id: number, oc: OcClientePortal) =>
    axiosClient.post<CotizacionPortal>(`${base}/${id}/oc-cliente`, formOcCliente(oc)).then(({ data }) => data),
}
