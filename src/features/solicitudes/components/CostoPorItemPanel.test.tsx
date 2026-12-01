import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { SolicitudItemInterno } from '@/api/contratos/solicitudes'
import { CostoPorItemPanel } from './CostoPorItemPanel'

const tipoCambioDia = vi.hoisted(() => vi.fn(() => ({ data: null as { valor: number } | null })))

vi.mock('@/features/tipo-cambio/hooks/useTipoCambio', () => ({
  useTipoCambio: () => tipoCambioDia(),
}))

vi.mock('@/features/configuracion/hooks/useMargenes', () => ({
  useEscalaMargenes: () => ({
    data: {
      productos: [
        { costoDesde: 0, costoHasta: 100, margenSugerido: 40, margenMinimo: 30 },
        { costoDesde: 100, costoHasta: null, margenSugerido: 25, margenMinimo: 15 },
      ],
      servicios: [],
    },
    isFetched: true,
  }),
}))

const item: SolicitudItemInterno = {
  idItem: 21,
  descripcion: 'Bomba hidráulica CAT',
  cantidad: 2,
  tieneCosto: false,
}

function pintar(items: SolicitudItemInterno[] = [item], onGuardar = vi.fn()) {
  return {
    onGuardar,
    ...render(
      <MemoryRouter>
        <CostoPorItemPanel items={items} ocupado={false} puedeGuardar error={null} onGuardar={onGuardar} />
      </MemoryRouter>,
    ),
  }
}

describe('CostoPorItemPanel', () => {
  beforeEach(() => {
    tipoCambioDia.mockReturnValue({ data: null })
  })

  it('muestra en vivo el costo puesto en Lima, el margen sugerido, el mínimo y el precio', () => {
    pintar()
    fireEvent.change(screen.getByLabelText('Costo'), { target: { value: '60' } })
    fireEvent.change(screen.getByLabelText('Fuente'), { target: { value: 'PROVEEDOR' } })
    fireEvent.change(screen.getByLabelText('Origen'), { target: { value: 'NACIONAL' } })
    expect(screen.getByText('Costo puesto en Lima').parentElement?.textContent).toMatch(/60\.00/)
    expect(screen.getByText('Margen sugerido').parentElement?.textContent).toMatch(/40\s*%/)
    expect(screen.getByText('Mínimo del rango').parentElement?.textContent).toMatch(/30\s*%/)
    expect(screen.getByText('Precio de venta sugerido').parentElement?.textContent).toMatch(/100\.00/)
  })

  it('al guardar envía precio, moneda, fuente PROVEEDOR e idItem, no el lote viejo', () => {
    const { onGuardar } = pintar()
    fireEvent.change(screen.getByLabelText('Costo'), { target: { value: '60' } })
    fireEvent.change(screen.getByLabelText('Fuente'), { target: { value: 'PROVEEDOR' } })
    fireEvent.change(screen.getByLabelText('Origen'), { target: { value: 'NACIONAL' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(onGuardar).toHaveBeenCalledWith([
      expect.objectContaining({
        idItem: 21,
        fuente: 'PROVEEDOR',
        precio: 60,
        moneda: 'PEN',
        origen: 'NACIONAL',
      }),
    ])
    const cuerpo = onGuardar.mock.calls[0][0][0] as Record<string, unknown>
    expect(cuerpo).not.toHaveProperty('idSolicitudItem')
    expect(cuerpo).not.toHaveProperty('costo')
    expect(cuerpo).not.toHaveProperty('codigoMoneda')
  })

  it('si la fuente es Otro, el nombre libre va en fuenteDetalle (máx. 80)', () => {
    const { onGuardar } = pintar()
    fireEvent.change(screen.getByLabelText('Costo'), { target: { value: '60' } })
    fireEvent.change(screen.getByLabelText('Fuente'), { target: { value: 'OTRO' } })
    fireEvent.change(screen.getByLabelText('Origen'), { target: { value: 'NACIONAL' } })
    const detalle = screen.getByLabelText('Nombre de la fuente')
    expect(detalle.getAttribute('maxLength')).toBe('80')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(onGuardar).not.toHaveBeenCalled()
    fireEvent.change(detalle, { target: { value: 'Feria local' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(onGuardar).toHaveBeenCalledWith([
      expect.objectContaining({ fuente: 'OTRO', fuenteDetalle: 'Feria local', idItem: 21 }),
    ])
  })

  it('en USD toma el tipo de cambio del día y muestra el costo en dólares y el equivalente en soles', () => {
    tipoCambioDia.mockReturnValue({ data: { valor: 3.8 } })
    pintar([{ ...item, descripcion: 'Adaptador', moneda: 'USD' }])
    fireEvent.change(screen.getByLabelText('Costo'), { target: { value: '199.79' } })
    fireEvent.change(screen.getByLabelText('Fuente'), { target: { value: 'PROVEEDOR' } })
    fireEvent.change(screen.getByLabelText('Origen'), { target: { value: 'NACIONAL' } })
    expect((screen.getByLabelText('Tipo de cambio') as HTMLInputElement).value).toBe('3.8')
    const puesto = screen.getByText('Costo puesto en Lima').parentElement?.textContent ?? ''
    expect(puesto).toMatch(/\$\s*199\.79/)
    expect(puesto).toMatch(/S\/\s*759\.20/)
    expect(screen.getByText('Margen sugerido').parentElement?.textContent).toMatch(/25\s*%/)
    expect(screen.getByText('Mínimo del rango').parentElement?.textContent).toMatch(/15\s*%/)
    const venta = screen.getByText('Precio de venta sugerido').parentElement?.textContent ?? ''
    expect(venta).toMatch(/\$/)
    expect(venta).toMatch(/1,?012\.27/)
  })

  it('en USD exige tipo de cambio y manda flete, seguro y aduana en soles si hay', () => {
    const { onGuardar } = pintar()
    fireEvent.change(screen.getByLabelText('Costo'), { target: { value: '20' } })
    fireEvent.change(screen.getByLabelText('Fuente'), { target: { value: 'EBAY' } })
    fireEvent.change(screen.getByLabelText('Moneda'), { target: { value: 'USD' } })
    fireEvent.change(screen.getByLabelText('Origen'), { target: { value: 'IMPORTADO' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(onGuardar).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Tipo de cambio'), { target: { value: '3.8' } })
    fireEvent.change(screen.getByLabelText('Flete en soles (opcional)'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(onGuardar).toHaveBeenCalledWith([
      expect.objectContaining({
        fuente: 'EBAY',
        precio: 20,
        moneda: 'USD',
        tipoCambio: 3.8,
        flete: 10,
        origen: 'IMPORTADO',
      }),
    ])
  })
})
