import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { MarcarNoCotizableRequest, PausarSolicitudRequest, RegistrarCostoItemRequest, SolicitudInternaResponse } from '@/api/contratos/solicitudes'
import type { TipoPlazo } from '@/api/contratos'
import { avisar } from '@/lib/avisos'
import { solicitudesInternasApi } from '../api/solicitudesInternasApi'

export function useDetalleSolicitud(id: number, activo: boolean) {
  return useQuery({
    queryKey: ['solicitud-detalle', id],
    queryFn: () => solicitudesInternasApi.detalle(id),
    enabled: activo,
    retry: false,
  })
}

export function useHistorialSolicitud(id: number, activo: boolean) {
  return useQuery({
    queryKey: ['solicitud-historial', id],
    queryFn: () => solicitudesInternasApi.historial(id),
    enabled: activo,
    retry: false,
  })
}

export function useItemsSolicitud(id: number, activo: boolean) {
  return useQuery({
    queryKey: ['solicitud-items', id],
    queryFn: () => solicitudesInternasApi.items(id),
    enabled: activo,
    retry: false,
  })
}

export function useAccionesSolicitud(id: number, alActualizar: (solicitud: SolicitudInternaResponse) => void) {
  const cliente = useQueryClient()
  const listo = (texto: string) => (data: SolicitudInternaResponse) => {
    alActualizar(data)
    avisar(texto)
    void cliente.invalidateQueries({ queryKey: ['solicitud-historial', id] })
  }
  return {
    iniciar: useMutation({ mutationFn: () => solicitudesInternasApi.iniciar(id), onSuccess: listo('Búsqueda iniciada.') }),
    pausar: useMutation({ mutationFn: (body: PausarSolicitudRequest) => solicitudesInternasApi.pausar(id, body), onSuccess: listo('Proveedor contactado.') }),
    reanudar: useMutation({ mutationFn: () => solicitudesInternasApi.reanudar(id), onSuccess: listo('Búsqueda reanudada.') }),
    reclasificar: useMutation({ mutationFn: (tipoPlazo: TipoPlazo) => solicitudesInternasApi.reclasificar(id, { tipoPlazo }), onSuccess: listo('Plazo reclasificado.') }),
    reasignar: useMutation({ mutationFn: (idUsuario: number) => solicitudesInternasApi.reasignar(id, { idUsuario }), onSuccess: listo('Solicitud reasignada.') }),
    marcarNoCotizable: useMutation({
      mutationFn: (body: MarcarNoCotizableRequest) => solicitudesInternasApi.marcarNoCotizable(id, body),
      onSuccess: (data) => {
        listo('Solicitud marcada como no cotizable.')(data)
        void cliente.invalidateQueries({ queryKey: ['solicitud-detalle', id] })
        void cliente.invalidateQueries({ queryKey: ['solicitudes-internas'] })
      },
    }),
    guardarCostos: useMutation({
      mutationFn: (items: Array<RegistrarCostoItemRequest & { idItem: number }>) => solicitudesInternasApi.guardarCostos(id, items),
      onSuccess: async () => {
        avisar('Costos guardados.')
        const actualizada = await solicitudesInternasApi.detalle(id)
        alActualizar(actualizada)
        cliente.setQueryData(['solicitud-detalle', id], actualizada)
        void cliente.invalidateQueries({ queryKey: ['solicitud-items', id] })
        void cliente.invalidateQueries({ queryKey: ['solicitud-historial', id] })
        void cliente.invalidateQueries({ queryKey: ['solicitudes-internas'] })
      },
    }),
  }
}
