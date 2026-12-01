import axios from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { SolicitudInternaResponse } from '@/api/contratos/solicitudes'
import { useAuthStore } from '@/features/auth/store/authStore'
import { solicitudesInternasApi } from '../api/solicitudesInternasApi'
import { MENSAJE_SUGERIDO_NO_COTIZABLE } from '../lib/noCotizable'
import { SolicitudInternaPage } from './SolicitudInternaPage'

vi.mock('@/api/usuariosApi', () => ({ listarUsuarios: vi.fn().mockResolvedValue([]) }))

const base = (cambios: Partial<SolicitudInternaResponse> = {}): SolicitudInternaResponse => ({
  idSolicitud: 99, codigoSolicitud: 'SOL-2026-99', asunto: 'Filtros', cliente: 'Minera Sur', estado: 'EN_REVISION', tipoPlazo: 'COMUN',
  fechaRecepcion: '2026-11-10T09:00:00', fechaLimiteInterna: null, pausadaDesde: null, motivoPausa: null, fechaEstimadaTercero: null,
  reclasificaciones: 0, asignado: null, idCliente: 4, idCotizacion: null, codigoCotizacion: null, ...cambios,
})

function pintar(id: number, rol: string) {
  useAuthStore.setState({ nombreRol: rol })
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={[`/solicitudes/${id}`]}>
        <Routes>
          <Route path="/solicitudes/:id" element={<SolicitudInternaPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function errorBackend(status: number, message: string) {
  const error = new axios.AxiosError(message)
  error.response = { status, data: { message }, statusText: 'Error', headers: {}, config: {} as never }
  return error
}

describe('SolicitudInternaPage · no se puede cotizar', () => {
  beforeEach(() => {
    vi.spyOn(solicitudesInternasApi, 'items').mockResolvedValue([])
    vi.spyOn(solicitudesInternasApi, 'historial').mockResolvedValue([])
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('el Asistente Logístico y el Jefe ven el botón junto a Cotizar', async () => {
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base())
    const vista = pintar(99, 'ASISTENTE_LOGISTICO')
    expect(await screen.findByRole('button', { name: 'No se puede cotizar' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Cotizar' })).toBeTruthy()
    vista.unmount()
    pintar(99, 'JEFE_ADMINISTRATIVO')
    expect(await screen.findByRole('button', { name: 'No se puede cotizar' })).toBeTruthy()
  })

  it('quien solo consulta no ve el botón', async () => {
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base())
    const vista = pintar(99, 'ASISTENTE_ADMINISTRATIVO')
    await screen.findByText('SOL-2026-99')
    expect(screen.queryByRole('button', { name: 'No se puede cotizar' })).toBeNull()
    vista.unmount()
    pintar(99, 'GERENTE_GENERAL')
    await screen.findByText('SOL-2026-99')
    expect(screen.queryByRole('button', { name: 'No se puede cotizar' })).toBeNull()
  })

  it('en estado final el botón no aparece', async () => {
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base({ estado: 'COTIZADA' }))
    const vista = pintar(99, 'ASISTENTE_LOGISTICO')
    await waitFor(() => expect(screen.getByText('Cotizada')).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'No se puede cotizar' })).toBeNull()
    vista.unmount()
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base({ estado: 'CANCELADA' }))
    pintar(99, 'JEFE_ADMINISTRATIVO')
    await waitFor(() => expect(screen.getByText('Cancelada')).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'No se puede cotizar' })).toBeNull()
  })

  it('el mensaje corto o vacío deja Confirmar deshabilitado', async () => {
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base())
    pintar(99, 'ASISTENTE_LOGISTICO')
    fireEvent.click(await screen.findByRole('button', { name: 'No se puede cotizar' }))
    const dialogo = await screen.findByRole('alertdialog')
    expect(dialogo).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Motivo')))
    const confirmar = screen.getByRole('button', { name: 'Confirmar' }) as HTMLButtonElement
    expect(confirmar.disabled).toBe(false)

    fireEvent.change(screen.getByLabelText('Mensaje para el cliente'), { target: { value: 'corto' } })
    expect(confirmar.disabled).toBe(true)
    expect(screen.getByText(/al menos 10 caracteres/)).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Mensaje para el cliente'), { target: { value: 'a'.repeat(501) } })
    expect(confirmar.disabled).toBe(true)

    fireEvent.change(screen.getByLabelText('Mensaje para el cliente'), {
      target: { value: 'No encontramos este repuesto para cotizarlo.' },
    })
    expect(confirmar.disabled).toBe(false)
  })

  it('envía motivo y mensaje recortado, y el detalle pasa a No se pudo cotizar', async () => {
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base())
    const marcar = vi.spyOn(solicitudesInternasApi, 'marcarNoCotizable').mockResolvedValue(base({
      estado: 'RECHAZADA',
      motivoNoCotizable: 'SIN_PROVEEDOR',
      mensajeCliente: 'Por ahora no hay un proveedor disponible para este pedido.',
    }))
    pintar(99, 'ASISTENTE_LOGISTICO')
    fireEvent.click(await screen.findByRole('button', { name: 'No se puede cotizar' }))
    await screen.findByRole('alertdialog')
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'SIN_PROVEEDOR' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(marcar).toHaveBeenCalledWith(99, {
      motivo: 'SIN_PROVEEDOR',
      mensajeCliente: MENSAJE_SUGERIDO_NO_COTIZABLE.SIN_PROVEEDOR,
    }))
    expect(await screen.findByText('No se pudo cotizar')).toBeTruthy()
    expect(screen.getByText('Sin proveedor disponible')).toBeTruthy()
    expect(screen.getByText(MENSAJE_SUGERIDO_NO_COTIZABLE.SIN_PROVEEDOR)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'No se puede cotizar' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Cotizar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Empezar a buscar el producto' })).toBeNull()
  })

  it('no envía dos veces mientras espera la respuesta', async () => {
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base())
    let resolver!: (valor: SolicitudInternaResponse) => void
    const marcar = vi.spyOn(solicitudesInternasApi, 'marcarNoCotizable').mockImplementation(
      () => new Promise((resolve) => { resolver = resolve }),
    )
    pintar(99, 'ASISTENTE_LOGISTICO')
    fireEvent.click(await screen.findByRole('button', { name: 'No se puede cotizar' }))
    await screen.findByRole('alertdialog')
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    const ocupado = await screen.findByRole('button', { name: 'Cerrando la solicitud…' })
    expect((ocupado as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(ocupado)
    expect(marcar).toHaveBeenCalledTimes(1)
    resolver(base({ estado: 'RECHAZADA', motivoNoCotizable: 'PRODUCTO_NO_ENCONTRADO', mensajeCliente: MENSAJE_SUGERIDO_NO_COTIZABLE.PRODUCTO_NO_ENCONTRADO }))
  })

  it('una solicitud ya marcada muestra motivo y mensaje, sin acciones', async () => {
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base({
      estado: 'RECHAZADA',
      motivoNoCotizable: 'DESCONTINUADO',
      mensajeCliente: 'El fabricante discontinuó este producto y no podemos cotizarlo.',
    }))
    pintar(99, 'JEFE_ADMINISTRATIVO')
    expect(await screen.findByText('No se pudo cotizar')).toBeTruthy()
    expect(screen.getByText('Producto descontinuado')).toBeTruthy()
    expect(screen.getByText('El fabricante discontinuó este producto y no podemos cotizarlo.')).toBeTruthy()
    expect(screen.queryByText('El cliente verá este mensaje. El motivo interno no se muestra.')).toBeNull()
    expect(screen.queryByRole('button', { name: 'No se puede cotizar' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Cotizar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reclasificar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Más acciones' })).toBeNull()
  })

  it('el error del backend se muestra con role="alert" y el diálogo sigue abierto', async () => {
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base())
    vi.spyOn(solicitudesInternasApi, 'marcarNoCotizable').mockRejectedValue(
      errorBackend(409, 'La solicitud ya está cerrada.'),
    )
    pintar(99, 'ASISTENTE_LOGISTICO')
    fireEvent.click(await screen.findByRole('button', { name: 'No se puede cotizar' }))
    await screen.findByRole('alertdialog')
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('La solicitud ya está cerrada.')
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })

  it('Escape cierra el diálogo', async () => {
    vi.spyOn(solicitudesInternasApi, 'detalle').mockResolvedValue(base())
    pintar(99, 'ASISTENTE_LOGISTICO')
    fireEvent.click(await screen.findByRole('button', { name: 'No se puede cotizar' }))
    await screen.findByRole('alertdialog')
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })
})
