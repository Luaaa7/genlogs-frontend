import axios from 'axios'
import { axiosClient } from '@/api/axiosClient'
import {
  RUTA_SOLICITUDES,
  rutaSolicitudCotizacion,
  rutaSolicitudDetalle,
  rutaSolicitudHistorial,
  rutaSolicitudIniciar,
  rutaSolicitudItemCosto,
  rutaSolicitudItems,
  rutaSolicitudNoCotizable,
  rutaSolicitudPausar,
  rutaSolicitudReanudar,
  rutaSolicitudReasignar,
  rutaSolicitudReclasificar,
  type EventoSolicitud,
  type ItemIdentificacion,
  type RegistrarCostoItemRequest,
  type MarcarNoCotizableRequest,
  type PausarSolicitudRequest,
  type ReasignarSolicitudRequest,
  type ReclasificarSolicitudRequest,
  type SolicitudInternaFila,
  type SolicitudInternaResponse,
  type FiltrosSolicitudes,
  type ListaSolicitudesResponse,
} from '@/api/contratos/solicitudes'
import { calcularCostoPuestoLima } from '@/lib/costoPuestoLima'

/**
 * Datos reales por defecto. El mock (SOL-001 a SOL-005) solo se enciende en las pruebas
 * (vitest pone MODE = "test") o a mano con VITE_SOLICITUDES_MOCK=true.
 */
const usarMock = import.meta.env.MODE === 'test' || import.meta.env.VITE_SOLICITUDES_MOCK === 'true'

/** GET real que existe en el backend: abiertas por vencimiento, con semáforo (sin paginar ni filtrar). */
const RUTA_VENCIMIENTO = `${RUTA_SOLICITUDES}/vencimiento`

/** Fila que devuelve GET /solicitudes/vencimiento. PAUSADA no es un color de la lista: se ve por el estado. */
export interface FilaVencimiento {
  solicitud: SolicitudInternaResponse
  semaforo: 'VERDE' | 'AMARILLO' | 'ROJO' | 'PAUSADA' | null
  porcentajePlazo?: number | null
}

/** Filtra y pagina en el cliente lo que trae /vencimiento. Se muestra lo último que llegó primero (por hora). */
export function listaDeVencimiento(filas: FilaVencimiento[], filtros: FiltrosSolicitudes): ListaSolicitudesResponse {
  const q = filtros.q?.trim().toLowerCase()
  const filtradas = [...filas]
    .sort((a, b) => masRecientePrimero(a.solicitud, b.solicitud))
    .filter(({ solicitud: s }) => !q || `${s.codigoSolicitud} ${s.asunto} ${s.cliente ?? ''}`.toLowerCase().includes(q))
    .filter(({ solicitud: s }) => !filtros.estado || s.estado === filtros.estado)
    .filter(({ solicitud: s }) => !filtros.tipoPlazo || s.tipoPlazo === filtros.tipoPlazo)
    .filter(({ solicitud: s }) => filtros.idAsistente == null || s.asignado?.idUsuario === filtros.idAsistente)
    .filter(({ solicitud: s }) => !filtros.sinAsignar || !s.asignado)
    .map(({ solicitud, semaforo }): SolicitudInternaFila => ({
      ...solicitud,
      semaforo: semaforo === 'PAUSADA' ? null : semaforo,
    }))
  const inicio = filtros.page * filtros.size
  return {
    content: filtradas.slice(inicio, inicio + filtros.size),
    totalElements: filtradas.length,
    totalPages: Math.ceil(filtradas.length / filtros.size),
  }
}

const ANA = { idUsuario: 7, nombreUsuario: 'alopez', nombres: 'Ana López' }

const SEMILLAS: SolicitudInternaResponse[] = [
  { idSolicitud: 1, codigoSolicitud: 'SOL-001', asunto: 'Filtros de aire', cliente: 'Minera Sur', estado: 'PENDIENTE', tipoPlazo: 'COMUN', fechaRecepcion: '2026-11-10T09:00:00', fechaLimiteInterna: '2026-11-12T18:00:00', pausadaDesde: null, motivoPausa: null, fechaEstimadaTercero: null, reclasificaciones: 0, asignado: null },
  { idSolicitud: 2, codigoSolicitud: 'SOL-002', asunto: 'Bombas hidráulicas', cliente: 'Minera Sur', estado: 'EN_REVISION', tipoPlazo: 'COMUN', fechaRecepcion: '2026-11-09T09:00:00', fechaLimiteInterna: '2026-11-11T18:00:00', pausadaDesde: null, motivoPausa: null, fechaEstimadaTercero: null, reclasificaciones: 0, asignado: ANA },
  { idSolicitud: 3, codigoSolicitud: 'SOL-003', asunto: 'Rodamientos', cliente: 'Minera Norte', estado: 'EN_ESPERA_TERCERO', tipoPlazo: 'IMPORTADO', fechaRecepcion: '2026-11-08T09:00:00', fechaLimiteInterna: '2026-11-14T18:00:00', pausadaDesde: '2026-11-11T08:30:00', motivoPausa: 'Esperando respuesta del proveedor', fechaEstimadaTercero: '2026-11-20', reclasificaciones: 0, asignado: ANA },
  { idSolicitud: 4, codigoSolicitud: 'SOL-004', asunto: 'Sellos', cliente: 'Minera Norte', estado: 'EN_REVISION', tipoPlazo: 'IMPORTADO', fechaRecepcion: '2026-11-07T09:00:00', fechaLimiteInterna: '2026-11-13T18:00:00', pausadaDesde: null, motivoPausa: null, fechaEstimadaTercero: null, reclasificaciones: 1, asignado: ANA },
  { idSolicitud: 5, codigoSolicitud: 'SOL-005', asunto: 'Mangueras', cliente: 'Minera Este', estado: 'COTIZADA', tipoPlazo: 'ESPECIAL', fechaRecepcion: '2026-11-06T09:00:00', fechaLimiteInterna: null, pausadaDesde: null, motivoPausa: null, fechaEstimadaTercero: null, reclasificaciones: 0, asignado: ANA },
]

/** Colores de ejemplo. No salen de la fecha: el que vence antes no es el rojo. */
const SEMAFORO_EJEMPLO: Record<number, SolicitudInternaFila['semaforo']> = {
  1: 'AMARILLO',
  2: 'VERDE',
  3: 'ROJO',
  4: 'VERDE',
  5: null,
}

const copias = new Map<number, SolicitudInternaResponse>()

function clonar(s: SolicitudInternaResponse): SolicitudInternaResponse {
  return { ...s, asignado: s.asignado ? { ...s.asignado } : null }
}

function leer(id: number): SolicitudInternaResponse | null {
  const previa = copias.get(id) ?? SEMILLAS.find((s) => s.idSolicitud === id)
  return previa ? clonar(previa) : null
}

function guardar(s: SolicitudInternaResponse): SolicitudInternaResponse {
  copias.set(s.idSolicitud, clonar(s))
  return clonar(s)
}

function conflicto(message: string): never {
  const error = new axios.AxiosError(message)
  error.response = { status: 409, data: { message }, statusText: 'Conflict', headers: {}, config: {} as never }
  throw error
}

function invalido(message: string): never {
  const error = new axios.AxiosError(message)
  error.response = { status: 400, data: { message }, statusText: 'Bad Request', headers: {}, config: {} as never }
  throw error
}

const CERRADA = new Set(['COTIZADA', 'RECHAZADA', 'CANCELADA'])

function exigir(s: SolicitudInternaResponse, estado: SolicitudInternaResponse['estado']) {
  if (CERRADA.has(s.estado) || s.estado !== estado) conflicto('La solicitud no está en el estado que pide esta acción.')
}

const HISTORIAL: EventoSolicitud[] = [
  { tipo: 'CREADA', detalle: null, usuario: null, fecha: '2026-11-10T09:00:00' },
  { tipo: 'ESTADO', detalle: 'Pasó a revisión', usuario: 'Ana López', fecha: '2026-11-11T15:00:00' },
]

const ITEMS_MOCK: ItemIdentificacion[] = [
  { idItem: 1, descripcion: 'Filtro de aire 1R-0750', cantidad: 2, unidad: 'UND', idMarca: 1, marca: 'Caterpillar', numeroParte: '1R-0750', gtin: null, urlFoto: null, idProducto: null, equivalentes: [], confirmado: false, confirmadoPor: null, fechaConfirmacion: null, tieneCosto: false },
  { idItem: 2, descripcion: 'Sello de goma', cantidad: 4, unidad: null, idMarca: null, marca: null, numeroParte: null, gtin: null, urlFoto: null, idProducto: null, equivalentes: [], confirmado: false, confirmadoPor: null, fechaConfirmacion: null, tieneCosto: false },
]

const itemsCopias = new Map<number, ItemIdentificacion[]>()

function clonarItem(i: ItemIdentificacion): ItemIdentificacion {
  return { ...i, equivalentes: [...i.equivalentes] }
}

function leerItems(id: number): ItemIdentificacion[] {
  return (itemsCopias.get(id) ?? ITEMS_MOCK).map(clonarItem)
}

function guardarItems(id: number, items: ItemIdentificacion[]): ItemIdentificacion[] {
  itemsCopias.set(id, items.map(clonarItem))
  return leerItems(id)
}

/**
 * Punto de partida del detalle: con fila en la navegación se usa esa (sin esperar red). En mock, si no hay fila,
 * se lee la semilla. En real, sin fila, null: la pantalla pide GET /solicitudes/{id}.
 */
export function solicitudDeRuta(id: number, fila?: SolicitudInternaResponse | null, mock = usarMock): SolicitudInternaResponse | null {
  if (fila && fila.idSolicitud === id) return clonar(fila)
  if (!mock) return null
  return leer(id)
}

/** Más reciente primero: fecha y hora de recepción; si coinciden, el id más alto. */
function masRecientePrimero(a: SolicitudInternaResponse, b: SolicitudInternaResponse): number {
  const porHora = b.fechaRecepcion.localeCompare(a.fechaRecepcion)
  return porHora !== 0 ? porHora : b.idSolicitud - a.idSolicitud
}

function filaDe(s: SolicitudInternaResponse): SolicitudInternaFila {
  return { ...clonar(s), semaforo: SEMAFORO_EJEMPLO[s.idSolicitud] ?? null }
}

/** Query del GET real. Los vacíos no viajan. */
export function parametrosDeLista(filtros: FiltrosSolicitudes): Record<string, string | number> {
  const params: Record<string, string | number> = { page: filtros.page, size: filtros.size }
  if (filtros.q?.trim()) params.q = filtros.q.trim()
  if (filtros.estado) params.estado = filtros.estado
  if (filtros.tipoPlazo) params.tipoPlazo = filtros.tipoPlazo
  if (filtros.idAsistente != null) params.idAsistente = filtros.idAsistente
  return params
}

function listarMock(filtros: FiltrosSolicitudes): ListaSolicitudesResponse {
  const q = filtros.q?.trim().toLowerCase()
  const filas = SEMILLAS.map((s) => leer(s.idSolicitud) ?? s)
    .filter((s) => !q || `${s.codigoSolicitud} ${s.asunto} ${s.cliente}`.toLowerCase().includes(q))
    .filter((s) => !filtros.estado || s.estado === filtros.estado)
    .filter((s) => !filtros.tipoPlazo || s.tipoPlazo === filtros.tipoPlazo)
    .filter((s) => filtros.idAsistente == null || s.asignado?.idUsuario === filtros.idAsistente)
    .filter((s) => !filtros.sinAsignar || !s.asignado)
    .sort(masRecientePrimero)
    .map(filaDe)
  const size = filtros.size
  const page = filtros.page
  return {
    content: filas.slice(page * size, page * size + size),
    totalElements: filas.length,
    totalPages: Math.ceil(filas.length / size),
  }
}

export const solicitudesInternasApi = {
  /** GET /solicitudes/{id}: abre el detalle sin pasar por la lista. */
  async detalle(id: number): Promise<SolicitudInternaResponse> {
    if (usarMock) return leer(id) ?? conflicto('No se encontró la solicitud.')
    const { data } = await axiosClient.get<SolicitudInternaResponse>(rutaSolicitudDetalle(id))
    return data
  },
  /** PATCH /solicitudes/{id}/cotizacion: liga la cotización recién creada. Si estaba Recibida, pasa a En búsqueda. */
  async vincularCotizacion(id: number, idCotizacion: number): Promise<SolicitudInternaResponse> {
    if (usarMock) {
      const s = leer(id) ?? conflicto('No se encontró la solicitud.')
      if (CERRADA.has(s.estado)) conflicto('La solicitud no está en el estado que pide esta acción.')
      return guardar({ ...s, estado: s.estado === 'PENDIENTE' ? 'EN_REVISION' : s.estado, idCotizacion, codigoCotizacion: `COT-${idCotizacion}` })
    }
    const { data } = await axiosClient.patch<SolicitudInternaResponse>(rutaSolicitudCotizacion(id), { idCotizacion })
    return data
  },
  async iniciar(id: number): Promise<SolicitudInternaResponse> {
    if (usarMock) {
      const s = leer(id) ?? conflicto('No se encontró la solicitud.')
      exigir(s, 'PENDIENTE')
      return guardar({ ...s, estado: 'EN_REVISION' })
    }
    const { data } = await axiosClient.patch<SolicitudInternaResponse>(rutaSolicitudIniciar(id))
    return data
  },
  async pausar(id: number, body: PausarSolicitudRequest): Promise<SolicitudInternaResponse> {
    if (usarMock) {
      const s = leer(id) ?? conflicto('No se encontró la solicitud.')
      exigir(s, 'EN_REVISION')
      return guardar({ ...s, estado: 'EN_ESPERA_TERCERO', pausadaDesde: '2026-11-11T16:00:00', motivoPausa: body.motivo, fechaEstimadaTercero: body.fechaEstimada ?? null })
    }
    const { data } = await axiosClient.patch<SolicitudInternaResponse>(rutaSolicitudPausar(id), body)
    return data
  },
  async reanudar(id: number): Promise<SolicitudInternaResponse> {
    if (usarMock) {
      const s = leer(id) ?? conflicto('No se encontró la solicitud.')
      exigir(s, 'EN_ESPERA_TERCERO')
      return guardar({ ...s, estado: 'EN_REVISION', pausadaDesde: null, motivoPausa: null, fechaEstimadaTercero: null })
    }
    const { data } = await axiosClient.patch<SolicitudInternaResponse>(rutaSolicitudReanudar(id))
    return data
  },
  async reclasificar(id: number, body: ReclasificarSolicitudRequest): Promise<SolicitudInternaResponse> {
    if (usarMock) {
      const s = leer(id) ?? conflicto('No se encontró la solicitud.')
      if (CERRADA.has(s.estado)) conflicto('La solicitud no está en el estado que pide esta acción.')
      return guardar({ ...s, tipoPlazo: body.tipoPlazo, reclasificaciones: s.reclasificaciones + 1 })
    }
    const { data } = await axiosClient.patch<SolicitudInternaResponse>(rutaSolicitudReclasificar(id), body)
    return data
  },
  async reasignar(id: number, body: ReasignarSolicitudRequest): Promise<SolicitudInternaResponse> {
    if (usarMock) {
      const s = leer(id) ?? conflicto('No se encontró la solicitud.')
      if (CERRADA.has(s.estado)) conflicto('La solicitud no está en el estado que pide esta acción.')
      return guardar({ ...s, asignado: { idUsuario: body.idUsuario, nombreUsuario: `user${body.idUsuario}`, nombres: `Usuario ${body.idUsuario}` } })
    }
    const { data } = await axiosClient.patch<SolicitudInternaResponse>(rutaSolicitudReasignar(id), body)
    return data
  },
  async marcarNoCotizable(id: number, body: MarcarNoCotizableRequest): Promise<SolicitudInternaResponse> {
    if (usarMock) {
      const s = leer(id) ?? conflicto('No se encontró la solicitud.')
      if (CERRADA.has(s.estado)) conflicto('La solicitud ya está cerrada.')
      const mensaje = body.mensajeCliente.trim()
      if (mensaje.length < 10 || mensaje.length > 500) {
        invalido('El mensaje para el cliente debe tener entre 10 y 500 caracteres.')
      }
      const motivos = ['PRODUCTO_NO_ENCONTRADO', 'SIN_PROVEEDOR', 'NO_IMPORTABLE', 'DESCONTINUADO', 'CLIENTE_NO_RESPONDE', 'OTRO']
      if (!motivos.includes(body.motivo)) {
        invalido('El motivo debe ser PRODUCTO_NO_ENCONTRADO, SIN_PROVEEDOR, NO_IMPORTABLE, DESCONTINUADO, CLIENTE_NO_RESPONDE u OTRO')
      }
      return guardar({
        ...s,
        estado: 'RECHAZADA',
        motivoNoCotizable: body.motivo,
        mensajeCliente: mensaje,
      })
    }
    const { data } = await axiosClient.post<SolicitudInternaResponse>(rutaSolicitudNoCotizable(id), body)
    return data
  },
  async historial(id: number): Promise<EventoSolicitud[]> {
    if (usarMock) {
      if (!leer(id)) conflicto('No se encontró la solicitud.')
      return HISTORIAL.map((e) => ({ ...e }))
    }
    const { data } = await axiosClient.get<EventoSolicitud[]>(rutaSolicitudHistorial(id))
    return data
  },
  async items(id: number): Promise<ItemIdentificacion[]> {
    if (usarMock) {
      if (!leer(id)) conflicto('No se encontró la solicitud.')
      return leerItems(id)
    }
    const { data } = await axiosClient.get<ItemIdentificacion[]>(rutaSolicitudItems(id))
    return data
  },
  async guardarCosto(id: number, idItem: number, body: RegistrarCostoItemRequest): Promise<ItemIdentificacion> {
    if (usarMock) {
      const s = leer(id) ?? conflicto('No se encontró la solicitud.')
      exigir(s, 'EN_REVISION')
      const actuales = leerItems(id)
      const indice = actuales.findIndex((item) => item.idItem === idItem)
      if (indice < 0) conflicto('Repuesto no encontrado en esta solicitud')
      const costoPuestoLima = calcularCostoPuestoLima({
        precio: body.precio,
        codigoMoneda: body.moneda,
        tipoCambio: body.tipoCambio ?? undefined,
        flete: body.flete ?? undefined,
        seguro: body.seguro ?? undefined,
        aduana: body.aduana ?? undefined,
      })
      const actualizado: ItemIdentificacion = {
        ...actuales[indice],
        fuente: body.fuente,
        fuenteDetalle: body.fuente === 'OTRO' ? (body.fuenteDetalle ?? null) : null,
        moneda: body.moneda,
        origen: body.origen,
        costoPuestoLima,
        tieneCosto: true,
        idSourcing: actuales[indice].idSourcing ?? idItem,
      }
      actuales[indice] = actualizado
      guardarItems(id, actuales)
      if (body.origen === 'IMPORTADO' && s.tipoPlazo === 'COMUN') {
        guardar({ ...s, tipoPlazo: 'IMPORTADO' })
      }
      return clonarItem(actualizado)
    }
    const { data } = await axiosClient.put<ItemIdentificacion>(rutaSolicitudItemCosto(id, idItem), body)
    return data
  },
  async guardarCostos(id: number, filas: Array<RegistrarCostoItemRequest & { idItem: number }>): Promise<ItemIdentificacion[]> {
    for (const fila of filas) {
      const { idItem, ...body } = fila
      await this.guardarCosto(id, idItem, body)
    }
    return this.items(id)
  },
  async listar(filtros: FiltrosSolicitudes): Promise<ListaSolicitudesResponse> {
    if (usarMock) return listarMock(filtros)
    const { data } = await axiosClient.get<FilaVencimiento[]>(RUTA_VENCIMIENTO)
    return listaDeVencimiento(data, filtros)
  },
}