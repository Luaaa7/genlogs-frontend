import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { SolicitudItemInterno } from '@/api/contratos/solicitudes'
import { CostoPorItemPanel } from './CostoPorItemPanel'

vi.mock('@/features/tipo-cambio/hooks/useTipoCambio', () => ({
  useTipoCambio: () => ({ data: null }),
}))

vi.mock('@/features/configuracion/hooks/useMargenes', () => ({
  useEscalaMargenes: () => ({ data: { productos: [], servicios: [] }, isFetched: true }),
}))

describe('CostoPorItemPanel sin escala', () => {
  it('avisa si no hay escala configurada y enlaza a Configuración', () => {
    const item: SolicitudItemInterno = { idItem: 1, descripcion: 'Filtro', cantidad: 1, tieneCosto: false }
    render(
      <MemoryRouter>
        <CostoPorItemPanel items={[item]} ocupado={false} puedeGuardar error={null} onGuardar={() => {}} />
      </MemoryRouter>,
    )
    fireEvent.change(screen.getByLabelText('Costo'), { target: { value: '60' } })
    expect(screen.getByText(/Falta configurar la escala de márgenes/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir a Configuración' }).getAttribute('href')).toBe('/configuracion/margenes')
  })
})
