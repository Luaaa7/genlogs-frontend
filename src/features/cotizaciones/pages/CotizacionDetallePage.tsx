// src/features/cotizaciones/pages/CotizacionDetallePage.tsx

import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useCotizacion } from '../hooks/useCotizaciones';
import { useCambiarEstado } from '../hooks/useCambiarEstado';
import { useDescargarPDF } from '../hooks/useCotizacionesMutations';
import { useOrdenesCompra } from '@/features/ordenes-compra/hooks/useOrdenesCompra';
import { useFacturas } from '@/features/facturacion/hooks/useFacturacion';
import { useCliente } from '@/features/clientes-proveedores/hooks/useClientes';
import { SeguimientoTimeline } from '../components/SeguimientoTimeline';
import { AdjuntoCotizacionUploader } from '../components/AdjuntoCotizacionUploader';
import { ConfirmacionEnvioModal } from '../components/ConfirmacionEnvioModal';
import { RegistrarOrdenCompraModal } from '@/features/ordenes-compra/components/RegistrarOrdenCompraModal';
import { OcMineraPanel } from '@/features/ordenes-compra/components/OcMineraPanel';
import { RegistrarFacturaModal } from '@/features/facturacion/components/RegistrarFacturaModal';
import { PipelineBreadcrumb, type PipelineStep } from '@/components/ui/PipelineBreadcrumb';
import { Button } from '@/components/ui/button';
import { usePermisos } from '@/lib/permisos';
import { EstadoBadge } from '@/components/ui/EstadoBadge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Skeleton } from '@/components/ui/skeleton';
import { EstadoCotizacion, type Cotizacion } from '@/types/cotizacion.types';
import type { OrdenCompra } from '@/types/ordenCompra.types';
import { esClientePersonaNatural } from '../lib/documentoCliente';
import {
  formatearMoneda,
  mapearEstadoCotizacion,
  mapearCondicionPago,
  tonoEstadoCotizacion,
} from '@/lib/formatters/codigoCotizacion';
import { formatearFechaCorta, parsearFechaLocal } from '@/lib/formatters/fechaLocal';
import { simboloMoneda } from '@/lib/formatters/currency';
import { cn } from '@/lib/utils/utils';
import { AlertCircle, Check, ChevronDown, Clock, Download, FileText, Loader2, Receipt, Send, ShoppingCart } from 'lucide-react';
import { mensajeError } from '@/lib/errores'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { AprobacionCotizacion } from '../components/AprobacionCotizacion'
import { AvisoAltoValor } from '../components/AvisoAltoValor'
import { IndicadorAprobacion } from '../components/IndicadorAprobacion'
import { creaCotizaciones, esJefeAdministrativo, veCotizaciones } from '../lib/rolesCotizacion'
import { AnularCotizacionModal } from '../components/AnularCotizacionModal'
import { RegistrarRespuestaClienteModal } from '../components/RegistrarRespuestaClienteModal'
import { useMarcarEnviada, useRegistrarRespuestaFlujo } from '../hooks/useFlujoRespuestaCliente'
import type { AccionRespuestaCliente } from '@/api/cotizacionesApi'

const ESTADOS_ABIERTOS = new Set<string>(['BORRADOR', 'ENVIADA', 'EN_NEGOCIACION']);

/** Estados finales: una vez alcanzados, la cotización no puede cambiar de estado. */
const ESTADOS_FINALES = new Set<EstadoCotizacion>([
  EstadoCotizacion.APROBADA,
  EstadoCotizacion.ACEPTADA_CLIENTE,
  EstadoCotizacion.RECHAZADA,
  EstadoCotizacion.VENCIDA,
  EstadoCotizacion.ANULADA,
]);

/**
 * Transiciones del PATCH /estado (BE v3.3).
 * SUPUESTO a confirmar: se elimina la aprobación manual del Jefe por este menú
 * (decisión 1 del Word). Aprobar y devolver siguen en sus propios POST.
 * Aprobar o rechazar la cotización lo hace el cliente en el portal.
 */
const TRANSICIONES_ESTADOS: Record<EstadoCotizacion, EstadoCotizacion[]> = {
  [EstadoCotizacion.BORRADOR]: [EstadoCotizacion.ANULADA],
  [EstadoCotizacion.ENVIADA]: [EstadoCotizacion.EN_NEGOCIACION, EstadoCotizacion.ANULADA],
  [EstadoCotizacion.EN_NEGOCIACION]: [EstadoCotizacion.ANULADA],
  [EstadoCotizacion.APROBADA]: [],
  [EstadoCotizacion.ACEPTADA_CLIENTE]: [],
  [EstadoCotizacion.RECHAZADA]: [],
  [EstadoCotizacion.VENCIDA]: [],
  [EstadoCotizacion.ANULADA]: [],
  [EstadoCotizacion.PENDIENTE_APROBACION]: [EstadoCotizacion.ANULADA],
  [EstadoCotizacion.APROBADA_INTERNA]: [EstadoCotizacion.ANULADA],
};

const MENU_ENTRADA = 'origin-top-right animate-in fade-in-0 zoom-in-95 duration-150 ease-out motion-reduce:animate-none';

function ordenAnulada(orden: OrdenCompra): boolean {
  const codigo = String(orden.estadoCodigo ?? '').trim().toUpperCase();
  if (codigo === 'ANULADA') return true;
  const nombre = String(orden.estado ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
  return nombre === 'ANULADA';
}

/** La orden que crearAutomatica abrió para esta cotización. Una anulada no cuenta. */
function ordenActivaDe(ordenes: OrdenCompra[] | undefined, idCotizacion: number): OrdenCompra | undefined {
  return ordenes?.find((orden) => {
    if (orden.idCotizacion != null && orden.idCotizacion !== idCotizacion) return false;
    return !ordenAnulada(orden);
  });
}

function vencimiento(c: Cotizacion): { texto: string; tono: 'warning' | 'destructive' } | null {
  if (!ESTADOS_ABIERTOS.has(c.estadoCodigo ?? c.estadoCotizacion)) return null;
  const fecha = parsearFechaLocal(c.fechaValidez);
  if (!fecha) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const dias = Math.round((fecha.getTime() - hoy.getTime()) / 86_400_000);
  if (dias < 0) return { texto: `Venció hace ${-dias} ${dias === -1 ? 'día' : 'días'}`, tono: 'destructive' };
  if (dias === 0) return { texto: 'Vence hoy', tono: 'warning' };
  if (dias <= 7) return { texto: dias === 1 ? 'Vence mañana' : `Vence en ${dias} días`, tono: 'warning' };
  return null;
}

function DetalleSkeleton() {
  return (
    <>
      <p role="status" className="sr-only">Cargando la cotización…</p>
      <div className="flex flex-col gap-6" aria-hidden="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-5 w-96 max-w-full" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton variant="rectangular" className="h-80 lg:col-span-2" />
          <Skeleton variant="rectangular" className="h-80" />
        </div>
      </div>
    </>
  );
}

export const CotizacionDetallePage: React.FC = () => {
  const { rol } = usePermisos()
  if (!veCotizaciones(rol)) {
    return <EstadoVacio icono={<FileText className="h-5 w-5" />} titulo="No tienes acceso a las cotizaciones" />
  }
  return <CotizacionDetalleContenido />
}

const CotizacionDetalleContenido: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const permisos = usePermisos();
  // Quien crea (Asistente Logístico o Jefe) solicita aprobación, adjunta y envía.
  const asistente = creaCotizaciones(permisos.rol)
  const jefe = esJefeAdministrativo(permisos.rol)
  const cotizacionId = id ? Number(id) : null;

  const { data: cotizacion, isLoading, isError, refetch } = useCotizacion(cotizacionId);
  // Una persona natural (DNI, pasaporte, CE) no emite una OC como una minera: no se le pide ese dato.
  const { data: clienteDetalle, isLoading: cargandoCliente } = useCliente(cotizacion?.idCliente ?? 0);
  const clienteNatural = esClientePersonaNatural(clienteDetalle);
  const { mutate: cambiarEstado, isPending: isChangingState } = useCambiarEstado(cotizacionId || 0);
  const envioMarcado = useMarcarEnviada(cotizacionId || 0);
  const respuestaFlujo = useRegistrarRespuestaFlujo(cotizacionId || 0);
  const [accionRespuesta, setAccionRespuesta] = useState<AccionRespuestaCliente | null>(null);
  const { mutate: descargarPDF, isPending: isDownloadingPDF } = useDescargarPDF(
    cotizacionId || 0,
    cotizacion ? `${cotizacion.codigoCotizacion ?? cotizacion.codigo}.pdf` : undefined
  );

  // La orden automática no sale en la primera página de la lista general.
  // Se pide la de esta cotización: GET /ordenes-compra?idCotizacion={id}&size=5.
  const { data: ordenesData, isSuccess: ordenesListas } = useOrdenesCompra(
    { idCotizacion: cotizacionId ?? undefined, size: 5 },
    { enabled: cotizacionId != null },
  );
  const ordenGenerada = cotizacionId != null ? ordenActivaDe(ordenesData?.content, cotizacionId) : undefined;
  // S2: solo quien ve comprobantes consulta las facturas.
  const { data: facturasData } = useFacturas({}, { enabled: permisos.verComprobantes });
  const facturaGenerada = facturasData?.content?.find((f) => f.idOrdenCompra === ordenGenerada?.idOrdenCompra);

  const [showEnvioModal, setShowEnvioModal] = useState(false);
  const [showOrdenModal, setShowOrdenModal] = useState(false);
  const [ocClienteAbierta, setOcClienteAbierta] = useState(false);
  const [anulando, setAnulando] = useState(false);
  // ?facturar=1 llega desde Órdenes de compra al marcar la orden como Atendida:
  // la cotización se abre con el formulario de la factura listo.
  const [searchParams, setSearchParams] = useSearchParams();
  const [showFacturaModal, setShowFacturaModal] = useState(() => searchParams.get('facturar') === '1');
  const cerrarFactura = () => {
    setShowFacturaModal(false);
    if (searchParams.has('facturar')) setSearchParams({}, { replace: true });
  };
  const [menuEstado, setMenuEstado] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuEstado) return;
    function cerrar(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuEstado(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuEstado(false);
    }
    document.addEventListener('mousedown', cerrar);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', cerrar);
      document.removeEventListener('keydown', escape);
    };
  }, [menuEstado]);

  const handleCambiarEstado = (nuevo: EstadoCotizacion, motivo?: string) => {
    setErrorAccion(null);
    cambiarEstado(
      { estadoNuevo: nuevo, observaciones: motivo ?? '' },
      {
        onSuccess: () => {
          setMenuEstado(false);
          setAnulando(false);
        },
        onError: (e) => setErrorAccion(`No se pudo cambiar el estado a "${mapearEstadoCotizacion(nuevo)}". ${mensajeError(e, '')}`.trim()),
      }
    );
  };

  const handleDescargar = () => {
    setErrorAccion(null);
    descargarPDF(undefined, { onError: () => setErrorAccion('No se pudo descargar el PDF. Inténtalo de nuevo.') });
  };

  if (!cotizacionId) {
    return <ErrorBanner message="El enlace de la cotización no es válido." />;
  }

  if (isLoading) return <DetalleSkeleton />;

  if (isError || !cotizacion) {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card p-12 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="h-7 w-7" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-lg font-semibold">No se pudo cargar la cotización</h1>
          <p className="mt-1 text-sm text-muted-foreground">Puede que no exista o que haya un problema de conexión.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild><Link to="/cotizaciones">Volver a cotizaciones</Link></Button>
          <Button onClick={() => refetch()}>Reintentar</Button>
        </div>
      </div>
    );
  }

  const codigo = cotizacion.codigoCotizacion ?? cotizacion.codigo ?? `#${cotizacionId}`;
  const estado = cotizacion.estadoCodigo ?? cotizacion.estadoCotizacion;
  const moneda = cotizacion.monedaCodigo ?? cotizacion.moneda ?? 'PEN';
  const cliente = cotizacion.clienteNombre ?? cotizacion.cliente ?? 'Cliente sin nombre';
  const aviso = vencimiento(cotizacion);
  const detalles = cotizacion.detalles ?? [];
  const esEstadoFinal = ESTADOS_FINALES.has(estado);
  const opcionesMenu = TRANSICIONES_ESTADOS[estado] ?? [];
  const clienteAcepto = estado === EstadoCotizacion.ACEPTADA_CLIENTE || estado === EstadoCotizacion.APROBADA;
  const puedeRegistrarCliente = asistente && (estado === 'ENVIADA' || estado === 'EN_NEGOCIACION');
  const numeroInterno = ordenGenerada?.numeroOrdenCompra ?? ordenGenerada?.numero ?? '';
  const numeroOcCliente = ordenGenerada?.numeroOcCliente?.trim() ?? '';
  // v3.4: la OC queda resuelta con su número o confirmada sin OC del cliente (el respaldo es esta cotización).
  const sinOcCliente = !!ordenGenerada?.sinOcCliente;
  const ocResuelta = !!numeroOcCliente || sinOcCliente;
  const puedeCompletarOc = asistente || permisos.gestionarOrdenes;

  // Totales: los del servidor; si no vienen, se calculan de las líneas.
  const subtotal = cotizacion.subtotal ?? detalles.reduce((s, d) => s + (d.subtotal || 0), 0);
  // % propio de la cotización: un cambio de tasa no altera las anteriores.
  const porcentajeIgv = cotizacion.porcentajeIgv ?? 18;
  const igv = cotizacion.igv ?? subtotal * (porcentajeIgv / 100);
  const total = cotizacion.total ?? subtotal + igv;

  const pasos: PipelineStep[] = [
    { label: 'Cotización', status: 'current' },
    {
      label: ordenGenerada ? `Orden ${numeroInterno}` : 'Orden de compra',
      status: ordenGenerada ? 'completed' : 'pending',
      href: ordenGenerada ? `/ordenes-compra?idCotizacion=${cotizacionId}` : undefined,
      pendiente: 'aún no hay',
    },
    {
      label: facturaGenerada ? `Factura ${facturaGenerada.codigoComprobante}` : 'Factura',
      status: facturaGenerada ? 'completed' : 'pending',
      href: facturaGenerada ? `/facturacion?idOrdenCompra=${ordenGenerada?.idOrdenCompra}` : undefined,
      pendiente: 'aún no hay',
    },
  ];

  // Una sola acción principal, la que corresponde al momento del flujo (según lo que el rol puede hacer).
  let accionPrincipal: React.ReactNode = null;
  if (estado === EstadoCotizacion.BORRADOR || estado === EstadoCotizacion.PENDIENTE_APROBACION || estado === EstadoCotizacion.APROBADA_INTERNA) {
    accionPrincipal = (
      <AprobacionCotizacion id={cotizacionId} estado={estado} asistente={asistente} jefe={jefe} onEnviar={() => setShowEnvioModal(true)} />
    );
  } else if (clienteAcepto && ordenesListas && !ordenGenerada && asistente && !clienteNatural && !cargandoCliente) {
    // Las órdenes de compra son solo para clientes con RUC: con DNI no hay botón. Mientras se lee el documento tampoco, para que no parpadee.
    accionPrincipal = (
      <Button onClick={() => setShowOrdenModal(true)}>
        <ShoppingCart className="mr-2 h-4 w-4" aria-hidden="true" />
        Registrar orden de compra
      </Button>
    );
  } else if (clienteAcepto && ordenGenerada && !facturaGenerada && permisos.emitirFactura) {
    accionPrincipal = (
      <Button onClick={() => setShowFacturaModal(true)}>
        <Receipt className="mr-2 h-4 w-4" aria-hidden="true" />
        Registrar factura
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Encabezado: código, estado y vencimiento; acciones a la derecha */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">{codigo}</h1>
            <EstadoBadge tono={tonoEstadoCotizacion(estado)}>{mapearEstadoCotizacion(estado)}</EstadoBadge>
            {aviso && (
              <EstadoBadge tono={aviso.tono}>
                <Clock className="h-3 w-3" aria-hidden="true" />
                {aviso.texto}
              </EstadoBadge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {cliente} · emitida el {formatearFechaCorta(cotizacion.fechaCotizacion ?? cotizacion.fechaCreacion)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {asistente && cotizacion.puedeEditar && (
            <Button asChild>
              <Link to={`/cotizaciones/${cotizacionId}/editar`}>Editar</Link>
            </Button>
          )}
          {(estado === 'ENVIADA' || estado === 'EN_NEGOCIACION') && (
            <p className="text-sm text-muted-foreground">Esperando la respuesta del cliente en el portal</p>
          )}
          <Button variant="outline" onClick={handleDescargar} disabled={isDownloadingPDF}>
            {isDownloadingPDF
              ? <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              : <Download className="mr-2 h-4 w-4" aria-hidden="true" />}
            PDF
          </Button>
          {/* Reenviar solo mientras la cotización sigue viva (no en Rechazada, Anulada ni Vencida). */}
          {asistente && (estado === 'ENVIADA' || estado === 'EN_NEGOCIACION' || estado === 'APROBADA' || estado === 'ACEPTADA_CLIENTE') && (
            <Button variant="outline" onClick={() => setShowEnvioModal(true)}>
              <Send className="mr-2 h-4 w-4" aria-hidden="true" />
              Reenviar
            </Button>
          )}

          {jefe && <div className="relative" ref={menuRef}>
            <Button
              variant="outline"
              onClick={() => setMenuEstado((v) => !v)}
              aria-expanded={menuEstado}
              aria-haspopup="menu"
              disabled={esEstadoFinal}
              className={esEstadoFinal ? 'opacity-50 cursor-not-allowed' : ''}
            >
              Cambiar estado
              <ChevronDown className={cn('ml-2 h-4 w-4 transition-transform', menuEstado && 'rotate-180')} aria-hidden="true" />
            </Button>
            {menuEstado && (
              <div role="menu" className={cn('absolute right-0 z-20 mt-2 w-52 rounded-xl border border-border bg-card py-1 shadow-lg shadow-black/5', MENU_ENTRADA)}>
                {opcionesMenu.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-muted-foreground">
                    No hay estados disponibles para cambiar.
                  </div>
                ) : (
                  opcionesMenu.map((e) => (
                    <button
                      key={e}
                      type="button"
                      role="menuitemradio"
                      aria-checked={e === estado}
                      disabled={isChangingState || e === estado}
                      onClick={() => {
                        if (e === EstadoCotizacion.ANULADA) {
                          setMenuEstado(false)
                          setAnulando(true)
                          return
                        }
                        handleCambiarEstado(e)
                      }}
                      className={cn(
                        'flex w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-default',
                        e === estado ? 'font-medium text-accent' : 'text-foreground hover:bg-muted'
                      )}
                    >
                      {mapearEstadoCotizacion(e)}
                      {e === estado && <Check className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>}

          {asistente && estado === EstadoCotizacion.APROBADA_INTERNA && (
            <Button
              onClick={() => {
                setErrorAccion(null)
                envioMarcado.mutate(undefined, {
                  onError: (e) => setErrorAccion(mensajeError(e, 'No se pudo marcar la cotización como enviada.')),
                })
              }}
              disabled={envioMarcado.isPending}
            >
              {envioMarcado.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
              {envioMarcado.isPending ? 'Enviando…' : 'Marcar como enviada'}
            </Button>
          )}
          {puedeRegistrarCliente && (
            <>
              <Button onClick={() => setAccionRespuesta('acepto')}>Cliente aceptó</Button>
              <Button variant="outline" onClick={() => setAccionRespuesta('pidio_cambios')}>Pidió cambios</Button>
              <Button variant="outline" onClick={() => setAccionRespuesta('rechazo')}>Rechazó</Button>
            </>
          )}
          {clienteAcepto && ordenGenerada && (
            <Button
              variant="outline"
              asChild
              className="border-accent/40 bg-accent/10 text-accent hover:bg-accent/15 hover:text-accent"
            >
              <Link to={`/ordenes-compra?idCotizacion=${cotizacionId}`}>
                <ShoppingCart className="mr-2 h-4 w-4" aria-hidden="true" />
                Orden {numeroInterno}
              </Link>
            </Button>
          )}
          {/* v3.4 (opción A): también con DNI; ahí el panel abre con «El cliente no emite OC» marcado. */}
          {clienteAcepto && ordenGenerada && !ocResuelta && puedeCompletarOc && !cargandoCliente && (
            <Button onClick={() => setOcClienteAbierta(true)}>Registrar OC del cliente</Button>
          )}
          {clienteAcepto && ordenGenerada && numeroOcCliente && (
            <span className="text-sm font-medium tabular-nums">{numeroOcCliente}</span>
          )}
          {clienteAcepto && ordenGenerada && sinOcCliente && (
            <span className="text-sm text-muted-foreground">Sin OC del cliente</span>
          )}
          {accionPrincipal}
        </div>
      </div>

      <AvisoAltoValor id={cotizacionId} />
      <IndicadorAprobacion estado={estado} />

      <PipelineBreadcrumb steps={pasos} />

      {errorAccion && <ErrorBanner message={errorAccion} />}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        {/* Columna principal */}
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <section aria-labelledby="items-t" className="overflow-hidden rounded-xl border border-border bg-card">
            <h2 id="items-t" className="px-5 pt-4 pb-3 text-base font-semibold">
              Ítems <span className="font-normal tabular-nums text-muted-foreground">({detalles.length})</span>
            </h2>
            {detalles.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-muted-foreground">Esta cotización aún no tiene ítems.</p>
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-140 text-sm">
                  <thead>
                    <tr className="border-y border-border text-left text-xs text-muted-foreground">
                      <th className="px-5 py-2.5 font-medium">Descripción</th>
                      <th className="px-5 py-2.5 text-right font-medium">Cant.</th>
                      <th className="px-5 py-2.5 text-right font-medium">P. unitario</th>
                      <th className="px-5 py-2.5 text-right font-medium">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detalles.map((d, i) => (
                      <tr key={d.idCotizacionDetalle ?? d.id ?? i} className="border-t border-border first:border-t-0">
                        <td className="px-5 py-3">
                          <p className="font-medium text-foreground">
                            {d.descripcionPersonalizada || d.producto || d.servicio || d.descripcion || 'Ítem'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {d.idServicio || d.servicio ? 'Servicio' : 'Repuesto'}
                            {d.descuentoUnitario > 0 && ` · descuento ${formatearMoneda(d.descuentoUnitario, moneda)} c/u`}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums">{d.cantidad}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums">{formatearMoneda(d.precioUnitario, moneda)}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-medium tabular-nums">{formatearMoneda(d.subtotal ?? d.importeLinea ?? 0, moneda)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <dl className="grid grid-cols-[1fr_auto] justify-items-end gap-x-6 gap-y-2 border-t border-border px-5 py-4 text-sm">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="tabular-nums">{formatearMoneda(subtotal, moneda)}</dd>
              <dt className="text-muted-foreground">IGV ({Number(porcentajeIgv).toLocaleString('es-PE', { maximumFractionDigits: 2 })}%)</dt>
              <dd className="tabular-nums">{formatearMoneda(igv, moneda)}</dd>
              <dt className="text-base font-semibold">Total</dt>
              <dd className="text-base font-semibold tabular-nums">{formatearMoneda(total, moneda)}</dd>
            </dl>
          </section>

          <section aria-labelledby="condiciones-t" className="rounded-xl border border-border bg-card p-5">
            <h2 id="condiciones-t" className="mb-4 text-base font-semibold">Condiciones comerciales</h2>
            <dl className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4 text-sm">
              <div><dt className="text-[13px] text-muted-foreground">Forma de pago</dt><dd className="mt-1">{mapearCondicionPago(String(cotizacion.condicionPago))}</dd></div>
              <div><dt className="text-[13px] text-muted-foreground">Moneda</dt><dd className="mt-1">{simboloMoneda(moneda)}</dd></div>
              <div><dt className="text-[13px] text-muted-foreground">Emitida</dt><dd className="mt-1 tabular-nums">{formatearFechaCorta(cotizacion.fechaCotizacion ?? cotizacion.fechaCreacion)}</dd></div>
              <div><dt className="text-[13px] text-muted-foreground">Válida hasta (inclusive)</dt><dd className="mt-1 tabular-nums">{formatearFechaCorta(cotizacion.fechaValidez)}</dd></div>
              {moneda === 'USD' && cotizacion.tipoCambioUsado != null && (
                <div>
                  <dt className="text-[13px] text-muted-foreground">Tipo de cambio usado</dt>
                  <dd className="mt-1 tabular-nums">S/ {cotizacion.tipoCambioUsado.toLocaleString('es-PE', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</dd>
                </div>
              )}
              {permisos.verMargenes && cotizacion.margen != null && (
                <div><dt className="text-[13px] text-muted-foreground">Margen</dt><dd className="mt-1 tabular-nums">{Number(cotizacion.margen).toLocaleString('es-PE', { maximumFractionDigits: 2 })}%</dd></div>
              )}
              {permisos.verMargenes && cotizacion.precioProveedor != null && (
                <div><dt className="text-[13px] text-muted-foreground">Precio de proveedor</dt><dd className="mt-1 tabular-nums">{formatearMoneda(cotizacion.precioProveedor, moneda)}</dd></div>
              )}
            </dl>
            {cotizacion.observaciones && (
              <p className="mt-4 max-w-prose text-sm text-muted-foreground">{cotizacion.observaciones}</p>
            )}
          </section>

          <AdjuntoCotizacionUploader
            cotizacionId={cotizacionId}
            adjuntos={cotizacion.adjuntos || []}
            readonly={!(estado === EstadoCotizacion.BORRADOR && asistente)}
          />
        </div>

        {/* Columna lateral */}
        <aside className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="cliente-t" className="rounded-xl border border-border bg-card p-5">
            <h2 id="cliente-t" className="mb-3 text-base font-semibold">Cliente</h2>
            <p className="font-medium">
              <Link to={`/clientes/${cotizacion.idCliente}`} className="rounded text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {cliente}
              </Link>
            </p>
            {cotizacion.clienteEmail && (
              <p className="mt-1 text-sm">
                <a href={`mailto:${cotizacion.clienteEmail}`} className="rounded text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {cotizacion.clienteEmail}
                </a>
              </p>
            )}
          </section>

          <SeguimientoTimeline seguimientos={cotizacion.seguimientos} />
        </aside>
      </div>

      {ordenGenerada && !facturaGenerada && (
        <RegistrarFacturaModal
          isOpen={showFacturaModal}
          onClose={cerrarFactura}
          idOrdenCompra={ordenGenerada.idOrdenCompra}
          numeroOrdenCompra={ordenGenerada.numeroOrdenCompra}
          numeroOcCliente={ordenGenerada.numeroOcCliente}
          idCondicionPago={ordenGenerada.idCondicionPago ?? cotizacion.idCondicionPago}
          idMoneda={cotizacion.idMoneda}
          detalles={detalles}
        />
      )}
      {!ordenGenerada && !clienteNatural && (
        <RegistrarOrdenCompraModal
          isOpen={showOrdenModal}
          onClose={() => setShowOrdenModal(false)}
          idCotizacion={cotizacionId || 0}
          idCondicionPago={cotizacion.idCondicionPago}
          codigoCotizacion={cotizacion.codigoCotizacion ?? cotizacion.codigo}
        />
      )}
      {ocClienteAbierta && ordenGenerada && !ocResuelta && (
        <OcMineraPanel
          orden={ordenGenerada}
          puedeEditar={puedeCompletarOc}
          clientePersonaNatural={clienteNatural}
          onCerrar={() => setOcClienteAbierta(false)}
        />
      )}
      {anulando && (
        <AnularCotizacionModal
          ocupado={isChangingState}
          onCerrar={() => setAnulando(false)}
          onConfirmar={(motivo) => handleCambiarEstado(EstadoCotizacion.ANULADA, motivo)}
        />
      )}
      {accionRespuesta && (
        <RegistrarRespuestaClienteModal
          key={accionRespuesta}
          accion={accionRespuesta}
          ocupado={respuestaFlujo.isPending}
          error={respuestaFlujo.isError ? mensajeError(respuestaFlujo.error, 'No se pudo registrar la respuesta.') : null}
          onCerrar={() => {
            setAccionRespuesta(null)
            respuestaFlujo.reset()
          }}
          onGuardar={(body) => {
            setErrorAccion(null)
            respuestaFlujo.mutate(body, { onSuccess: () => setAccionRespuesta(null) })
          }}
        />
      )}
      <ConfirmacionEnvioModal
        isOpen={showEnvioModal}
        onClose={() => setShowEnvioModal(false)}
        cotizacionId={cotizacionId}
        emailPredeterminado={cotizacion.clienteEmail}
      />
    </div>
  );
};