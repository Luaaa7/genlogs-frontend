import { describe, expect, it } from 'vitest'
import { textoSst } from './textoSst'

describe('textoSst', () => {
  it('quita el código técnico y dice quién lo registra', () => {
    expect(textoSst('DESPACHO_BLOQUEADO_SST: falta pase y SCTR vigente'))
      .toBe('Falta pase y SCTR vigente. Lo registra el Supervisor SST.')
  })

  it('conserva las fechas de vencimiento', () => {
    expect(textoSst('DESPACHO_BLOQUEADO_SST: SCTR vencido el 01/12/2026'))
      .toBe('SCTR vencido el 01/12/2026. Lo registra el Supervisor SST.')
  })

  it('deja igual un mensaje que no trae el código', () => {
    expect(textoSst('Falta el pase vigente.')).toBe('Falta el pase vigente.')
  })

  it('si solo viene el código, da un texto genérico', () => {
    expect(textoSst('DESPACHO_BLOQUEADO_SST:')).toBe('Falta el pase o el SCTR vigente. Lo registra el Supervisor SST.')
  })
})
