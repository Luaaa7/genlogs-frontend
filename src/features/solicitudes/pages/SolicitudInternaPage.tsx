import { useState } from 'react'
import { Inbox } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import type { EstadoSolicitud, TipoPlazo } from '@/api/contratos'
import type { SolicitudInternaResponse } from '@/api/contratos/solicitudes'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { EstadoBadge, type EstadoBadgeTono } from '@/components/ui/EstadoBadge'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { formatearFechaHora } from '@/lib/formatters/codigoCotizacion'
import { formatearFechaCorta } from '@/lib/formatters/fechaLocal'
import { mensajeError } from '@/lib/errores'
import { usePermisos } from '@/lib/permisos'
import { solicitudDeRuta } from '../api/solicitudesInternasApi'
import { AccionesSolicitud } from '../components/AccionesSolicitud'
import { CostoPorItemPanel } from '../components/CostoPorItemPanel'
import { DialogNoCotizable } from '../components/DialogNoCotizable'
import { HistorialSolicitud } from '../components/HistorialSolicitud'
import { ItemsSolicitud } from '../components/ItemsSolicitud'
import { useAsignables } from '../hooks/useAsignables'
import { useAccionesSolicitud, useDetalleSolicitud, useHistorialSolicitud, useItemsSolicitud } from '../hooks/useSolicitudInterna'
import { puedeCotizar, rutaCotizarDesde } from '../lib/cotizarDesdeSolicitud'
import { etiquetaMotivoNoCotizable, puedeMarcarNoCotizable } from '../lib/noCotizable'
import { puedeActuar, ROL_JEFE } from '../lib/reglasSolicitud'

const ESTADO: Record<EstadoSolicitud, { label: string; tono: EstadoBadgeTono }> = {
  PENDIENTE: { label: 'Recibida', tono: 'warning' },
  EN_REVISION: { label: 'En búsqueda', tono: 'info' },
  EN_ESPERA_TERCERO: { label: 'En espera de proveedor', tono: 'accent' },
  COTIZADA: { label: 'Cotizada', tono: 'success' },
  RECHAZADA: { label: 'No se pudo cotizar', tono: 'neutral' },
  CANCELADA: { label: 'Cancelada', tono: 'neutral' },
}
const PLAZO: Record<TipoPlazo, string> = { COMUN: 'Común', IMPORTADO: 'Importado', ESPECIAL: 'Especial' }

export function SolicitudInternaPage() {
  const { id } = useParams()
  return <Detalle key={id} />
}

function Detalle() {
  const { id: raw } = useParams()
  const id = Number(raw)
  const location = useLocation()
  const fila = (location.state as { solicitud?: SolicitudInternaResponse } | null)?.solicitud ?? null
  const [cambiada, setSolicitud] = useState(() => solicitudDeRuta(id, fila))
  const [enfocarCosto, setEnfocarCosto] = useState(false)
  const [dialogoNoCotizable, setDialogoNoCotizable] = useState(false)
  const detalle = useDetalleSolicitud(id, cambiada === null)
  const solicitud = cambiada ?? detalle.data ?? null
  const { rol } = usePermisos()
  const actuar = puedeActuar(rol)
  const esJefe = rol === ROL_JEFE
  const acciones = useAccionesSolicitud(id, setSolicitud)
  const historial = useHistorialSolicitud(id, solicitud !== null)
  const items = useItemsSolicitud(id, solicitud !== null)
  const asignables = useAsignables(esJefe && solicitud !== null)
  const errorAccion = acciones.iniciar.error ?? acciones.pausar.error ?? acciones.reanudar.error ?? acciones.reclasificar.error ?? acciones.reasignar.error ?? acciones.guardarCostos.error ?? acciones.marcarNoCotizable.error
  const ocupado = acciones.iniciar.isPending || acciones.pausar.isPending || acciones.reanudar.isPending || acciones.reclasificar.isPending || acciones.reasignar.isPending || acciones.guardarCostos.isPending || acciones.marcarNoCotizable.isPending
  const mostrarCosto = solicitud?.estado === 'EN_REVISION'

  if (!solicitud) {
    if (detalle.isError) {
      return <EstadoVacio icono={<Inbox className="h-6 w-6" />} titulo="No se encontró la solicitud" descripcion="Puede que ya no exista o que no tengas permiso para verla." />
    }
    return <EstadoVacio icono={<Inbox className="h-6 w-6" />} titulo="Cargando la solicitud…" />
  }

  const estado = ESTADO[solicitud.estado]
  return (
    <div className="flex flex-col gap-6">
      <PageHeader titulo={solicitud.codigoSolicitud} descripcion={solicitud.asunto} />
      <div className="flex flex-wrap items-center gap-2">
        <EstadoBadge tono={estado.tono}>{estado.label}</EstadoBadge>
        {solicitud.pausadaDesde != null && <EstadoBadge tono="warning">Pausada</EstadoBadge>}
      </div>
      {solicitud.idCotizacion != null && (
        <p className="text-sm">
          Cotización creada:{' '}
          <Link className="font-medium text-primary underline-offset-2 hover:underline" to={`/cotizaciones/${solicitud.idCotizacion}`}>
            Ver {solicitud.codigoCotizacion ?? `cotización ${solicitud.idCotizacion}`}
          </Link>
        </p>
      )}
      {(puedeCotizar(rol, solicitud) || puedeMarcarNoCotizable(rol, solicitud.estado)) && (
        <div className="flex flex-wrap items-center gap-2">
          {puedeCotizar(rol, solicitud) && (
            <Button asChild>
              <Link to={rutaCotizarDesde(solicitud.idSolicitud)}>Cotizar</Link>
            </Button>
          )}
          {puedeMarcarNoCotizable(rol, solicitud.estado) && (
            <Button
              type="button"
              variant="outline"
              className="border-destructive/40 text-destructive hover:bg-destructive/10"
              onClick={() => setDialogoNoCotizable(true)}
            >
              No se puede cotizar
            </Button>
          )}
        </div>
      )}
      <DialogNoCotizable
        key={dialogoNoCotizable ? 'abierto' : 'cerrado'}
        open={dialogoNoCotizable}
        cargando={acciones.marcarNoCotizable.isPending}
        error={acciones.marcarNoCotizable.error}
        onCancel={() => {
          if (acciones.marcarNoCotizable.isPending) return
          setDialogoNoCotizable(false)
          acciones.marcarNoCotizable.reset()
        }}
        onConfirm={(motivo, mensajeCliente) => {
          acciones.marcarNoCotizable.mutate(
            { motivo, mensajeCliente },
            { onSuccess: () => setDialogoNoCotizable(false) },
          )
        }}
      />
      {errorAccion && !dialogoNoCotizable && <ErrorBanner message={mensajeError(errorAccion)} />}
      {solicitud.estado === 'RECHAZADA' && (
        <div role="status" className="rounded-xl border border-border bg-muted/60 p-4 text-sm">
          <p className="font-medium text-foreground">No se pudo cotizar esta solicitud.</p>
          <p className="mt-2">
            <span className="text-muted-foreground">Motivo interno: </span>
            {etiquetaMotivoNoCotizable(solicitud.motivoNoCotizable)}
          </p>
          <p className="mt-1">
            <span className="text-muted-foreground">Mensaje para el cliente: </span>
            {solicitud.mensajeCliente?.trim() || '—'}
          </p>
        </div>
      )}
      <dl className="grid gap-2 rounded-xl border border-border bg-card p-5 text-sm sm:grid-cols-2">
        <Dato titulo="Cliente" valor={solicitud.cliente} />
        <Dato titulo="Plazo" valor={PLAZO[solicitud.tipoPlazo]} />
        <Dato titulo="Recepción" valor={formatearFechaHora(solicitud.fechaRecepcion)} />
        <Dato titulo="Límite interno" valor={formatearFechaCorta(solicitud.fechaLimiteInterna)} />
        <Dato titulo="Reclasificaciones" valor={String(solicitud.reclasificaciones)} />
        <Dato titulo="Asignado" valor={solicitud.asignado?.nombres ?? 'Sin asignar'} />
        {solicitud.estado === 'EN_ESPERA_TERCERO' && (
          <>
            <Dato titulo="Motivo de la pausa" valor={solicitud.motivoPausa ?? '—'} />
            <Dato titulo="Fecha estimada del tercero" valor={formatearFechaCorta(solicitud.fechaEstimadaTercero)} />
          </>
        )}
      </dl>
      <AccionesSolicitud
        solicitud={solicitud}
        puedeActuar={actuar}
        esJefe={esJefe}
        ocupado={ocupado}
        usuarios={asignables.usuarios}
        errorUsuarios={asignables.error}
        cargandoUsuarios={asignables.cargando}
        onIniciar={() => acciones.iniciar.mutate()}
        onPausar={(body) => acciones.pausar.mutate(body)}
        onReanudar={() => {
          setEnfocarCosto(true)
          acciones.reanudar.mutate()
        }}
        onReclasificar={(tipo) => acciones.reclasificar.mutate(tipo)}
        onReasignar={(idUsuario) => acciones.reasignar.mutate(idUsuario)}
      />
      {items.isError && <ErrorBanner message="No se pudieron cargar los ítems." error={items.error} onRetry={() => items.refetch()} />}
      {items.data && <ItemsSolicitud items={items.data} buscar={solicitud.estado === 'EN_REVISION'} />}
      {mostrarCosto && items.data && (
        <CostoPorItemPanel
          items={items.data}
          ocupado={ocupado}
          puedeGuardar={actuar}
          enfocar={enfocarCosto}
          error={acciones.guardarCostos.error ? mensajeError(acciones.guardarCostos.error) : null}
          onGuardar={(cuerpo) => acciones.guardarCostos.mutate(cuerpo)}
        />
      )}
      {historial.isError && <ErrorBanner message="No se pudo cargar el historial." error={historial.error} />}
      {historial.data && <HistorialSolicitud eventos={historial.data} />}
    </div>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{titulo}</dt>
      <dd className="font-medium text-foreground">{valor}</dd>
    </div>
  )
}
