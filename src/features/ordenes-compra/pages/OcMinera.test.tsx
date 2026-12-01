import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/store/authStore'
import type { OrdenCompra } from '@/types/ordenCompra.types'
import { axiosClient } from '@/api/axiosClient'
import { AxiosError } from 'axios'
import { waitFor } from '@testing-library/react'
import { OcMineraForm } from '../components/OcMineraForm'
import { OcMineraPanel } from '../components/OcMineraPanel'
import { OrdenesCompraPage } from './OrdenesCompraPage'

function orden(parcial: Partial<OrdenCompra> = {}): OrdenCompra {
  return {
    idOrdenCompra: 1,
    idCotizacion: 9,
    idEstadoOrdenCompra: 1,
    idCondicionPago: 1,
    numeroOrdenCompra: 'OC-001',
    fechaRecepcion: '2026-11-01',
    total: 1180,
    moneda: 'PEN',
    ...parcial,
  }
}

function pintarForm(parcial: Partial<OrdenCompra>, onConfirmar = vi.fn()) {
  return {
    onConfirmar,
    ...render(<OcMineraForm orden={orden(parcial)} puedeEditar onConfirmar={onConfirmar} />),
  }
}

function pintarLista(rol: string) {
  useAuthStore.setState({ nombreRol: rol })
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <OrdenesCompraPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('OC de la minera', () => {
  beforeEach(() => {
    useAuthStore.setState({ nombreRol: null })
  })

  it('rechaza el número vacío y un monto que no es numérico', async () => {
    const onConfirmar = vi.fn()
    pintarForm({ numeroOcCliente: '', montoOcCliente: null, fechaEmisionCliente: '' }, onConfirmar)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Indica el N.º de OC de la minera.')).toBeTruthy()
    expect(onConfirmar).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/N.º de OC de la minera/), { target: { value: 'MIN-9' } })
    fireEvent.change(screen.getByLabelText(/Fecha de emisión/), { target: { value: '2026-11-03' } })
    fireEvent.change(screen.getByLabelText(/^Monto/), { target: { value: 'abc' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('El monto debe ser numérico.')).toBeTruthy()
    expect(onConfirmar).not.toHaveBeenCalled()
  })

  it('avisa solo cuando el monto leído y el total difieren', () => {
    const distinto = pintarForm({ numeroOcCliente: 'MIN-200', montoOcCliente: 1500, total: 1180, fechaEmisionCliente: '2026-11-02' })
    expect(screen.getByText(/no coincide con el total/)).toBeTruthy()
    const detalle = screen.getByText(/Total de la cotización/).textContent ?? ''
    expect(detalle).toContain('1,500.00')
    expect(detalle).toContain('1,180.00')
    distinto.unmount()

    const igual = pintarForm({ numeroOcCliente: 'MIN-100', montoOcCliente: 1180, total: 1180, fechaEmisionCliente: '2026-11-01' })
    expect(screen.queryByText(/no coincide con el total/)).toBeNull()
    igual.unmount()

    pintarForm({ numeroOcCliente: null, montoOcCliente: null, total: 800 })
    expect(screen.queryByText(/no coincide con el total/)).toBeNull()
  })

  it('Confirmar solo lo ve el asistente administrativo, y la fila aguanta sin número de la minera', async () => {
    vi.spyOn(axiosClient, 'get').mockImplementation((url: string) => {
      if (url === '/ordenes-compra') {
        return Promise.resolve({
          data: {
            content: [
              {
                idOrdenCompra: 1,
                idCotizacion: 9,
                numeroOrdenCompra: 'OC-001',
                fechaRecepcion: '2026-11-01',
                total: 1180,
                moneda: 'PEN',
                estadoCodigo: 'RECIBIDA',
                clienteNombre: 'Minera Sur',
                numeroOcCliente: 'MIN-100',
              },
              {
                idOrdenCompra: 3,
                idCotizacion: 11,
                numeroOrdenCompra: 'OC-003',
                fechaRecepcion: '2026-11-01',
                total: 800,
                moneda: 'PEN',
                estadoCodigo: 'RECIBIDA',
                clienteNombre: 'Minera Sur',
                numeroOcCliente: null,
              },
            ],
            totalElements: 2,
            totalPages: 1,
          },
        })
      }
      return Promise.resolve({ data: [] })
    })
    const asistente = pintarLista('ASISTENTE_ADMINISTRATIVO')
    expect(await screen.findByText('OC-003')).toBeTruthy()
    const filaVacia = screen.getByText('OC-003').closest('tr')
    expect(filaVacia).toBeTruthy()
    expect(within(filaVacia as HTMLElement).queryByText(/OC minera/)).toBeNull()
    expect(screen.getByText('OC minera MIN-100')).toBeTruthy()

    const fila = screen.getByText('OC-001').closest('tr') as HTMLElement
    fireEvent.click(within(fila).getByRole('button', { name: 'OC de la minera' }))
    expect(await screen.findByRole('button', { name: 'Confirmar' })).toBeTruthy()
    expect(screen.getByLabelText(/PDF de la OC/)).toBeTruthy()
    asistente.unmount()

    pintarLista('JEFE_ADMINISTRATIVO')
    const filaJefe = (await screen.findByText('OC-001')).closest('tr') as HTMLElement
    fireEvent.click(within(filaJefe).getByRole('button', { name: 'OC de la minera' }))
    expect(await screen.findByText('MIN-100')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull()
    expect(screen.queryByLabelText(/PDF de la OC/)).toBeNull()
  })

  describe('al confirmar desde la ventana', () => {
    function pintarPanel(onCerrar = vi.fn()) {
      const cliente = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
      render(
        <QueryClientProvider client={cliente}>
          <OcMineraPanel orden={orden()} puedeEditar onCerrar={onCerrar} />
        </QueryClientProvider>,
      )
      fireEvent.change(screen.getByLabelText(/N.º de OC de la minera/), { target: { value: 'PRUEBA-001' } })
      fireEvent.change(screen.getByLabelText(/Fecha de emisión/), { target: { value: '2026-11-01' } })
      fireEvent.change(screen.getByLabelText(/^Monto/), { target: { value: '1180' } })
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
      return onCerrar
    }

    it('cierra la ventana cuando la OC se confirmó', async () => {
      vi.spyOn(axiosClient, 'patch').mockResolvedValueOnce({ data: orden({ numeroOcCliente: 'PRUEBA-001' }) })
      const onCerrar = pintarPanel()
      await waitFor(() => expect(onCerrar).toHaveBeenCalledTimes(1))
    })

    it('si la fecha de emisión es posterior a la recepción, lo dice en palabras claras', async () => {
      const error = new AxiosError('Request failed', '400', undefined, undefined, {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: {} as never,
        data: { message: 'Uno de los valores no es válido (regla ck_orden_compra_fechas).' },
      })
      vi.spyOn(axiosClient, 'patch').mockRejectedValueOnce(error)
      const onCerrar = pintarPanel()
      expect(await screen.findByText(/no puede ser posterior a la fecha en que se recibió la orden/)).toBeTruthy()
      expect(screen.queryByText(/ck_orden_compra_fechas/)).toBeNull()
      expect(onCerrar).not.toHaveBeenCalled()
    })
  })

  describe('el cliente no emite OC (v3.4, opción A)', () => {
    function pintarPanelCliente(parcial: Partial<OrdenCompra>, clientePersonaNatural: boolean, onCerrar = vi.fn()) {
      const cliente = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
      render(
        <QueryClientProvider client={cliente}>
          <OcMineraPanel orden={orden({ codigoCotizacion: 'COT-9', ...parcial })} puedeEditar
            clientePersonaNatural={clientePersonaNatural} onCerrar={onCerrar} />
        </QueryClientProvider>,
      )
      return onCerrar
    }

    it('con DNI la casilla viene marcada, sin PDF ni número, y el monto es según la cotización', () => {
      pintarPanelCliente({}, true)
      expect((screen.getByRole('checkbox', { name: /El cliente no emite OC/ }) as HTMLInputElement).checked).toBe(true)
      expect(screen.queryByLabelText(/PDF de la OC/)).toBeNull()
      expect(screen.queryByLabelText(/N.º de OC de la minera/)).toBeNull()
      expect(screen.getByText(/aceptación de la cotización COT-9/)).toBeTruthy()
      expect(screen.getByText(/Monto según la cotización/)).toBeTruthy()
    })

    it('con RUC la casilla es opcional y viene sin marcar', () => {
      pintarPanelCliente({}, false)
      const casilla = screen.getByRole('checkbox', { name: /El cliente no emite OC/ }) as HTMLInputElement
      expect(casilla.checked).toBe(false)
      expect(screen.getByLabelText(/N.º de OC de la minera/)).toBeTruthy()
      fireEvent.click(casilla)
      expect(screen.queryByLabelText(/N.º de OC de la minera/)).toBeNull()
      expect(screen.getByRole('button', { name: 'Confirmar sin OC' })).toBeTruthy()
    })

    it('Confirmar sin OC manda solo sinOcCliente y cierra la ventana', async () => {
      const patch = vi.spyOn(axiosClient, 'patch').mockResolvedValueOnce({ data: orden({ sinOcCliente: true, ocConfirmada: true }) })
      const onCerrar = pintarPanelCliente({}, true)
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar sin OC' }))
      await waitFor(() => expect(onCerrar).toHaveBeenCalledTimes(1))
      expect(patch).toHaveBeenCalledWith('/ordenes-compra/1/confirmar-oc', { sinOcCliente: true })
    })

    it('una orden ya confirmada sin OC muestra el respaldo en vez del formulario', () => {
      render(<OcMineraForm orden={orden({ sinOcCliente: true, codigoCotizacion: 'COT-9', montoOcCliente: 1180 })}
        puedeEditar={false} onConfirmar={vi.fn()} />)
      expect(screen.getByText('El cliente no emite OC')).toBeTruthy()
      expect(screen.getByText(/Aceptación de la cotización COT-9/)).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull()
    })
  })
})
