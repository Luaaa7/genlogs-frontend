import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { portalCotizacionesApi, type CotizacionPortal, type OcClientePortal } from "@/api/portalCotizacionesApi"

function refrescarPortal(queryClient: ReturnType<typeof useQueryClient>, id: number, cotizacion: CotizacionPortal) {
  queryClient.setQueryData(["portal-cotizacion", id], cotizacion)
  queryClient.invalidateQueries({ queryKey: ["portal-cotizaciones"] })
  queryClient.invalidateQueries({ queryKey: ["portal-pedidos"] })
}

export function useCotizacionesPortal() {
  return useQuery({ queryKey: ["portal-cotizaciones"], queryFn: portalCotizacionesApi.listar })
}

export function useCotizacionPortal(id: number | undefined) {
  return useQuery({
    queryKey: ["portal-cotizacion", id],
    queryFn: () => portalCotizacionesApi.detalle(id as number),
    enabled: typeof id === "number" && Number.isFinite(id),
  })
}

/** Aceptar, pedir cambios o no aceptar; al terminar refresca la cotización, la lista y los pedidos. */
export function useDecidirCotizacion(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      decision, motivo, numeroOcCliente, archivo,
    }: { decision: "aprobar" | "rechazar" | "cambios"; motivo?: string } & OcClientePortal) => {
      if (decision === "rechazar") return portalCotizacionesApi.rechazar(id, motivo)
      if (decision === "cambios") return portalCotizacionesApi.pedirCambios(id, motivo ?? "")
      if (numeroOcCliente || archivo) {
        return portalCotizacionesApi.aprobar(id, motivo, { numeroOcCliente, archivo })
      }
      return portalCotizacionesApi.aprobar(id, motivo)
    },
    onSuccess: (cotizacion) => refrescarPortal(queryClient, id, cotizacion),
  })
}

/** Cliente RUC que ya aceptó y todavía no cargó su OC. */
export function useRegistrarOcCliente(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (oc: OcClientePortal) => portalCotizacionesApi.registrarOcCliente(id, oc),
    onSuccess: (cotizacion) => refrescarPortal(queryClient, id, cotizacion),
  })
}
