import { describe, expect, it } from 'vitest'
import { MOTIVOS_NO_COTIZABLE } from '@/api/contratos'
import {
  ETIQUETA_MOTIVO_NO_COTIZABLE,
  MENSAJE_CLIENTE_MAX,
  MENSAJE_CLIENTE_MIN,
  MENSAJE_SUGERIDO_NO_COTIZABLE,
  etiquetaMotivoNoCotizable,
  mensajeClienteValido,
  puedeMarcarNoCotizable,
} from './noCotizable'

describe('puedeMarcarNoCotizable', () => {
  it('el Asistente Logístico y el Jefe pueden marcar una solicitud abierta', () => {
    expect(puedeMarcarNoCotizable('ASISTENTE_LOGISTICO', 'PENDIENTE')).toBe(true)
    expect(puedeMarcarNoCotizable('JEFE_ADMINISTRATIVO', 'EN_REVISION')).toBe(true)
    expect(puedeMarcarNoCotizable('ASISTENTE_LOGISTICO', 'EN_ESPERA_TERCERO')).toBe(true)
  })

  it('los demás roles no marcan, aunque la solicitud esté abierta', () => {
    expect(puedeMarcarNoCotizable('ASISTENTE_ADMINISTRATIVO', 'EN_REVISION')).toBe(false)
    expect(puedeMarcarNoCotizable('GERENTE_GENERAL', 'PENDIENTE')).toBe(false)
    expect(puedeMarcarNoCotizable(null, 'EN_REVISION')).toBe(false)
  })

  it('en estado final no se puede marcar', () => {
    expect(puedeMarcarNoCotizable('ASISTENTE_LOGISTICO', 'COTIZADA')).toBe(false)
    expect(puedeMarcarNoCotizable('JEFE_ADMINISTRATIVO', 'RECHAZADA')).toBe(false)
    expect(puedeMarcarNoCotizable('ASISTENTE_LOGISTICO', 'CANCELADA')).toBe(false)
  })
})

describe('mensaje para el cliente', () => {
  it('exige entre 10 y 500 caracteres, recortando espacios', () => {
    expect(mensajeClienteValido('')).toBe(false)
    expect(mensajeClienteValido('         ')).toBe(false)
    expect(mensajeClienteValido('123456789')).toBe(false)
    expect(mensajeClienteValido('1234567890')).toBe(true)
    expect(mensajeClienteValido(`  ${'a'.repeat(MENSAJE_CLIENTE_MIN)}  `)).toBe(true)
    expect(mensajeClienteValido('a'.repeat(MENSAJE_CLIENTE_MAX))).toBe(true)
    expect(mensajeClienteValido('a'.repeat(MENSAJE_CLIENTE_MAX + 1))).toBe(false)
  })

  it('cada motivo tiene etiqueta y un texto sugerido que ya es válido', () => {
    expect(MOTIVOS_NO_COTIZABLE).toEqual([
      'PRODUCTO_NO_ENCONTRADO',
      'SIN_PROVEEDOR',
      'NO_IMPORTABLE',
      'DESCONTINUADO',
      'CLIENTE_NO_RESPONDE',
      'OTRO',
    ])
    expect(ETIQUETA_MOTIVO_NO_COTIZABLE.PRODUCTO_NO_ENCONTRADO).toBe('Producto no encontrado')
    expect(ETIQUETA_MOTIVO_NO_COTIZABLE.SIN_PROVEEDOR).toBe('Sin proveedor disponible')
    expect(ETIQUETA_MOTIVO_NO_COTIZABLE.NO_IMPORTABLE).toBe('No se puede importar')
    expect(ETIQUETA_MOTIVO_NO_COTIZABLE.DESCONTINUADO).toBe('Producto descontinuado')
    expect(ETIQUETA_MOTIVO_NO_COTIZABLE.CLIENTE_NO_RESPONDE).toBe('Cliente no responde')
    expect(ETIQUETA_MOTIVO_NO_COTIZABLE.OTRO).toBe('Otro')
    for (const codigo of MOTIVOS_NO_COTIZABLE) {
      expect(mensajeClienteValido(MENSAJE_SUGERIDO_NO_COTIZABLE[codigo])).toBe(true)
    }
    expect(etiquetaMotivoNoCotizable('SIN_PROVEEDOR')).toBe('Sin proveedor disponible')
    expect(etiquetaMotivoNoCotizable(null)).toBe('—')
  })
})
